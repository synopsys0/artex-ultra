package agent

import "testing"

func TestLocalProviderRequiresLocalEndpoint(t *testing.T) {
	t.Setenv("ARTEX_LOCAL_ONLY", "1")
	t.Setenv("ARTEX_ALLOW_REMOTE_SERVICES", "0")
	if _, err := ConfigFrom("openai", "local-model", "https://api.openai.com/v1", "secret", "").NewProvider(); err == nil {
		t.Fatal("remote model endpoint accepted")
	}
	if _, err := ConfigFrom("openai", "local-model", "http://127.0.0.1:11434/v1", "", "").NewProvider(); err != nil {
		t.Fatalf("local model without cloud key rejected: %v", err)
	}
	t.Setenv("ARTEX_LLM_BASE_URL", "https://api.openai.com/v1")
	t.Setenv("OPENAI_API_KEY", "unused-key")
	if _, ok := FromEnv(); ok {
		t.Fatal("cloud environment key selected in local mode")
	}
}

func TestRemoteModelRequiresExplicitEnvironmentChoice(t *testing.T) {
	t.Setenv("ARTEX_LOCAL_ONLY", "1")
	t.Setenv("ARTEX_ALLOW_REMOTE_SERVICES", "1")
	t.Setenv("ARTEX_LLM_BASE_URL", "https://api.openai.com/v1")
	t.Setenv("OPENAI_API_KEY", "test-key")
	t.Setenv("ARTEX_LLM_PROVIDER", "")
	if _, ok := FromEnv(); ok {
		t.Fatal("ambient cloud key selected without provider choice")
	}
	t.Setenv("ARTEX_LLM_PROVIDER", "openai")
	cfg, ok := FromEnv()
	if !ok || cfg.BaseURL != "https://api.openai.com/v1" {
		t.Fatalf("explicit cloud provider unavailable: %+v, %v", cfg, ok)
	}
	if _, err := cfg.NewProvider(); err != nil {
		t.Fatalf("explicit provider construction failed: %v", err)
	}
}
