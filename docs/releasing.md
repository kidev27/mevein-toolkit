# Releasing

Installed Tampermonkey scripts check `mevein-toolkit.user.js` on `main` for updates. They update only when its `@version` is higher than theirs, so only a release commit should change the version.

1. Raise `version` in `manifest.json`, following [semantic versioning](https://semver.org).
2. Rename `## Unreleased` in `CHANGELOG.md` to the new version.
3. Update the version in the README's Tampermonkey install link.
4. Run `node scripts/build-userscript.cjs`, then `node --test`. The tests fail if the update URLs, the version or the generated script are wrong.
5. Commit as `build: release X.Y.Z` and push `main`.
6. On GitHub, draft a release with the tag `vX.Y.Z`, including the `v`, targeting `main`.

Never remove `@updateURL` or `@downloadURL` from `scripts/build-userscript.cjs`, and never lower the version on `main`. Either one stops installed scripts from updating.
