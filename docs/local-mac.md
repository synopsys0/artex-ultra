# Local macOS operation

This edition processes models and stores engagement records on the Mac when its local mode is enabled. It leaves authorized test traffic available. The service defaults to `ARTEX_LOCAL_ONLY=1` even when the binary is started directly.

## Prepare the Mac

Install Go, Node.js, and PostgreSQL from sources you trust. The local build needs a local OpenAI-compatible model server for AI tasks. Ollama, LM Studio, llama.cpp, and compatible servers are supported. Check that the selected model is already available on your Mac and that the model server itself has no cloud routing or telemetry.

Run `./install.sh` from the checkout. On macOS its default choice creates a private PostgreSQL cluster, builds a local binary, and starts ARTEX. The backend listens on `127.0.0.1:8787`. PostgreSQL listens on `127.0.0.1:5433` by default. You can set `ARTEX_LOCAL_PG_PORT` before first start if that port is occupied. The first run prints the one-time setup token to the local console.

For separate steps, run `./scripts/init-local-postgres.sh`, `./scripts/build-local-mac.sh`, then `./scripts/start-local-mac.sh`. The private database password, PostgreSQL files, JWT signing key, and encryption keys are ignored by Git. The launcher sets a restrictive file creation mask. Back up `data/` and `.private/` together. Losing `.private/secrets/secret.key` makes encrypted credentials unreadable.

For a Dock application, run `./scripts/package-local-mac-app.sh --install-dock` after a successful local build. It packages the current Mac architecture into `ARTEX Ultra Local.app`, installs a copy under `~/Applications`, and adds it to the Dock. The app starts its own PostgreSQL cluster on loopback port 55431 and serves the UI on loopback port 8877. Its task data, editable skills, logs, and private keys live in `~/Library/Application Support/ARTEX Ultra Local`. The bundle includes the locked browser tools and browser binaries, so starting the app does not download them. PostgreSQL and a local model server remain local prerequisites. To stop the backend and its PostgreSQL cluster, quit the app. The console log is in the app's Application Support directory.

In the model settings, enter the exact local model name and a literal loopback endpoint such as `http://127.0.0.1:11434/v1`. A key is optional for a local gateway. The application stays idle without a usable model profile. Existing OpenAI and Anthropic environment keys are ignored in local mode. A model gateway at `127.0.0.1` can still forward to the cloud. Verify that the gateway runs the model on the Mac.

## What local mode enforces

- Model, database, HTTP MCP, threat feed, notification, and SMTP service endpoints must resolve to literal loopback addresses. `host.docker.internal` is also accepted for Docker Desktop connections to a model running on the Mac. The Compose database service name `postgres` is accepted for the database only.
- Model and integration HTTP redirects are checked again at the request boundary. Environment proxy settings are ignored for guarded HTTP service traffic in local mode.
- Online release checks and online application updates are disabled. The UI only checks for updates after a manual action when local mode is disabled.
- The packaged Playwright CLI's own version notifier is disabled for tools launched by ARTEX. The build also suppresses npm's update notifier.
- The embedded UI uses a content security policy that blocks browser requests for remote images and scripts. It stores the login session in an HttpOnly cookie and sends event streams without tokens in URLs.
- Model, notification, and MCP credentials are encrypted before database storage. Older plaintext rows are migrated after the key is loaded. A database backup made before migration still contains plaintext secrets.

The Mac build downloads pinned Go modules and npm packages. It suppresses npm audit uploads, Next.js build telemetry, and npm package lifecycle scripts. It refuses to build if the Go toolchain reports that telemetry uploading is enabled. Docker builds also download base images, system packages, Playwright, and its Chromium runtime. Review those inputs before using a container with workplace data.

After a successful connected build, `ARTEX_OFFLINE_BUILD=1 ./scripts/build-local-mac.sh` rebuilds from the local caches. It disables module lookup and npm registry access and points any missing Playwright browser download at a closed loopback port so the build fails locally if a required artifact is absent.

## Target access and its limit

Network tools, custom tools, and test traffic can still reach the systems in your engagement. The application cannot prove that an arbitrary command or installed tool will contact only authorized targets. The existing policy engine and recording proxy do not enforce a whole-process network boundary on macOS. A local model server can also make its own outbound requests. For a strict guarantee, run the program and the model in a dedicated VM or isolated network with outbound rules that allow only approved target ranges and necessary local services. Test those rules independently before supplying work data.

## Restricted container operation

Copy `.env.example` to `.env.restricted` and set a unique `POSTGRES_PASSWORD`. Set `ARTEX_TARGET_CIDRS` to comma-separated IP ranges for the current written engagement scope. The stack refuses to start if that value is empty or includes a route that covers the whole internet. Set `ARTEX_LLM_BASE_URL` to a model server on the Mac using `host.docker.internal` and set `ARTEX_MODEL_PORT` to that server's port. Check that the model server does not forward work data to another service.

Start this stack with `docker compose --env-file .env.restricted -f docker-compose.restricted.yml up -d --build --wait`. The firewall container applies a default-deny output policy before the ARTEX service starts. It permits the local app, its private PostgreSQL network, the selected model port on the Mac, and the target ranges supplied for this engagement. The ARTEX container has no network-administration capability. Published UI and proxy ports bind only to the Mac's loopback interface.

Target DNS is blocked by default. If names are required, set `ARTEX_TARGET_DNS_IP` to an approved private resolver address for the engagement and verify where that resolver forwards queries. This permits DNS traffic through Docker's embedded resolver. A hostname can still encode data in a DNS query, so treat the approved resolver as a data destination in the engagement's network policy. Use literal target IPs when the strictest data boundary is needed.

Stop the stack with `docker compose --env-file .env.restricted -f docker-compose.restricted.yml down`. Its named volumes remain on the Mac. To change target ranges between engagements, stop the stack and start it with a new `.env.restricted` file so the firewall container is recreated with the new policy. The private Docker subnets are configurable if they conflict with your work network. The restricted stack has an automated CI check that confirms a synthetic allowed target is reachable and a direct connection to an external IP is blocked.

Local mode blocks integrations whose destination is remote. Their code and settings remain available. Explicitly setting `ARTEX_LOCAL_ONLY=0` restores online integration behavior when a deployment permits it. This setting also restores online update checks and cloud model endpoints.

## Verify before using workplace data

1. Inspect the checkout and its locked dependencies, then build with `./scripts/build-local-mac.sh`. The build step requires network access to package registries.
2. Start the app with `./scripts/start-local-mac.sh`. Confirm the API and PostgreSQL listeners are bound to loopback and that your model service uses a local model.
3. Monitor process, browser, DNS, and network activity while opening the dashboard, Settings, model page, and a sample report containing a remote image URL. Confirm that no request reaches GitHub, Vercel, a cloud model provider, or that image URL.
4. Exercise a synthetic engagement against a permitted test target. Observe traffic reaching only the intended target and local services. Include restarts and an idle period in the observation.
5. Keep the Mac's account, browser profile, database, local model server, and private keys restricted to the engagement. Remove old database backups containing plaintext credentials after a verified migration and replacement backup.

This procedure is a verification plan. A static code review and successful build cannot certify that the entire host, every dependency, every custom tool, and every installed model gateway makes zero external connections.
