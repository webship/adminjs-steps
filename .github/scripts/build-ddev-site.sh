#!/usr/bin/env bash
# Builds the app the suite runs against, in a DDEV project of type generic: the
# pack's test app (site/: a small library admin made with the admin panel 7 and
# its Express plugin, with the Books, Authors and Categories resources, the
# Publish and Unpublish actions of a book, a dashboard of its own, and the
# sign-in of the plugin's authenticated router), its packages installed from
# site/package-lock.json, served in production mode by Node.js 24 as a daemon
# of the web container at https://<PROJECT_NAME>.ddev.site. The data is a JSON
# file of the project (data/db.json), seeded from site/seed.json.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME      the DDEV project name                          (default adminjssteps)
#   SITE_DIR          the project folder                             (default a new temporary folder)
#   ACCOUNT_PASSWORD  the password of the accounts below             (default dD.123123ddd)
#   MEMORY_LIMIT      the memory cap of the web container            (default 1g)
#   START_LOCK        a lock file held (flock) while the project starts, on a machine where other
#                     builds start projects too                    (default none)
#   ACCOUNTS_ONLY     1: build nothing; write the accounts below again
#   REMOVE_ACCOUNTS   1: build nothing; remove the accounts below
#   COUNTS_ONLY       1: build nothing; print what the app holds (accounts, records), to compare runs
#
# The accounts are configuration: this script writes them (bin/accounts.mjs
# reads a file only its owner may read, keeps a scrypt hash, and deletes the
# file) and cucumber.js names them; the features never create or delete one.
#   administrator@example.com  Administrator  everything, the Publish and Unpublish actions, deleting
#   editor@example.com         Editor         creates and edits records; may not delete or publish
#
# Nothing is installed that the app does not bring: no hosted service, no
# account at any vendor, no telemetry.
set -euo pipefail

PROJECT_NAME="${PROJECT_NAME:-adminjssteps}"
ACCOUNT_PASSWORD="${ACCOUNT_PASSWORD:-dD.123123ddd}"
MEMORY_LIMIT="${MEMORY_LIMIT:-1g}"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"
SITE_URL="https://${PROJECT_NAME}.ddev.site"
ACCOUNTS='[{"email":"administrator@example.com","fullName":"Administrator","role":"administrator"},{"email":"editor@example.com","fullName":"Editor","role":"editor"}]'

mkdir -p "$SITE_DIR"
SITE_DIR="$(cd "$SITE_DIR" && pwd)"
cd "$SITE_DIR"

# A command in the web container, with stdin closed (an open stdin pipe keeps
# some tools waiting for input).
in_web() {
  ddev exec "$1" </dev/null
}

# Wait until the app answers on its own port in the web container.
wait_for_app() {
  local attempt
  for attempt in $(seq 1 90); do
    if ddev exec "curl -fsS -o /dev/null http://127.0.0.1:3000/health" </dev/null >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  echo "The app did not answer; the last lines of the web container:" >&2
  ddev logs -s web --tail 40 </dev/null >&2 || true
  return 1
}

# The accounts (see the header): a file only its owner reads, which
# bin/accounts.mjs reads and deletes. The app reads the accounts at each
# sign-in, so it needs no restart.
write_accounts() {
  if [ "${1:-add}" = remove ]; then
    in_web 'cd /var/www/html && node bin/accounts.mjs remove administrator@example.com editor@example.com'
  else
    (umask 077; printf '{"password":%s,"accounts":%s}\n' "$(printf '%s' "$ACCOUNT_PASSWORD" | python3 -c 'import json,sys; print(json.dumps(sys.stdin.read()))')" "$ACCOUNTS" > .ddev/admin-accounts.json)
    in_web 'cd /var/www/html && node bin/accounts.mjs add .ddev/admin-accounts.json'
    rm -f .ddev/admin-accounts.json
  fi
}

if [ "${ACCOUNTS_ONLY:-}" = "1" ]; then
  write_accounts
  exit 0
fi
if [ "${REMOVE_ACCOUNTS:-}" = "1" ]; then
  write_accounts remove
  exit 0
fi
if [ "${COUNTS_ONLY:-}" = "1" ]; then
  in_web 'cd /var/www/html && node bin/counts.mjs'
  exit 0
fi

# A project of this name somewhere else is somebody else's: never touch it.
if ddev describe "$PROJECT_NAME" -j </dev/null >/dev/null 2>&1; then
  EXISTING="$(ddev describe "$PROJECT_NAME" -j </dev/null 2>/dev/null | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['approot'])" || true)"
  if [ -n "$EXISTING" ] && [ "$EXISTING" != "$SITE_DIR" ]; then
    echo "A DDEV project named $PROJECT_NAME already lives at $EXISTING. Choose another PROJECT_NAME, or delete that project first." >&2
    exit 1
  fi
fi

# The test app: its files at the project's root (the data folder is made on
# its first start).
rm -rf bin components store node_modules .adminjs
cp -a "$REPO_DIR/site/." .
rm -rf data

# A generic project with no database container: the web container runs no web
# server of its own; the router sends ports 80 and 443 of the project's address
# to the app's server on port 3000.
ddev config --project-type=generic --webserver-type=generic --docroot="" --project-name="$PROJECT_NAME" \
  --nodejs-version=24 --omit-containers=db </dev/null

cat > .ddev/admin-serve.sh <<'SERVE'
#!/usr/bin/env bash
# Serves the admin on port 3000 in production mode, with the data in data/.
# It waits for all the packages (npm ci writes node_modules/.package-lock.json last) rather than fail.
cd /var/www/html && [ -f node_modules/.package-lock.json ] || { sleep 5; exit 1; }
export NODE_ENV=production PORT=3000 DATA=/var/www/html/data
exec node server.mjs
SERVE
chmod +x .ddev/admin-serve.sh
cat > .ddev/config.adminjs.yaml <<'CONFIG'
# The admin in this project. The web container serves no files of its own:
# the router sends ports 80 and 443 of the project's address to the app's
# server on port 3000, which the web container runs as a daemon.
web_extra_exposed_ports:
  - name: admin
    container_port: 3000
    http_port: 80
    https_port: 443
web_extra_daemons:
  - name: admin
    command: "bash /var/www/html/.ddev/admin-serve.sh"
    directory: /var/www/html
CONFIG
# A memory cap, so a build on a shared machine never takes more than its share.
cat > .ddev/docker-compose.memory.yaml <<MEMORY
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
MEMORY
if [ -n "${START_LOCK:-}" ]; then
  flock -x "$START_LOCK" ddev start -y </dev/null
else
  ddev start -y </dev/null
fi

# The packages of the lock file, then the app (it bundles the dashboard
# component once, as it starts).
in_web 'cd /var/www/html && npm ci --omit=dev --no-audit --no-fund'
ddev exec "supervisorctl restart webextradaemons:admin >/dev/null 2>&1; true" </dev/null
wait_for_app
write_accounts

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
VERSION="$(python3 -c "import json; print(json.load(open('node_modules/adminjs/package.json'))['version'])" 2>/dev/null || echo unknown)"
echo "Built the test admin (admin panel $VERSION, production) at $SITE_URL"
