# V1.4 route and keyword contract audit — 2026-12-10

Source: private V1.4 SEO implementation contract (read all route rows and keyword rows, not copied into repository). Compared to `src/routes.mjs` at efaffabf02c6414e58dfb7221dd4183a905a2131.

- Candidate decisions: 80 unique planned rows; 57 independent candidates, 23 merged presets.
- Actual tool routes: 57; missing 0, extra 0. Exact primary intent label mismatches: 0.
- Keyword rows: 689, all unique; 633 ASSIGNED, 40 HOLD_OR_EXCLUDE, 3 CONDITIONAL_FEATURE, 13 MERGED. Active/conditional/merged targets not present in planned route set: 0. Rows without a source-line number: 0.
- This checks route ownership and primary labels, NOT exact page-content coverage for all secondary intents, full metadata, live SERP relevance, deployment, or SEO performance.
- SEO-K01 planning ownership structurally verified; K02 route/primary portion verified; K03–K08 require further tests and deployment/production approval.
- Private keyword text, competitor metrics, source rows and full source contract are not published here. No sitemap or indexing enabled. Domain and origin isolation remain blocked pending domain selection/configuration.

## V1.5 follow-up (2026-12-12)
Updated export and workflow content without altering 57 frozen route identities, unique titles, descriptions or H1s. Added non-executable schema.org microdata to public/preview builds and breadcrumbs for non-home pages. Existing noindex and no sitemap behavior is intentional; actual canonical origin and indexing need domain configuration. New checks are appended to existing build/SEO/isolation scripts, not a new release gate. Keyword counts are historical contract audit results; this follow-up checks implemented content and route structure, not current rankings.
