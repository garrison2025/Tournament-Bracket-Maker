# Standings visual review — 2026-12-11

Reviewed the actual CI screenshot archive from run 48680274524 (91b850e), including the twelve representative desktop/mobile landing/editor, double-elimination, standings, schedule and print screenshots. This was visual inspection of captured browser output, not a physical-device test or direct live browser session. Found that participant management pushed league standings out of the initial mobile viewport, and CSS highlighted the final tie-break column rather than the points column after the ranking feature was added.

Changes: show ranking tables before supplementary controls; put points immediately after participant; highlight actual points cell; keep participant management and detailed ranking explanations collapsible, preserve open state on redraw; keep history accessible after management. Withdrawal regression opens the participant panel explicitly. Extend final UI gate to assert visible table begins in first viewport on 390/1440 widths, correct points column and collapsed management. Verify updated screenshots and complete regressions before merge. No rebranding or new features.

Blockers: screenshot evidence belongs to prior validated candidate, not current branch. Updated visual capture pending; production domain and independent real-device testing remain unverified.
