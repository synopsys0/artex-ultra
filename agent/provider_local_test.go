package agent

import "testing"

func TestLocalProviderRequiresLocalEndpoint(t *testing.T) {
	t.Setenv("ARTEX_LOCAL_ONLY", "1")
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
