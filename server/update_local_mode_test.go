package server

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/Autumn-27/artex/selfupdate"
)

func TestLocalModeUpdateCheckDoesNotFetch(t *testing.T) {
	t.Setenv("ARTEX_LOCAL_ONLY", "1")
	t.Setenv("ARTEX_ALLOW_REMOTE_SERVICES", "0")
	previous := relCache
	relCache = &releaseCache{fetch: func(context.Context, *http.Client) (*selfupdate.Release, error) {
		t.Fatal("online release fetch was attempted")
		return nil, nil
	}}
	defer func() { relCache = previous }()
	w := httptest.NewRecorder()
	(&Server{}).updateCheck(w, httptest.NewRequest(http.MethodGet, "/api/update/check", nil))
	if w.Code != http.StatusOK {
		t.Fatalf("status %d", w.Code)
	}
	var payload map[string]any
	if err := json.Unmarshal(w.Body.Bytes(), &payload); err != nil {
		t.Fatal(err)
	}
	if payload["error"] == "" || payload["error"] == nil {
		t.Fatal("local mode update response omitted disabled status")
	}
}

func TestManualUpdateCheckWorksWithRemoteFeatureConsent(t *testing.T) {
	t.Setenv("ARTEX_LOCAL_ONLY", "1")
	t.Setenv("ARTEX_ALLOW_REMOTE_SERVICES", "1")
	previous := relCache
	called := false
	relCache = &releaseCache{fetch: func(context.Context, *http.Client) (*selfupdate.Release, error) {
		called = true
		return &selfupdate.Release{TagName: "v1.0.0"}, nil
	}}
	defer func() { relCache = previous }()
	w := httptest.NewRecorder()
	(&Server{m: &Manager{}}).updateCheck(w, httptest.NewRequest(http.MethodGet, "/api/update/check", nil))
	if !called || w.Code != http.StatusOK {
		t.Fatalf("manual check was not available, called=%v status=%d", called, w.Code)
	}
}
