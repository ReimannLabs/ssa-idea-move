#!/bin/sh
set -eu
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
image=ghcr.io/reimannlabs/ssa-idea-move:main
container=$(docker ps -q --filter label=com.docker.compose.project=ix-idea-move --filter label=com.docker.compose.service=portal)
[ -n "$container" ] || { echo "No running idea-move portal" >&2; exit 1; }
[ "$(docker inspect -f '{{.Config.Image}}' "$container")" = "$image" ] || exit 0
docker pull "$image"
if [ "$(docker inspect -f '{{.Image}}' "$container")" != "$(docker image inspect -f '{{.Id}}' "$image")" ]; then
  midclt call -job app.redeploy idea-move
fi
