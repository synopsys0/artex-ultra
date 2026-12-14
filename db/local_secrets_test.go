package db

import (
	"bytes"
	"encoding/json"
	"fmt"
	"testing"
	"time"

	"github.com/Autumn-27/artex/security/secretbox"
)

func TestLocalCredentialsEncryptedInJSONStores(t *testing.T) {
	box, err := secretbox.LoadOrCreateKey(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	d := (&DB{}).WithSecrets(box)
	channel := json.RawMessage(`{"url":"http://127.0.0.1:7777/hook","headers":{"Authorization":"Bearer private"}}`)
	sealed, err := d.notificationConfig("webhook", channel, true)
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(sealed, []byte("Bearer private")) || bytes.Contains(sealed, []byte("7777/hook")) {
		t.Fatal("notification secret remains plaintext")
	}
	opened, err := d.notificationConfig("webhook", sealed, false)
	if err != nil {
		t.Fatal(err)
	}
	var original, restored map[string]any
	if err := json.Unmarshal(channel, &original); err != nil {
		t.Fatal(err)
	}
	if err := json.Unmarshal(opened, &restored); err != nil {
		t.Fatal(err)
	}
	if original["url"] != restored["url"] {
		t.Fatal("notification URL did not round trip")
	}
	wrapped, err := d.mcpEnvironment(json.RawMessage(`{"Authorization":"Bearer private"}`), true)
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(wrapped, []byte("Bearer private")) {
		t.Fatal("MCP credential remains plaintext")
	}
	unwrapped, err := d.mcpEnvironment(wrapped, false)
	if err != nil {
		t.Fatal(err)
	}
	if string(unwrapped) != `{"Authorization":"Bearer private"}` {
		t.Fatal("MCP credential did not round trip")
	}
}

func TestProfileCredentialEncryptedInDatabase(t *testing.T) {
	dsn, _, err := DSN()
	if err != nil {
		t.Skip("PostgreSQL test database is not configured")
	}
	d, err := Open(dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()
	box, err := secretbox.LoadOrCreateKey(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	d.WithSecrets(box)
	id, err := d.SaveProfile(&LLMProfile{Name: fmt.Sprintf("test-local-key-%d", time.Now().UnixNano()), Format: "openai", Model: "local-model", BaseURL: "http://127.0.0.1:11434/v1", APIKey: "private-value"})
	if err != nil {
		t.Fatal(err)
	}
	defer d.Exec(`DELETE FROM llm_profiles WHERE id=$1`, id)
	var stored string
	if err := d.QueryRow(`SELECT api_key FROM llm_profiles WHERE id=$1`, id).Scan(&stored); err != nil {
		t.Fatal(err)
	}
	if !secretbox.IsSealed(stored) || stored == "private-value" {
		t.Fatal("model credential stored in plaintext")
	}
	profile, err := d.ProfileByID(id)
	if err != nil || profile == nil || profile.APIKey != "private-value" {
		t.Fatalf("credential round trip failed: %v", err)
	}
}
