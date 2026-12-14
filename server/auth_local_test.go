package server

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestLocalSessionUsesHttpOnlyCookieAndRejectsURLToken(t *testing.T) {
	t.Setenv("ARTEX_LOCAL_ONLY", "1")
	req := httptest.NewRequest(http.MethodGet, "/api/logs/stream?token=leaked", nil)
	if got := extractToken(req); got != "" {
		t.Fatalf("URL token accepted: %q", got)
	}
	w := httptest.NewRecorder()
	setSessionCookie(w, req, "session-value")
	cookies := w.Result().Cookies()
	if len(cookies) != 1 || !cookies[0].HttpOnly || cookies[0].SameSite != http.SameSiteStrictMode || cookies[0].Value != "session-value" {
		t.Fatalf("session cookie flags: %+v", cookies)
	}
	if !strings.Contains(w.Header().Get("Cache-Control"), "no-store") {
		t.Fatal("auth response can be cached")
	}
	req.AddCookie(cookies[0])
	if got := extractToken(req); got != "session-value" {
		t.Fatalf("cookie unavailable: %q", got)
	}
}

func TestURLTokenRejectedWhenRemoteFeaturesAreEnabled(t *testing.T) {
	t.Setenv("ARTEX_LOCAL_ONLY", "1")
	t.Setenv("ARTEX_ALLOW_REMOTE_SERVICES", "1")
	req := httptest.NewRequest(http.MethodGet, "/api/logs/stream?token=leaked", nil)
	if got := extractToken(req); got != "" {
		t.Fatalf("URL token accepted: %q", got)
	}
}
