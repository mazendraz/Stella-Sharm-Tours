#!/usr/bin/env bash
# Release entry point on the VPS (CI streams it over SSH):
#   deploy-release.sh production SHA         deploy a commit merged to main
#   deploy-release.sh production --rollback  return to the previous release
# It archives the release commit's infra/ under release-checkouts/<SHA> and runs
# that commit's deploy.sh, so a rollback uses the previous release's own files.
set -euo pipefail
umask 077
target=${1:?Usage: deploy-release.sh production|staging SHA|--rollback}
requested=${2:?Supply a commit SHA or --rollback}
root=${STELLA_ROOT:-/srv/stella}
repository=${STELLA_GIT_REPO:-$root/repo}
[[ "$target" == production || "$target" == staging ]] || exit 2
[[ "$root" == /* && -d "$root" ]] || exit 2
if [[ "$requested" == --rollback ]]; then
  record="$root/$target/releases/previous"
  [[ -f "$record" && ! -L "$record" ]] || { echo 'No previous release recorded; rollback refused' >&2; exit 1; }
  sha=$(cat -- "$record")
else
  sha=$requested
fi
[[ "$sha" =~ ^[a-f0-9]{40}$ ]] || { echo 'Only 40-character commit SHAs are accepted' >&2; exit 2; }
store="$root/release-checkouts"
mkdir -p -- "$store"
chmod 700 -- "$store"
checkout="$store/$sha"

# Both environment jobs can share Git objects. None changes its working tree.
exec 7>"$store/.prepare.lock"
flock 7
# A new release needs a current origin/main: deploy.sh refuses commits not on it.
if [[ "$requested" != --rollback ]] || ! git -C "$repository" cat-file -e "$sha^{commit}" 2>/dev/null; then
  git -C "$repository" fetch --quiet origin
fi
if [[ ! -d "$checkout" ]]; then
  [[ $(git -C "$repository" rev-parse --verify "$sha^{commit}") == "$sha" ]]
  temporary=$(mktemp -d "$store/.release.XXXXXX")
  cleanup() {
    chmod -R u+w -- "$temporary"
    rm -rf -- "$temporary"
  }
  trap cleanup EXIT
  git -C "$repository" archive "$sha" infra | tar -xf - -C "$temporary"
  test -f "$temporary/infra/deploy.sh"
  chmod -R a-w -- "$temporary"
  mv -T -- "$temporary" "$checkout"
  trap - EXIT
fi
[[ ! -L "$checkout" && -f "$checkout/infra/deploy.sh" ]]
flock -u 7
exec 7>&-
if [[ "$requested" == --rollback ]]; then
  exec bash "$checkout/infra/deploy.sh" "$target" --rollback
fi
exec bash "$checkout/infra/deploy.sh" "$target" "$sha"
