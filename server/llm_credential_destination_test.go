package server

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/Autumn-27/artex/agent"
	"github.com/Autumn-27/artex/db"
)

func TestSavedLLMKeyStaysWithItsDestination(t *testing.T) {
	saved := agent.ConfigFrom("openai", "first", "https://models.example/v1", "secret", "")
	for _, tc := range []struct {
		name, provider, endpoint, proxy string
		want                            bool
	}{
		{"same destination", "openai", "https://models.example/v1/chat/completions", "", true},
		{"changed endpoint", "openai", "https://other.example/v1", "", false},
		{"changed provider", "anthropic", "https://models.example/v1", "", false},
		{"changed proxy", "openai", "https://models.example/v1", "http://127.0.0.1:3128", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			candidate := agent.ConfigFrom(tc.provider, "second", tc.endpoint, "", tc.proxy)
			if got := sameLLMCredentialDestination(candidate, saved); got != tc.want {
				t.Fatalf("sameLLMCredentialDestination() = %v, want %v", got, tc.want)
			}
		})
	}
}

func TestLegacyLLMHandlersDoNotReuseKeyForChangedEndpoint(t *testing.T) {
	t.Setenv("ARTEX_LOCAL_ONLY", "1")
	t.Setenv("ARTEX_ALLOW_REMOTE_SERVICES", "1")
	s := &Server{llmCfg: agent.ConfigFrom("openai", "saved", "https://models.example/v1", "secret", "")}
	for _, tc := range []struct {
		name    string
		handler http.HandlerFunc
		code    int
	}{
		{"save", s.setLLM, http.StatusBadRequest},
		{"test", s.testLLM, http.StatusOK},
	} {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/api/llm/"+tc.name,
				strings.NewReader(`{"provider":"openai","model":"test","base_url":"https://other.example/v1"}`))
			rec := httptest.NewRecorder()
			tc.handler(rec, req)
			if rec.Code != tc.code {
				t.Fatalf("status = %d, want %d: %s", rec.Code, tc.code, rec.Body.String())
			}
			if tc.name == "test" {
				var body struct {
					OK bool `json:"ok"`
				}
				if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil || body.OK {
					t.Fatalf("test unexpectedly accepted changed endpoint: %s", rec.Body.String())
				}
			}
		})
	}
}

func TestProfileKeyCannotBeUsedForAnotherModelEndpoint(t *testing.T) {
	t.Setenv("ARTEX_LOCAL_ONLY", "1")
	t.Setenv("ARTEX_ALLOW_REMOTE_SERVICES", "1")
	dsn, _, err := db.DSN()
	if err != nil {
		t.Skipf("PostgreSQL unavailable: %v", err)
	}
	pg, err := db.Open(dsn)
	if err != nil {
		t.Skipf("PostgreSQL unavailable: %v", err)
	}
	t.Cleanup(func() { _ = pg.Close() })
	profileName := fmt.Sprintf("credential-destination-test-%d", time.Now().UnixNano())
	profileID, err := pg.SaveProfile(&db.LLMProfile{Name: profileName, Format: "openai", Model: "saved", BaseURL: "https://models.example/v1", APIKey: "secret"})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _, _ = pg.Exec(`DELETE FROM llm_profiles WHERE id=$1`, profileID) })

	var requests atomic.Int32
	other := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"data":[{"id":"unexpected"}]}`))
	}))
	defer other.Close()
	// The policy treats a DNS name as remote even when it resolves to loopback,
	// so an empty key cannot be replaced with the local-gateway placeholder.
	otherEndpoint := strings.Replace(other.URL, "127.0.0.1", "localhost", 1)
	s := &Server{m: &Manager{pg: pg}}
	for _, tc := range []struct {
		name    string
		handler http.HandlerFunc
	}{
		{"test", s.testLLM},
		{"models", s.pgListModels},
	} {
		t.Run(tc.name, func(t *testing.T) {
			body := fmt.Sprintf(`{"provider":"openai","model":"saved","base_url":%q,"profile_id":%d}`, otherEndpoint, profileID)
			rec := httptest.NewRecorder()
			tc.handler(rec, httptest.NewRequest(http.MethodPost, "/api/llm/"+tc.name, strings.NewReader(body)))
			if rec.Code != http.StatusOK {
				t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
			}
			var result struct {
				OK bool `json:"ok"`
			}
			if err := json.Unmarshal(rec.Body.Bytes(), &result); err != nil || result.OK {
				t.Fatalf("changed endpoint was accepted: %s", rec.Body.String())
			}
		})
	}
	t.Run("save", func(t *testing.T) {
		body := fmt.Sprintf(`{"id":%d,"name":%q,"format":"openai","model":"saved","base_url":%q}`, profileID, profileName, otherEndpoint)
		rec := httptest.NewRecorder()
		s.pgSaveProfile(rec, httptest.NewRequest(http.MethodPost, "/api/llm/profiles", strings.NewReader(body)))
		if rec.Code != http.StatusBadRequest {
			t.Fatalf("changed endpoint update status = %d: %s", rec.Code, rec.Body.String())
		}
		stored, err := pg.ProfileByID(profileID)
		if err != nil || stored == nil || stored.BaseURL != "https://models.example/v1" {
			t.Fatalf("profile endpoint changed: profile=%+v err=%v", stored, err)
		}
	})
	if got := requests.Load(); got != 0 {
		t.Fatalf("other endpoint received %d requests", got)
	}
}
