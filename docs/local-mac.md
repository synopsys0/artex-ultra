# Local macOS operation

This edition keeps engagement records on the Mac by default and leaves authorized test traffic available. The Mac app sets `ARTEX_LOCAL_ONLY=1` for local database and listener protection. It also sets `ARTEX_ALLOW_REMOTE_SERVICES=1` so configured integrations work through their individual controls. Automatic third-party usage reporting remains disabled.

## Prepare the Mac

Install Go, Node.js, and PostgreSQL from sources you trust. AI tasks need a model profile. Ollama, LM Studio, llama.cpp, and compatible local servers are supported. Cloud providers can be used when you deliberately save and activate their profiles. They receive the prompts and tool results required to answer those calls.

Run `./install.sh` from the checkout. On macOS its default choice creates a private PostgreSQL cluster, builds a local binary, and starts ARTEX. The backend listens on `127.0.0.1:8787`. PostgreSQL listens on `127.0.0.1:5433` by default. You can set `ARTEX_LOCAL_PG_PORT` before first start if that port is occupied. The first run prints the one-time setup token to the local console.

For separate steps, run `./scripts/init-local-postgres.sh`, `./scripts/build-local-mac.sh`, then `./scripts/start-local-mac.sh`. The private database password, PostgreSQL files, JWT signing key, and encryption keys are ignored by Git. The launcher sets a restrictive file creation mask. Back up `data/` and `.private/` together. Losing `.private/secrets/secret.key` makes encrypted credentials unreadable.

For a Dock application, run `./scripts/package-local-mac-app.sh --install-dock` after a successful local build. It packages the current Mac architecture into `ARTEX Ultra Local.app`, installs a copy under `~/Applications`, and adds it to the Dock. The app starts its own PostgreSQL cluster on loopback port 55431 and serves the UI on loopback port 8877. Its task data, editable skills, logs, and private keys live in `~/Library/Application Support/ARTEX Ultra Local`. The bundle includes the locked browser tools and browser binaries, so starting the app does not download them. PostgreSQL and a chosen model profile remain prerequisites. To stop the backend and its PostgreSQL cluster, quit the app. The console log is in the app's Application Support directory.

In the model settings, enter a local model name and a literal loopback endpoint such as `http://127.0.0.1:11434/v1`, or save a remote provider profile and activate it. A key is optional for a local gateway. The application stays idle without a usable model profile. Environment-based cloud configuration requires an explicit `ARTEX_LLM_PROVIDER` value, so an unrelated API key in the process environment does not select a provider by itself. A model gateway at `127.0.0.1` can still forward to the cloud, so verify its own routing.

## Privacy and integration controls

- The PostgreSQL database and native API listeners remain local. The Docker database uses its private container address.
- Remote AI needs a saved and activated model profile. Web search has a Settings switch and starts off. Threat feeds have enable and schedule controls. Notifications have a global switch and per-channel switches. HTTP MCP servers have an enable switch. New channels, sources, and MCP servers start disabled.
- Online release checks and application updates require a manual action in Settings. This fork must publish its own release before the updater can find one. The app does not fall back to the older publisher's binary.
- `ARTEX_ALLOW_REMOTE_SERVICES=0` is an additional strict policy that blocks remote integration endpoints while preserving local database and listener settings. It does not prevent general testing commands from opening network connections.
- The packaged Playwright CLI's own version notifier is disabled for tools launched by ARTEX. The build also suppresses npm's update notifier.
- The embedded UI uses a content security policy that blocks browser requests for remote images and scripts. It stores the login session in an HttpOnly cookie and sends event streams without tokens in URLs.
- Model, notification, and MCP credentials are encrypted before database storage. Older plaintext rows are migrated after the key is loaded. A database backup made before migration still contains plaintext secrets.

The Mac build downloads pinned Go modules and npm packages. It suppresses npm audit uploads, Next.js build telemetry, and npm package lifecycle scripts. It refuses to build if the Go toolchain reports that telemetry uploading is enabled. Docker builds also download base images, system packages, Playwright, and its Chromium runtime. Review those inputs before using a container with workplace data.

After a successful connected build, `ARTEX_OFFLINE_BUILD=1 ./scripts/build-local-mac.sh` rebuilds from the local caches. It disables module lookup and npm registry access and points any missing Playwright browser download at a closed loopback port so the build fails locally if a required artifact is absent.

## Target access and its limit

Network tools, custom tools, and test traffic can still reach the systems in your engagement. The application cannot prove that an arbitrary command or installed tool will contact only authorized targets. The existing policy engine and recording proxy do not enforce a whole-process network boundary on macOS. A local model server can also make its own outbound requests. For a strict guarantee, run the program and the model in a dedicated VM or isolated network with outbound rules that allow only approved target ranges and necessary local services. Test those rules independently before supplying work data.

## Restricted container operation

Copy `.env.example` to `.env.restricted` and set a unique `POSTGRES_PASSWORD`. Set `ARTEX_TARGET_CIDRS` to comma-separated IP ranges for the current written engagement scope. The stack refuses to start if that value is empty or includes a route that covers the whole internet. A local model can use `host.docker.internal` with `ARTEX_MODEL_PORT` set to its port. A remote model or other integration needs its destination in `ARTEX_SERVICE_CIDRS`, separate from the engagement targets, and an approved DNS resolver when names are used. Check the chosen destination before enabling it.

Start this stack with `docker compose --env-file .env.restricted -f docker-compose.restricted.yml up -d --build --wait`. The firewall container applies a default-deny output policy before the ARTEX service starts. It permits the local app, its private PostgreSQL network, the selected model port on the Mac, and the target ranges supplied for this engagement. The ARTEX container has no network-administration capability. Published UI and proxy ports bind only to the Mac's loopback interface.

Target DNS is blocked by default. If names are required, set `ARTEX_TARGET_DNS_IP` to an approved private resolver address for the engagement and verify where that resolver forwards queries. This permits DNS traffic through Docker's embedded resolver. A hostname can still encode data in a DNS query, so treat the approved resolver as a data destination in the engagement's network policy. Use literal target IPs when the strictest data boundary is needed.

Stop the stack with `docker compose --env-file .env.restricted -f docker-compose.restricted.yml down`. Its named volumes remain on the Mac. To change target ranges between engagements, stop the stack and start it with a new `.env.restricted` file so the firewall container is recreated with the new policy. The private Docker subnets are configurable if they conflict with your work network. The restricted stack has an automated CI check that confirms a synthetic allowed target is reachable and a direct connection to an external IP is blocked.

In the restricted container, each approved remote feature also needs its destination covered by `ARTEX_SERVICE_CIDRS`. Service IP addresses can change, so confirm the destination with the service operator before adding it. The native app keeps its database and listeners local even when remote integrations are enabled.

## Verify before using workplace data

1. Inspect the checkout and its locked dependencies, then build with `./scripts/build-local-mac.sh`. The build step requires network access to package registries.
2. Start the app with `./scripts/start-local-mac.sh`. Confirm the API and PostgreSQL listeners are bound to loopback and that your model service uses a local model.
3. With remote features disabled, monitor process, browser, DNS, and network activity while opening the dashboard, Settings, model page, and a sample report containing a remote image URL. Confirm that no request reaches GitHub, Vercel, a cloud model provider, or that image URL. Then enable one integration at a time and verify that it contacts only the destinations required for that feature.
4. Exercise a synthetic engagement against a permitted test target. Observe traffic reaching only the intended target and local services. Include restarts and an idle period in the observation.
5. Keep the Mac's account, browser profile, database, local model server, and private keys restricted to the engagement. Remove old database backups containing plaintext credentials after a verified migration and replacement backup.

This procedure is a verification plan. A static code review and successful build cannot certify that the entire host, every dependency, every custom tool, and every installed model gateway makes zero external connections.
