# Phase 2 formal release

The accepted test commit is pinned by full SHA in `scripts/stage-approved-phase2.mjs`. The build materializes only its chosen runtime, styles and referenced art. Assets are hosted and cached by formal Pages; the browser never contacts the test site. Source tables, backups, timer, and PWA scope remain at the formal origin/path. Future updates change the pin deliberately rather than tracking a mutable branch. Developers with a local test clone can set `PLANET_TEST_CHECKOUT` to build offline from the exact pinned commit.

The narrow formal-only adaptation changes the Dexie name to the existing `creativePlanetV2`, retains the original initializer for V1 storage, changes the test-specific settings notice and reduces the home illustration size without changing the touch target. An initialized user database is not copied or re-seeded, and the sibling test database remains isolated.

`npm run check` runs the formal unit tests (including V1 migration), builds the PWA, and runs a synthetic old-V2 migration/round-trip gate against the actual staged runtime. The old Vite entry remains in source as a reference, not a second running app. To roll back this release, revert the release commit and let the existing Pages pipeline replace the service worker. Export a backup before destructive changes; do not reset browser site data to force a refresh.
