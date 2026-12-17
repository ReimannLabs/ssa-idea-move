#!/bin/sh
# Simulate middleware and Docker without touching a host app or registry.
set -eu
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
sed '/^export PATH=/d' update.sh >"$work/update.sh"
export PATH="$work:$PATH"
cd "$work"
cat > docker <<'MOCK'
#!/bin/sh
set -eu
echo "$*" >> calls
case "$1" in
  ps) if [ -f deployed ]; then echo new; elif [ "$scenario" != stopped ]; then echo old; fi ;;
  inspect)
    case "$3" in
      *Config*) if [ "$scenario" = pinned ]; then echo pinned; else echo ghcr.io/reimannlabs/ssa-idea-move:main; fi ;;
      *Health*) echo "new-id $scenario" ;;
      *) echo old-id ;;
    esac ;;
  pull) [ "$scenario" != offline ] ;;
  image) if [ "$scenario" = unchanged ]; then echo old-id; else echo new-id; fi ;;
  *) exit 1 ;;
esac
MOCK
cat > midclt <<'MOCK'
#!/bin/sh
[ "$*" = 'call -job app.redeploy idea-move' ] || exit 1
touch deployed
echo private-config
MOCK
printf '#!/bin/sh\nexit 0\n' > sleep
chmod +x docker midclt sleep
for scenario in stopped pinned unchanged offline healthy unhealthy; do
  export scenario
  : >calls
  status=0
  sh update.sh >log 2>&1 || status=$?
  if grep -q private-config log; then exit 1; fi
  case "$scenario" in
    stopped|pinned) [ "$status" = 0 ] && ! grep -q pull calls || exit 1 ;;
    unchanged) [ "$status" = 0 ]; grep -q pull calls ;;
    offline|unhealthy) [ "$status" != 0 ] ;;
    healthy) [ "$status" = 0 ]; grep -q 'is healthy' log ;;
  esac
  case "$scenario" in
    healthy|unhealthy) [ -f deployed ]; unlink deployed ;;
    *) [ ! -f deployed ] ;;
  esac
  echo "Passed: $scenario"
done
