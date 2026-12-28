# Permanent regression baseline

Run from a checkout using Node.js 24: `node --test .github/regression/*.test.mjs`.
No npm install, ROM, private save or browser profile is required. All test
rosters, item mappings and storage strings are synthetic. GitHub Actions runs
these tests on pull requests and main pushes. Data used in a test is never
imported by the public application's title or battle entry point.

The golden digests were produced from the verified public version **0.73.291**,
commit `051be74ba15a983ec28e1bbe8dfaf05e8a10a8ce` (not from the candidate).
They cover the actual three production item/strategy/transfer adapters. They
include output events, RNG state, inventory/stack changes, errors and
presentation metadata. When changing an internal module, preserve these
digests unless a reviewed gameplay correction intentionally changes an outcome.
Do not regenerate a digest simply to make a failed test pass. Synthetic
learning in the strategy test is only a fixture to visit all ordinary effects;
it neither changes the shipped rules nor unlocks real player skills.

## Architecture and scope

- `entry/start.mjs` and `entry/title.mjs`: title boot and lazy runtime loading.
- `site.bundle.mjs`: current production entry and source-specific story/route
  adapters; the complete original pre-bundle source is not yet available.
- `engine/`: shared campaign handoff, owned saves, battle movement, targeting,
  physical and strategy resolution, AI, item transactions, presentation.
- `free-mode/`: source-defined admission, battle data, per-stage event and
  reward proof; do not flatten distinct route rules into one fake path.
- `ng-plus/`: source-backed item/class and replay rules.
- `campaign-storage.mjs`: synchronous durable game-record transport.

The existing names in the test-only bundle probe are explicit adapter anchors.
If modularization changes them, replace the probe bindings with equivalent
public testable entry points while keeping the same fixtures/goldens. The probe
is never emitted to or imported by the game. Future work should extract
self-contained, input/output-tested presentation and UI components first,
preserve the title's lazy-loading boundary, then add new QOL feature tests. Do
not attempt a mechanical full-bundle rewrite or change old save formats.

The suite is not exhaustive story playthrough or real iPhone acceptance.
Add public synthetic route/entry and mobile-browser fixtures in later batches;
never upload real personal backups to this repository.

### Mobile launcher regression

`entry/title-handoff.mjs` is the independently testable lazy runtime loader
and title/field ownership presenter. It does not load campaign assets itself.
Four deterministic tests cover retry, title ownership and resume clone cleanup.
The separate CI mobile-title job runs `title-browser.cjs` on an isolated
390×844 touch-enabled Chrome context: normal cold title → main menu (no
campaign bundle request), synthetic loading/field ownership on the actual DOM,
and a real new game opening. It does not access a real save or claim a physical
iPhone or a complete story/battle playthrough. Audio requests are excluded.
