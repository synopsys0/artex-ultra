// Package localonly defines the privacy boundary for application services.
// Target traffic is governed separately by the engagement's scope.
package localonly

import (
	"fmt"
	"net"
	"net/http"
	"net/url"
	"os"
	"strings"
)

// Enabled keeps local data stores and listeners on this machine by default.
func Enabled() bool { return strings.TrimSpace(os.Getenv("ARTEX_LOCAL_ONLY")) != "0" }

// RemoteServicesAllowed lets configured features use their own enable controls
// without changing the local database and listener boundary. The macOS app sets
// this to 1. An unset value retains the older strict offline behavior.
func RemoteServicesAllowed() bool {
	return !Enabled() || strings.TrimSpace(os.Getenv("ARTEX_ALLOW_REMOTE_SERVICES")) == "1"
}

// IsLocalServiceURL accepts only literal loopback destinations and the Docker
// Desktop host bridge in a Docker deployment. It is independent of the remote
// feature toggle so a keyless local model can be distinguished from a cloud one.
func IsLocalServiceURL(raw string) bool {
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || u == nil || u.Host == "" || (u.Scheme != "http" && u.Scheme != "https") || u.User != nil {
		return false
	}
	host := strings.TrimSuffix(strings.ToLower(u.Hostname()), ".")
	if host == "host.docker.internal" && os.Getenv("ARTEX_DOCKER_LOCAL") == "1" {
		return true
	}
	if ip := net.ParseIP(host); ip != nil && ip.IsLoopback() {
		return true
	}
	return false
}

// RequireServiceURL rejects cloud endpoints for services that receive task data.
// Literal loopback addresses and Docker Desktop's host bridge are supported.
// The latter identifies the Mac, but operators must still verify that the
// service listening there does not itself forward requests to a cloud provider.
func RequireServiceURL(raw string) error {
	if RemoteServicesAllowed() {
		return nil
	}
	if IsLocalServiceURL(raw) {
		return nil
	}
	return fmt.Errorf("strict local mode requires a loopback service URL")
}

// RequireLocalService accepts a host and port for services such as SMTP.
func RequireLocalService(address string) error {
	if RemoteServicesAllowed() {
		return nil
	}
	host, _, err := net.SplitHostPort(address)
	if err != nil {
		return fmt.Errorf("local mode requires a service host and port: %w", err)
	}
	return RequireServiceURL("http://" + net.JoinHostPort(host, "1"))
}

// RequireProxyURL permits an explicitly configured local HTTP or SOCKS proxy.
func RequireProxyURL(raw string) error {
	if RemoteServicesAllowed() {
		return nil
	}
	u, err := url.Parse(raw)
	if err != nil || u == nil {
		return fmt.Errorf("invalid local proxy URL")
	}
	if u.Scheme == "socks5" {
		u.Scheme = "http"
	}
	return RequireServiceURL(u.String())
}

// RequireDatabaseDSN keeps engagement records and credentials on the Mac or
// in the local Compose PostgreSQL service.
func RequireDatabaseDSN(raw string) error {
	if !Enabled() {
		return nil
	}
	u, err := url.Parse(raw)
	if err != nil || u == nil || (u.Scheme != "postgres" && u.Scheme != "postgresql") {
		return fmt.Errorf("local mode requires a PostgreSQL URL")
	}
	if strings.EqualFold(u.Hostname(), "postgres") && os.Getenv("ARTEX_DOCKER_LOCAL") == "1" {
		return nil
	}
	if os.Getenv("ARTEX_DOCKER_LOCAL") == "1" {
		actual := net.ParseIP(u.Hostname())
		expected := net.ParseIP(strings.TrimSpace(os.Getenv("ARTEX_DOCKER_DB_IP")))
		if actual != nil && expected != nil && actual.IsPrivate() && actual.Equal(expected) {
			return nil
		}
	}
	if IsLocalServiceURL("http://" + net.JoinHostPort(u.Hostname(), "1")) {
		return nil
	}
	return fmt.Errorf("local data mode requires a local PostgreSQL address")
}

// RequireListener prevents a native local deployment from accepting remote UI
// or proxy connections. Compose uses an internal container listener and binds
// its published ports to the Mac's loopback address.
func RequireListener(address string) error {
	if !Enabled() || os.Getenv("ARTEX_DOCKER_LOCAL") == "1" || address == "" {
		return nil
	}
	host, _, err := net.SplitHostPort(address)
	if err != nil {
		return err
	}
	ip := net.ParseIP(host)
	if ip == nil || !ip.IsLoopback() {
		return fmt.Errorf("local mode requires a loopback listener")
	}
	return nil
}

// GuardTransport checks every request, including requests created by redirects
// and protocol clients after their initial handshake.
func GuardTransport(base http.RoundTripper) http.RoundTripper {
	if base == nil {
		base = http.DefaultTransport
	}
	if transport, ok := base.(*http.Transport); ok {
		copy := transport.Clone()
		proxy := copy.Proxy
		copy.Proxy = func(req *http.Request) (*url.URL, error) {
			if proxy == nil {
				return nil, nil
			}
			chosen, err := proxy(req)
			if err != nil || chosen == nil || !Enabled() {
				return chosen, err
			}
			if RequireProxyURL(chosen.String()) != nil {
				return nil, nil
			}
			return chosen, nil
		}
		base = copy
	}
	return guardedTransport{base: base}
}

type guardedTransport struct{ base http.RoundTripper }

func (t guardedTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	if err := RequireServiceURL(req.URL.String()); err != nil {
		return nil, err
	}
	return t.base.RoundTrip(req)
}
