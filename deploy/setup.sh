#!/usr/bin/env bash
# Prepares AWS Roadmaps on a server it shares with other sites (ADR 0016): users, folders,
# databases on the existing PostgreSQL, secrets, systemd units and its own Caddy site.
# Run as root by scripts/deploy.ps1 -Setup. Safe to re-run: existing secrets and data are kept.
# Touches nothing outside its own names (awsr-*, /opt/aws-roadmaps, /etc/aws-roadmaps), except one
# `import` line it adds to /etc/caddy/Caddyfile if it is missing.
#
#   setup.sh <site-host> <file-with-external-secrets>
set -euo pipefail
umask 022

SITE_HOST=$1
EXTERNAL=$2   # EMAIL_FROM and SMTP_* for the email service
HERE=$(cd "$(dirname "$0")" && pwd)
SERVICES=(auth email roadmaps)
ROOT=/opt/aws-roadmaps
CONF=/etc/aws-roadmaps
UV_VERSION=0.13.17
export DEBIAN_FRONTEND=noninteractive

echo "== packages (only what is missing; nothing is upgraded)"
need=()
command -v psql >/dev/null || need+=(postgresql)
command -v node >/dev/null || need+=(nodejs)
command -v caddy >/dev/null || need+=(caddy)
if ((${#need[@]})); then apt-get update -q && apt-get install -yq "${need[@]}"; fi
if ! command -v uv >/dev/null; then
  curl -fsSL "https://github.com/astral-sh/uv/releases/download/$UV_VERSION/uv-x86_64-unknown-linux-gnu.tar.gz" |
    tar -xz -C /usr/local/bin --strip-components=1
fi

echo "== users and folders"
for s in "${SERVICES[@]}" frontend build; do
  id "awsr-$s" &>/dev/null || useradd --system --no-create-home --shell /usr/sbin/nologin "awsr-$s"
done
install -d $ROOT $ROOT/releases
install -d -o awsr-build -g awsr-build $ROOT/venvs $ROOT/build $ROOT/python
install -d -o awsr-auth -g awsr-auth -m 700 /var/lib/awsr-auth /var/lib/awsr-auth/keys
install -d -m 700 "$CONF"

echo "== secrets and settings"
touch "$CONF/secrets.env" && chmod 600 "$CONF/secrets.env"
secret() {
  grep -q "^$1=" "$CONF/secrets.env" || echo "$1=$(openssl rand -hex 32)" >> "$CONF/secrets.env"
  sed -n "s/^$1=//p" "$CONF/secrets.env"
}
if [[ -s "$EXTERNAL" ]]; then install -m 600 "$EXTERNAL" "$CONF/external.env"; fi
touch "$CONF/external.env"

EMAIL_KEY=$(secret EMAIL_INTERNAL); OTP_KEY=$(secret OTP)
AUTH_DB=$(secret AUTH_DB); ROADMAPS_DB=$(secret ROADMAPS_DB)
ISSUER=https://$SITE_HOST
AUDIENCE=awsroadmaps-api

write_env() { # name, port; further settings on stdin
  { echo "PORT=$2"; echo "ENVIRONMENT=production"; cat; } | install -m 600 /dev/stdin "$CONF/$1.env"
}
write_env auth 8101 <<EOF
DATABASE_URL=postgresql+psycopg://roadmaps_auth:$AUTH_DB@127.0.0.1:5432/roadmaps_auth
JWT_ISSUER=$ISSUER
JWT_AUDIENCE=$AUDIENCE
COOKIE_SECURE=true
RATE_LIMITS_ENABLED=true
ALLOW_SELF_REGISTRATION=true
REQUIRE_EMAIL_VERIFICATION=true
SIGNING_KEYS_DIR=/var/lib/awsr-auth/keys
OTP_SECRET=$OTP_KEY
EMAIL_SERVICE_URL=http://127.0.0.1:8102
EMAIL_SERVICE_API_KEY=$EMAIL_KEY
EOF
write_env email 8102 <<EOF
INTERNAL_API_KEY=$EMAIL_KEY
FRONTEND_URL=https://$SITE_HOST
EMAIL_BACKEND=smtp
$(grep -E '^(EMAIL_FROM|SMTP_[A-Z]+)=' "$CONF/external.env" || true)
EOF
write_env roadmaps 8103 <<EOF
DATABASE_URL=postgresql+psycopg://roadmaps:$ROADMAPS_DB@127.0.0.1:5432/roadmaps
AUTH_JWKS_URL=http://127.0.0.1:8101/.well-known/jwks.json
JWT_ISSUER=$ISSUER
JWT_AUDIENCE=$AUDIENCE
EOF
# Read by release.sh at build time too: NEXT_PUBLIC_* values are baked into the bundle.
write_env frontend 3100 <<EOF
NODE_ENV=production
AUTH_SERVICE_URL=http://127.0.0.1:8101
ROADMAPS_SERVICE_URL=http://127.0.0.1:8103
NEXT_PUBLIC_SITE_URL=https://$SITE_HOST
EOF

echo "== PostgreSQL: one role and database per service, on the existing server"
provision() { # role, password, database
  runuser -u postgres -- psql -v ON_ERROR_STOP=1 -q <<SQL
SELECT 'CREATE ROLE "$1" LOGIN' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '$1')\gexec
ALTER ROLE "$1" WITH LOGIN PASSWORD '$2';
SELECT 'CREATE DATABASE "$3" OWNER "$1"' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '$3')\gexec
REVOKE CONNECT ON DATABASE "$3" FROM PUBLIC;
GRANT CONNECT ON DATABASE "$3" TO "$1";
SQL
}
cd /
provision roadmaps_auth "$AUTH_DB" roadmaps_auth
provision roadmaps "$ROADMAPS_DB" roadmaps

echo "== systemd"
install -m 644 "$HERE"/systemd/*.service /etc/systemd/system/
systemctl daemon-reload

echo "== Caddy: its own site file, imported by the main Caddyfile"
install -d /etc/caddy/sites
sed -e "s|@SITE_HOST@|$SITE_HOST|g" "$HERE/Caddyfile" > /etc/caddy/sites/aws-roadmaps.caddy
IMPORT='import /etc/caddy/sites/*.caddy'
grep -qxF "$IMPORT" /etc/caddy/Caddyfile || printf '\n%s\n' "$IMPORT" >> /etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null
systemctl reload caddy
echo "AWS Roadmaps is set up for https://$SITE_HOST."
