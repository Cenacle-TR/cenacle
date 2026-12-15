#!/bin/sh
# SPDX-License-Identifier: AGPL-3.0-only
#
# OpenSSL's FIPS provider for the idp-fips image, built once (docs/security/fips.md).
#
#   ci/fips-provider.sh build   builds the fips-provider-files stage of idp/Dockerfile
#                               for amd64 and arm64 into an OCI layout under $CACHE_ROOT
#                               and prints its digest, to be pinned in ci/fips-provider.digest
#   ci/fips-provider.sh args    prints the buildx flag that uses the pinned build, or
#                               nothing (the image then compiles the provider itself)
#
# The digest is what makes the shortcut safe: the layout lives on the CI host,
# where other jobs could write, but BuildKit only takes content whose digest
# matches the one reviewed in the repository.
set -eu

here="$(cd "$(dirname "$0")" && pwd)"
layout="${CACHE_ROOT:?}/fips-provider"
pinned="$(sed -n 's/^\(sha256:[0-9a-f]\{64\}\)$/\1/p' "$here/fips-provider.digest" 2>/dev/null | head -n 1)"

case "${1:-}" in
build)
  : "${BUILDER:?}"
  tmp="$layout.new"
  rm -rf "$tmp"
  docker buildx build --builder "$BUILDER" -f idp/Dockerfile --target fips-provider-files \
    --platform linux/amd64,linux/arm64 --provenance false --sbom false \
    --output "type=oci,dest=$tmp,tar=false" . >&2
  digest="$(sed -n 's/.*"digest":"\(sha256:[0-9a-f]\{64\}\)".*/\1/p' "$tmp/index.json" | head -n 1)"
  [ -n "$digest" ] || { echo "no digest in $tmp/index.json" >&2; exit 1; }
  # One layout per build: a pinned digest stays usable until the pin moves.
  mkdir -p "$layout"
  hex="${digest#sha256:}"
  rm -rf "${layout:?}/${hex:?}"
  mv "$tmp" "$layout/$hex"
  echo "$digest"
  ;;
args)
  if [ -z "$pinned" ]; then
    echo "fips-provider: no pinned digest; the image compiles the provider" >&2
  elif [ -f "$layout/${pinned#sha256:}/blobs/sha256/${pinned#sha256:}" ]; then
    echo "--build-context fips-provider-files=oci-layout://$layout/${pinned#sha256:}@$pinned"
  else
    echo "fips-provider: $pinned is not on this host; the image compiles the provider" >&2
  fi
  ;;
*)
  echo "usage: ci/fips-provider.sh build|args" >&2
  exit 2
  ;;
esac
