package server

import (
	"encoding/json"
	"testing"
)

func TestMaskedMCPEnvironmentRoundTrip(t *testing.T) {
	stored := json.RawMessage(`{"Authorization":"Bearer local-secret","EMPTY":""}`)
	masked := maskMCPEnvironment(stored)
	if string(masked) != `{"Authorization":"••••","EMPTY":""}` {
		t.Fatalf("unexpected mask %s", masked)
	}
	restored, err := restoreMCPEnvironment(masked, stored)
	if err != nil || string(restored) != string(stored) {
		t.Fatalf("masked update lost credential: %v", err)
	}
	if _, err := restoreMCPEnvironment(masked, nil); err == nil {
		t.Fatal("new server accepted masked credential")
	}
}
