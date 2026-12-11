# Release transition plan — not an approval or production patch

Frozen candidate: e55fa9d5de73dc163860e221a07129a3d7ae2262.
Original full quality run 48745801214 now SUCCESS; documentation-only follow-up quality run 48746733557 also SUCCESS. Local evidence package retains the original four ZIPs byte-for-byte (23 design-lock entries checked; 249 page cases, 24 matched cases, 48 axe scans, zero recorded violations). Package SHA in REVIEW-CANDIDATE.json.

Use `python tools/arena_release_preflight.py` to report outstanding approval, canonical evidence and native build gates. It exits 1 when blocked; this is intended. The regression test verifies denial for the current unapproved candidate. It does not change the actual Cloudflare deployment or existing build pipeline.

After actual design approval and required reference/lock evidence:
1. Move the tested interactive renderer and editor changes from the isolated experiment into their existing src modules, not a copied dist folder. Preserve existing DOM ids, routes, original engine and export behavior.
2. Integrate the Arena stylesheet and scoped theme tokens in the native build. Ensure preview, public and app targets use the appropriate assets; generate offline manifest only after final asset writes.
3. Run existing quality workflow against native Arena output (not unchanged Aurora), all 57 routes, isolation, offline, persistence, export and cross-browser tests; verify actual native screenshots against frozen approved evidence.
4. Complete canonical UI evidence, independent review, performance, SEO and advertising/privacy gate. Recheck lock integrity. Publish only the full approved scope; do not deploy dist-arena-experiment.

No owner approval inferred. Current deployment remains unchanged.

## Owner decision update — 2026-12-11
The owner has now explicitly approved the exact e55fa9d5 candidate design and accepted the mobile score modal. The first owner review gate is closed. Canonical Design Lock, art direction approval/binding, research evidence, independent final review and native production integration remain unresolved. Do not deploy the postprocessed preview. The preflight regression now verifies the approved-but-blocked state.
