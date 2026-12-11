# Candidate lock integrity checkpoint — 2026-12-11
Direction A selected by owner. Formal lock status NOT APPROVED. This checkpoint is not a final release or a claim of approval.
Candidate archive retained in conversation: arena-lock-candidate.zip
SHA-256: 86e0adc416b7adb4f60b5d3ca4735bf35f4d887a591a69a666bf6190d4d53f84
lock-candidate.json: f1c7c2e3b5346f5bc275c055bbc7a7611cc619f943f01e92e9a473ebbe9271e9
integrity-report.json: 3023ee14572bcd300eff9a6364432afa6cb1539b415723bd79bba56b5b1e5367
Local candidate integrity test: 23/23 exact SHA-256 and file checks, including PNG decoding and recorded dimensions. Existing original hashes unchanged. Previous screenshot images were full-page (dark 1440x976, 390x1273; light 1440x976, 390x1278). Added four actual Chromium 1440x900/390x900 first-viewport captures; no original assets overwritten. Original design and test source retained. This custom integrity check is not the canonical formal approval validator.
Binary files are not in GitHub. Direct git network failed DNS; current connector only accepts explicit text/base64. No claimed upload of screenshot bytes, no formal lock acceptance. The exact archive is available in the conversation for authorized import. Do not re-create or rehash approved screenshots to make CI green.

## Implementation handoff (not production implementation)
- Keep original src/engine.mjs, persistence and export algorithms; do not substitute prototype's fixed 8-team sample.
- Core pilot: /single-elimination/8-team/ on the design branch, using actual engine; compare 1440/390 screenshots with selected A.
- Build shared tokens and responsive components after formal lock. Preserve route map, initial H1/canonical/indexation, controls, offline and print modes. Map existing workspace and score form to actual selected match state. Preserve score correction/downstream invalidation, undo/redo, match search, round navigation, standings, schedule, lock and local archive workflows.
- Verify all 57 routes only after representative core fidelity succeeds. Existing 252 resource check and three-browser tests remain; new visual baselines require actual review.
- Outstanding: permitted live reference task captures, complete art-direction approval and formal locked assets in repo, independent final review. Production main untouched.
