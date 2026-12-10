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
