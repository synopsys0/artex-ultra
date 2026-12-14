package localonly

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestRequireServiceURL(t *testing.T) {
	t.Setenv("ARTEX_LOCAL_ONLY", "1")
	t.Setenv("ARTEX_ALLOW_REMOTE_SERVICES", "0")
	t.Setenv("ARTEX_DOCKER_LOCAL", "1")
	for _, raw := range []string{"http://127.0.0.1:11434/v1", "http://[::1]:1234/v1", "http://host.docker.internal:11434/v1"} {
		if err := RequireServiceURL(raw); err != nil {
			t.Errorf("%q: %v", raw, err)
		}
	}
	for _, raw := range []string{"https://api.openai.com/v1", "http://localhost:11434/v1", "http://127.0.0.1.evil.test:11434", "http://user:pass@127.0.0.1:11434", "file:///tmp/socket"} {
		if err := RequireServiceURL(raw); err == nil {
			t.Errorf("accepted %q", raw)
		}
	}
	t.Setenv("ARTEX_LOCAL_ONLY", "0")
	if err := RequireServiceURL("https://api.openai.com/v1"); err != nil {
		t.Fatal(err)
	}
}

func TestDatabaseAndRedirectBoundary(t *testing.T) {
	t.Setenv("ARTEX_LOCAL_ONLY", "1")
	t.Setenv("ARTEX_ALLOW_REMOTE_SERVICES", "0")
	t.Setenv("ARTEX_DOCKER_LOCAL", "1")
	if err := RequireDatabaseDSN("postgres://artex:secret@127.0.0.1:5433/artex"); err != nil {
		t.Fatal(err)
	}
	if err := RequireDatabaseDSN("postgres://artex:secret@postgres:5432/artex"); err != nil {
		t.Fatal(err)
	}
	t.Setenv("ARTEX_DOCKER_DB_IP", "172.31.251.2")
	if err := RequireDatabaseDSN("postgres://artex:secret@172.31.251.2:5432/artex"); err != nil {
		t.Fatal(err)
	}
	if err := RequireDatabaseDSN("postgres://artex:secret@172.31.251.4:5432/artex"); err == nil {
		t.Fatal("unlisted Docker database address accepted")
	}
	if err := RequireDatabaseDSN("postgres://artex:secret@db.example.com:5432/artex"); err == nil {
		t.Fatal("remote database accepted")
	}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "https://api.openai.com/v1", http.StatusFound)
	}))
	defer server.Close()
	client := &http.Client{Transport: GuardTransport(nil)}
	if _, err := client.Get(server.URL); err == nil {
		t.Fatal("remote redirect accepted")
	}
}

func TestNativeListenersStayOnLoopback(t *testing.T) {
	t.Setenv("ARTEX_LOCAL_ONLY", "1")
	t.Setenv("ARTEX_DOCKER_LOCAL", "0")
	if err := RequireListener("127.0.0.1:8787"); err != nil {
		t.Fatal(err)
	}
	for _, address := range []string{":8787", "0.0.0.0:8787", "localhost:8787"} {
		if err := RequireListener(address); err == nil {
			t.Errorf("accepted %q", address)
		}
	}
}

func TestRemoteFeatureConsentKeepsLocalDataBoundary(t *testing.T) {
	t.Setenv("ARTEX_LOCAL_ONLY", "1")
	t.Setenv("ARTEX_ALLOW_REMOTE_SERVICES", "1")
	if err := RequireServiceURL("https://api.openai.com/v1"); err != nil {
		t.Fatal(err)
	}
	if IsLocalServiceURL("https://api.openai.com/v1") {
		t.Fatal("cloud service classified as local")
	}
	if err := RequireDatabaseDSN("postgres://user:secret@db.example.com:5432/artex"); err == nil {
		t.Fatal("remote database accepted")
	}
	if err := RequireListener(":8787"); err == nil {
		t.Fatal("nonloopback listener accepted")
	}
}
