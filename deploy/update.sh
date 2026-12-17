#!/bin/sh
# Install on a root-owned path outside the portal's writable dataset.
set -eu
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
image=ghcr.io/reimannlabs/ssa-idea-move:main

portal_container() {
  docker ps -q --filter label=com.docker.compose.project=ix-idea-move \
    --filter label=com.docker.compose.service=portal
}

container=$(portal_container)
# Respect manual stops and rollback tags.
[ -n "$container" ] || exit 0
configured=$(docker inspect -f '{{.Config.Image}}' "$container")
[ "$configured" = "$image" ] || exit 0
previous=$(docker inspect -f '{{.Image}}' "$container")
docker pull --quiet "$image" >/dev/null
candidate=$(docker image inspect -f '{{.Id}}' "$image")
[ "$previous" != "$candidate" ] || exit 0
# Do not restart an app stopped or replaced during the pull.
current=$(portal_container)
[ "$container" = "$current" ] || exit 0
echo "Updating idea-move from $previous to $candidate"
# TrueNAS returns the complete app configuration. Keep it private.
midclt call -job app.redeploy idea-move >/dev/null
for attempt in $(seq 1 30); do
  current=$(portal_container)
  if [ -n "$current" ]; then
    state=$(docker inspect -f '{{.Image}} {{.State.Health.Status}}' "$current")
    if [ "$state" = "$candidate healthy" ]; then
      echo "idea-move is healthy on $candidate"
      exit 0
    fi
  fi
  sleep 3
done
echo "idea-move failed its health check. Check Apps logs and roll back if needed. Previous image: $previous" >&2
exit 1
