# Releasing

Push or merge to `main`. The [Release workflow](../.github/workflows/release.yml) reads non-merge commits since the current version tag. For a squash merge, use the commit format in the squash title.

| Commit | From 0.6.2 |
| --- | --- |
| `fix(upgrade): correct bag counts` | 0.6.3 |
| `feat: add timers` | 0.7.0 |
| `feat(export)!: change the code format` or a breaking change footer | 1.0.0 |
| Other ordinary commits, including docs, tests and chores | No release |

The largest change wins once per run. Leave the manifest version and README install link to the workflow. It builds release notes from qualifying commit subjects. To supply a complete set of player-facing notes, write them under `## Unreleased` at the top of CHANGELOG.md. That section takes precedence over generated notes.

Keep the generated script in sync when changing source files with `node scripts/build-userscript.cjs`. Run `node --test` locally. The workflow regenerates the script with the new version, runs the tests, pushes the release commit and tag together, and publishes the GitHub release. Tampermonkey checks the script on main for a higher version. Keep both update URLs intact.

If publishing fails, run **Actions → Release → Run workflow** on main. A rerun can publish an existing version tag without another bump. If main advances during a run, the push fails safely and the next run checks the latest main.
