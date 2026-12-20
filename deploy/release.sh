#!/usr/bin/env bash
# Installs one release of AWS Roadmaps and switches to it. Run as root by scripts/deploy.ps1.
# If a health check fails, the previous release is started again (database migrations stay).
#
#   release.sh <source.tar>
set -euo pipefail
umask 022

ARCHIVE=$(realpath "$1")
ROOT=/opt/aws-roadmaps
CONF=/etc/aws-roadmaps
RELEASE=$ROOT/releases/$(date -u +%Y%m%dT%H%M%SZ)
SERVICES=(email auth roadmaps)
PYTHON_VERSION=3.15
KEEP_RELEASES=3

# Third-party install scripts run as awsr-build, which can't read any secret.
as_build() {
  runuser -u awsr-build -- env HOME=$ROOT/build UV_PYTHON_INSTALL_DIR=$ROOT/python \
    NEXT_TELEMETRY_DISABLED=1 "$@"
}
# Runs a command of a service with its user and settings.
as_service() {
  local service=$1 release=$2; shift 2
  systemd-run --quiet --wait --pipe --collect -p User="awsr-$service" \
    -p EnvironmentFile="$CONF/$service.env" -p WorkingDirectory="$release/services/$service" \
    -E PYTHONDONTWRITEBYTECODE=1 "$ROOT/venvs/$service/bin/python" "$@"
}
setting() { sed -n "s/^$2=//p" "$CONF/$1.env"; }

cd $ROOT/build  # a folder awsr-build can read
trap 'rm -rf "$RELEASE"' EXIT  # a release that does not build leaves nothing behind
install -d -o awsr-build -g awsr-build "$RELEASE"
tar -xf "$ARCHIVE" -C "$RELEASE" --no-same-owner
chown -R awsr-build:awsr-build "$RELEASE"

echo "== Python packages"
for s in "${SERVICES[@]}"; do
  venv=$ROOT/venvs/$s
  [[ -x $venv/bin/python ]] || as_build uv venv -q --python "$PYTHON_VERSION" "$venv"
  (cd "$RELEASE/services/$s" &&
    as_build uv pip install -q --python "$venv/bin/python" -r requirements.txt -c constraints.txt)
  echo "  $s"
done

echo "== Frontend"
(cd "$RELEASE/frontend" &&
  as_build npm ci --no-audit --no-fund --loglevel=error &&
  as_build env NEXT_PUBLIC_SITE_URL="$(setting frontend NEXT_PUBLIC_SITE_URL)" \
    NODE_OPTIONS=--max-old-space-size=1536 npm run build)
chown -R awsr-frontend "$RELEASE/frontend/.next"

echo "== Signing key and migrations"
if [[ -z "$(ls -A /var/lib/awsr-auth/keys)" ]]; then
  runuser -u awsr-auth -- "$ROOT/venvs/auth/bin/python" -B \
    "$RELEASE/services/auth/scripts/generate_signing_key.py" --keys-dir /var/lib/awsr-auth/keys
fi
for s in auth roadmaps; do as_service "$s" "$RELEASE" -m alembic upgrade head; done

echo "== Switch"
trap - EXIT
UNITS=("${SERVICES[@]/#/awsr@}" awsr-frontend)
activate() {
  ln -sfn "$1" "$ROOT/current.new" && mv -T "$ROOT/current.new" "$ROOT/current"
  systemctl enable -q "${UNITS[@]}"
  systemctl restart "${UNITS[@]}"
}
wait_healthy() {
  local failed=0 s url unit
  for s in "${SERVICES[@]}" frontend; do
    if [[ $s == frontend ]]; then url=http://127.0.0.1:$(setting frontend PORT)/welcome
    else url=http://127.0.0.1:$(setting "$s" PORT)/api/v1/health/ready; fi
    if curl -fsS -o /dev/null --retry 45 --retry-delay 2 --retry-all-errors "$url" 2>/dev/null; then
      echo "  $s: healthy"
    else
      echo "  $s: NOT HEALTHY"; failed=1
      unit=awsr@$s; [[ $s == frontend ]] && unit=awsr-frontend
      journalctl -u "$unit" -n 25 --no-pager
    fi
  done
  return $failed
}
PREVIOUS=$(readlink -f "$ROOT/current" 2>/dev/null || true)
activate "$RELEASE"
if ! wait_healthy; then
  if [[ -d $PREVIOUS && $PREVIOUS != "$ROOT/current" ]]; then
    echo "Going back to $(basename "$PREVIOUS")"; activate "$PREVIOUS"
  fi
  exit 1
fi
ls -1d "$ROOT"/releases/* | head -n "-$KEEP_RELEASES" | xargs -r rm -rf --
echo "Released $(basename "$RELEASE")"
