# Release gates — not production-ready

57 V1.4 candidate routes are generated as noindex previews. No proprietary Semrush data, tracking, ad code, accounts, or paid APIs. Do not enable indexing/ads or attach a custom domain until the owner-approved production and separate application origin are configured and verified.

Implemented: core seeded elimination graphs, round robin, basic Swiss pairing, six-team group plus placement guarantee and other-count round-robin guarantee, basic group-to-playoffs, score corrections, undo/redo, known-participant schedule, SVG/PNG/CSV/JSON, manual transactional local save, preview HTML and CSS.

Outstanding: group-stage advanced tie-breaks, cross-group pairing constraints, Swiss bye rule validation, full rules/BO3/BO5/withdrawals, schedule constraints and lock/worker, autosave/project library, full exports/printing, static PNG images, exact V1.4 page-level FAQ/link contracts and full original keyword reconciliation, cross-browser and visual tests, UI prototype comparison, approved contact details, origin isolation and production SEO/ads. No commercial GO claim. No sitemap until release gates pass.

## Incremental verification
Added configurable BO1/BO3/BO5 series, league points, explicit group tie order, common two-group cross-seeding, scoreless winner recording, blank SVG and read-only presentation layout. Added Chromium/Firefox/WebKit desktop and mobile smoke job (test results must be read from Actions). Still outstanding: full withdrawal/cancellation semantics, arbitrary group cross-seeding constraints, schedule locks and worker, full print/export acceptance, autosave/project library and final SEO/origin gates. Browser smoke is not exhaustive release certification.

## Scheduling and local project update
Added finite scheduling windows, court blackout intervals, referee assignment, explicit match locks with participant validation, and partial replanning of unlocked matches. Added named local projects and opt-in autosave with revision checks and JSON backup of scheduling constraints. Browser installation failed on the preceding ubuntu-latest workflow; changed to ubuntu-22.04 and split dependency/browser installation for diagnosis. Browser results remain pending until CI confirms. No automatic production indexing. Known gaps: scheduling is heuristic (not an optimal solver), unresolved bracket matches are not scheduled, and no worker yet. Project deletion, advanced withdrawals, print tiling, full SEO reconciliation and visual acceptance remain open.

Schedule execution now uses a same-origin Web Worker, with cancellation and a 15-second search budget. Added lock/replan and opt-in reload restoration browser smoke assertions. No promise of optimal schedule or production-ready UI.

## Print and match exceptions
Added A4/Letter/A3 portrait and landscape print planning, fit-to-page and tiled SVG output, blank templates and complete match-list pagination. Paper planning is automated; actual browser PDF and physical printer acceptance are not yet proven. Added standalone round-robin/league cancellation, result clearing and match restoration, with standings/schedule exclusion and backup replay. Knockout/group/Swiss withdrawals and cancellations remain explicitly unsupported; scoreless winner remains available for individual walkovers. Added unit and browser checks. The previous worker commit's node/build/static job passed; browser setup passed but smoke was still executing when inspected.

## SEO content and first-screen polish
Compared the V1.4 private manifest's 57 candidate paths against route arrays; same paths and counts. Implemented 57 public primary intent labels (no private metrics), route-specific FAQ, contextual links by same count and adjacent count, HTML examples and original named/blank SVG assets at the planned asset paths. FAQ and link ordering are programmatic and not a claim of byte-for-byte V1.4 manifest equality; full 689-keyword reconciliation and static PNG remain open. Added compact workbench and format-specific controls, not a completed three-prototype visual acceptance. Previous print/cancel commit 49509ed passed both CI jobs (48469843008). Preview remains noindex.

## Major UI redesign candidate
Replaced shared layout CSS, added compact metrics and progress, task-specific tabs, advanced rule disclosure, new bracket artwork with winner states and keyboard/click scoring navigation, fit and zoom, grouped export/project actions. The route and keyword config remain untouched. CI-only three-layout comparison and final-route screenshot artifact added. Reference screenshots, actual visual reviewer approval, approved baseline, full accessibility/performance evidence remain NOT RUN. Noindex remains unchanged.

## Arena UI revision
Owner rejected the previous architecture. Replaced permanent setup sidebar with a modal, made canvas full-width, replaced card stats with compact status, added contextual score dialog, dark/light canvas, centered round geometry and upper/lower lanes. Previous CI completed successfully including screenshots; this revision requires new browser and visual validation. Candidate screenshots are generated by CI but not independently reviewed in chat. Noindex retained.

## Competitor-informed editor update
Added inline quick generation and top output actions, light default canvas with optional dark mode, participant preservation when resizing, and explicit future match source labels. Added quick-generation and theme smoke assertions. Actual competitor and target mobile interaction captures and independent visual review remain outstanding. Noindex retained.

## Field Notes redesign
Editorial task ticket and actual match-board navigation; fixed quick-count input being overwritten on render, implicated by the preceding WebKit desktop assertion. New browser test checks preset and typed count. Previous browser job failed at WebKit desktop after five other cases passed; exact root cause not proven. Current visual quality and latest deployment still unverified. Noindex unchanged.

## Approved design integration
Applied Broadcast/Scorebook/Matchflow hybrid using the real engine. Mirroring is scoped to single elimination, not an artificial graph for double elimination. Mobile sheet exposes each stage/round and the full bracket switch. Desktop contextual inspector preserves canvas, mobile score dialog stays modal. Updated smoke tests and layout regression coverage. Prior commit a872d2d passed complete CI (48473697200); latest results not yet known.

## UI proportion correction
Previous complete CI passed; actual production-code screenshots were retrieved and reviewed, showing excessive vertical chrome. Corrected hierarchy, responsive density and visual consistency; added measured first-screen geometry assertions. Current revision not yet visually approved. Noindex unchanged.

The previous compact layout CI failed because the open view menu intercepted a match-score button. Fixed dismissal when changing view, selecting a match, toggling the theme, clicking outside, and pressing Escape. Updated browser tests to verify dismissal rather than force clicks. Visual capture runs even when a smoke test fails. New run pending; no claim of verified aesthetics.

## BracketMaker.app reference rebuild
Owner explicitly requested reference UI instead of Broadcast. Removed legacy stylesheet and default mirrored layout; introduced light editor, six homepage format choices, indigo tournament action header, compact score cells and stage headings, modal scoring and unified mobile palette. Existing local-only data and exports preserved. Actual live deployment and visual QA still pending.

## Exact source correction
Retrieved live competitor screenshots (reference artifact 16369311394). Implemented source-grounded homepage and creation flow, with actual four-step wizard connected to the existing engine, distinct editor state, local resume and unchanged SEO routes. The latest visual and functional tests remain pending.

## Differentiated UI
Added interactive format explorer and live plan preview, participant handoff and wizard preview. Changed reference-derived palette and layout into original light/teal format comparison. Fixed inherited score dialog JS syntax. No changes to route ownership or indexing. Actual visual acceptance pending.

## Explorer visual refinement
Previous 21-route/viewport captures passed; Firefox handoff smoke failed after Chromium desktop and mobile passed. Improved format selector density, preview readability, fixture tables, metric hierarchy and creator typography. Added node syntax check and mobile action-position geometry gate. Latest CI not yet verified.

## Complete-view polish
Prior CI 48479729930 passed. Fixed actual preview clipping and inconsistent interactive SVG color, removed overlapping selection check and redundant open reconfiguration toolbar; preserved all existing controls behind disclosure. Added viewport containment and interaction regression tests. Latest CI and screenshots pending.

## Purposeful motion polish
Prior complete CI passed. New motion behavior and reduced-motion support implemented with native browser primitives; new motion evidence tests cover format selection, wizard transitions and score changes. Current CI and visual motion review pending.

## Motion refinement
Previous full CI and four motion scenarios passed. Added persistent confirmed advancement, real-slot-only path pulse, undo/redo checks, and desktop first-screen preview containment. Latest full CI pending.

## Semantic color consolidation
Unified CSS, SVG, icons and motion colors via shared palette. Added contrast and progression-color tests. Visual and deployment verification pending.

## Copper & Clay promotion
Promoted reviewed candidate B to production theme; no functional or SEO changes. Comparative render job passed. New revision full CI and production deployment verification pending.

## Copper & Clay refinements
Previous browser job passed; obsolete fixed-color unit test failed. Corrected assertion against semantic palette and introduced preview-only compact geometry plus aligned creator workspace. New full CI and deployment review pending.

## Management UI refinement
Added live next-match action and mobile round progress; improved scoring controls without changing engine or theme. Latest CI and production verification pending.

## Complex-board navigation polish
Previous complete CI passed. Added direct diagram controls, compact automatic-bye rows, and responsive editor actions. Added geometry and browser regressions. Current commit not yet verified.

## Large-board refinement
Added in-place zoom, actual size and next-match focus with native scrolling. New large-board tests and screenshot evidence require full CI verification.

## Supporting workspace visual polish
Improved standings, schedule and print preview. Previous large-board run pending at change time; current CI and deployment not yet verified.

## Final UI audit
Prior full CI passed; added keyboard and semantic improvements and expanded audit across 114 route/viewport combinations plus representative accessibility scans. Do not claim launch clearance until latest reports are reviewed; SEO index remains disabled.

## Final audit remediation
114/114 route/viewport checks passed in run 48489737309. Reviewed 24 axe scans; fixed footer link affordance and scroll-region keyboard access, promoted automated accessibility results to a strict zero-violation test. Re-run pending. Noindex retained.

## Verified UI regression gate
0ef265e / run 48490461349: all jobs passed, 114 route checks and 24 representative zero-violation axe checks. Added separate PDF and deployed-file verification; no runtime changes. Production comparison, paper output review, physical printer and independent visual review remain pending; noindex unchanged.

## P0 local-project recovery regression repair
Run 48497297305 failed with `refreshProjects is not defined`: the local-project enumeration function was removed while five callers remained. A successful IndexedDB write could be reported as a failure and disable autosave; startup enumeration also blocked restoration. Restored deterministic named-project picker, separated storage success from list rendering, restore preference before asynchronous listing, disable overlapping project operations, preserve selection when switching is canceled, and move snapshot creation inside save error boundary. Keep revision-conflict protection and existing data schema, no database reset or migration. Expanded six cross-browser viewport scenarios to assert persisted autosave preference and canceled project switching. New CI and deployment required; not yet marked resolved. Existing schedule locks/settings restored; schedule results still require replanning. Remaining V1.4: bronze match, withdrawals, calendar scheduling, full keyword ownership and domain/origin isolation, long-name/physical print. Noindex retained.

## P1 optional third place (candidate branch)
Adds optional four-or-more-participant single-elimination bronze match from semifinal loser references. Keeps championship separate, permits scoring after the final, includes planned-game count and restore options, and tests 4–64 teams plus semifinal correction and desktop/mobile browser persistence. Changes remain isolated on a candidate branch until P0 and candidate CI are verified. Withdrawals and cross-date scheduling not yet implemented.

## P1 dated calendar scheduling
P0 main run 48498465331 and third-place branch 48498802500 fully passed; fast-forwarded main to verified bronze commit bc8809e. Added actual dated availability windows and explicit IANA time zone, local civil-time validation rejecting DST gaps/ambiguities, scheduler restricted to available intervals, actual local date/time table and CSV columns, calendar anchor protection for locked matches, persisted calendar inputs. Relative-minute behavior remains backward compatible. Added independent calendar/DST unit checks. Dated scheduling still limited to resolved matches and deterministic heuristic; per-participant availability, travel buffers, manual time/court editing and full withdrawal lifecycle remain open. New CI/production verification pending; noindex unchanged.

## Knockout participant withdrawal candidate
Standalone single/double elimination now supports whole-event withdrawal and restoration, separate explicit match forfeits, no fabricated scores, automatic advancement, affected-result confirmation and local backup replay. A single match forfeit counts as a recorded loss and can send a double-elimination player to the losers bracket; whole-event withdrawal cannot. Prior valid results are retained; restored participants can invalidate dependent results. The match list, mobile round sheet and export distinguish exceptions. Added targeted engine and Chromium desktop/mobile persistence tests. Group/Swiss/round-robin participant withdrawals, alternative group standings policies, explicit event history, full physical match accounting and production deployment remain outstanding. This is a candidate, not a production release or indexing authorization.

## Pool and Swiss withdrawal candidate
Pool formats now have an explicit pre-withdrawal standings policy (keep completed results or void all affected results while retaining original scores), canceled remaining matches, withdrawn-team ranking exclusion, restoration, and group qualifier exclusion. Locked groups require explicit reopening which discards playoffs after confirmation; direct playoff-only withdrawal remains outstanding. Swiss filters withdrawn participants from new rounds, cancels unplayed affected matches without points, seals prior rounds, permits re-pairing only before any score in the current round, and reconstructs saved pairings from per-round rosters. Pairing is a local general-purpose no-repeat variant, not FIDE-certified. Three-game-guarantee withdrawal remains unsupported. CI and browser verification required; no production or indexing claims.

Added Chromium desktop/mobile regression scenarios for pool policy selection, void result persistence/recovery, Swiss withdrawal, unplayed round re-pairing, saved roster restoration and subsequent round generation. A Swiss bye already assigned in a round is retained unless that unplayed round is explicitly re-paired. A canceled pairing is not reused as an opponent pairing by the default no-repeat rule. Group playoff-only withdrawal and three-game-guarantee withdrawal are not implemented yet. Browser results must be read from CI.

## Advanced schedule candidate
Added participant unavailable windows, directional court travel plus minimum rest, resolved prerequisite ordering, independent validator, manual editing of unlocked matches, and validated schedule slot restoration in JSON and IndexedDB. Unknown participants remain unscheduled. No global optimality or production readiness claim. Graphical calendar editor and full browser acceptance remain outstanding.

Added desktop/mobile Chromium acceptance for participant blackout and directional travel input, rejected invalid manual edit, valid manual edit, locked slot and exact schedule restoration after reload. Test results must be read from the latest workflow.

## Final-stage and guarantee withdrawal candidate
Independent final-stage withdrawal/restoration preserves locked group results and seeding. Earlier eligibility changes still require reopening. Three-game-guarantee pool withdrawals cancel remaining matches and may reduce placement pairs; planned minimum is not guaranteed after withdrawals. Participant counts distinguish recorded play, voided physical results, explicit forfeits and automatic walkovers. Scoreless decisions without explicit forfeits are treated as played. Requires full CI; no production claim.

## Print and long-name candidate
SVG labels use width-aware abbreviation and bounded SVG text lengths, with original names in accessible titles. Long names get full participant key pages in nonblank diagram prints; match tables wrap names and use shorter page batches. Tiled output selects gaps where possible and adds enough overlap to retain a whole match card on at least one page. Added 64-participant geometry tests and a real browser-generated Letter PDF long-roster scenario. Browser PDF output is not a direct PDF download. Physical printer validation remains outstanding.

Print audit reproduced 64-team Letter landscape overflow: 40 planned / 68 PDF pages; three smaller scenarios passed. This correction assigns explicit physical width and height to SVG drawings with an extra 10mm reserve for page headings, prevents intra-sheet splitting and records sheet dimensions. Verification remains required.

## Local event history candidate
Tournament commands record time, sequence, affected IDs, and up to 24 before/after entity state tuples; local backup retains up to 200 entries, 100 IDs per entry. Standings displays the latest 50 commands and exports full retained history as JSON. Undo/redo actions are logged but undo stacks remain session-only. Import starts a fresh undo boundary and uses validated imported history. Schedule actions have command/ID summaries, not before/after slot data. Not a tamper-proof audit trail; no network storage or external dependencies.

Private V1.4 contract ownership audit: 80 decisions, 57 exact route/primary matches, 23 merged, 689 unique keyword dispositions, zero invalid target references, zero missing source-line numbers. Aggregate evidence in SEO-CONTRACT-AUDIT.md. No claim of secondary-intent content parity or live indexing readiness. Added withdrawal history browser restore and undo/redo checks.

## SEO preview contract implementation candidate
57 exact public editorial metadata/H2/link contracts; format-specific instructions, normal match counts and constraints; original PNG generated at build using pinned resvg 2.6.2, static dimensions, preview self canonical, noindex unchanged. Build-time dependency only, no runtime network. Live HTTP, production domain/app-origin isolation, image visual inspection and independent content-intent review remain required.

Added browser HTTP checks for all 57 route presets and 171 image responses; corrected a generated template syntax issue caught by CI. No deployment claims.

## Split-origin candidate
Explicit public/app builds, noindex default, public static synthetic data and no editor script or entry fields, top-level app link, distinct origin validation and local two-origin browser isolation tests. Existing preview stays unchanged until domain and deployment approval. JSON export/import required to migrate local projects.

## Pre-index trust and HTTP gates
Added real preview Privacy/About/Terms, conditional contact page (requires approved public email), and read-only two-origin HTTPS artifact/header gate. No contact address or production domain assumed, no index release. Legal/operator-specific review and actual deployed HTTP/browser verification remain open.

Isolation smoke initially failed at the saved-roster assertion, before the cross-origin test. Added an explicit application load/initial sample readiness gate, per-step visibility assertions, exact generated roster and saved IndexedDB readback. Do not claim privacy pass until the updated test completes.

Chromium passed actual roster persistence and two-origin isolation. Firefox stopped at Playwright waitForFunction eval blocked by strict CSP. Replace eval-based polling with native locator readiness assertions; do not relax CSP or set bypassCSP. Await Firefox/WebKit results.
