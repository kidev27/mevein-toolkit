# Releasing

Installed Tampermonkey scripts check `mevein-toolkit.user.js` on `main` for updates. They update only when its `@version` is higher than theirs, so only a release commit should change the version.

1. Raise `version` in `manifest.json`, following [semantic versioning](https://semver.org).
2. Rename `## Unreleased` in `CHANGELOG.md` to the new version.
3. Update the version in the README's Tampermonkey install link.
4. Run `node scripts/build-userscript.cjs`, then `node --test`. The tests fail if the update URLs, the version or the generated script are wrong.
5. Commit as `build: release X.Y.Z` and push `main`.

The [Release workflow](../.github/workflows/release.yml) then publishes the release on its own. When a push to `main` carries a version with no `vX.Y.Z` release yet, it runs `node --test`, creates the tag on that commit and publishes the release. The notes are that version's section of `CHANGELOG.md`, followed by install steps. Check the **Actions** tab if a release doesn't appear within a few minutes. A missing changelog section or a failing test stops it, and nothing is published.

Never remove `@updateURL` or `@downloadURL` from `scripts/build-userscript.cjs`, and never lower the version on `main`. Either one stops installed scripts from updating.
