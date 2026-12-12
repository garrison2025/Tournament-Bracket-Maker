# Tournament Bracket Maker (BracketLab preview)

Zero runtime dependencies. Node 22: `npm test`, `npm run build`, `npm run preview` (Python 3). Cloudflare Pages build command `npm run build`, output `dist`. All 57 planned tool routes are deliberately noindex previews. See RELEASE.md for outstanding V1.4 requirements. No paid services or third-party tracking. Raw private research is not committed.

## Production deployment (domain not yet configured)
The default `npm run build` still produces the combined noindex preview in `dist`. Do not change its indexing setting. The selected production architecture uses two Cloudflare Pages projects/origins; set `BRACKET_PUBLIC_ORIGIN` and `BRACKET_APP_ORIGIN` to the actual distinct custom HTTPS origins in each project's build environment. No sample origin is a purchased domain.

| Purpose | BRACKET_TARGET | BRACKET_INDEX_PUBLIC | Output |
|---|---|---|---|
| Public rehearsal | public | 0 | dist-public |
| Private workspace | app | 0 | dist-app |
| Final public index release | public | 1 | dist-public |

Use the same build command `npm run build`. Optional `BRACKET_CONTACT_EMAIL` is the approved public support address. The production indexing switch is valid only for the public build and custom HTTPS origins; it generates a sitemap of exactly 57 tool routes, matching public canonicals and robots directives. Private app and preview remain noindex, and no application code is included on the public site. Before switching to 1, verify both real HTTPS origins, the public-to-app links, data isolation and actual deployment; use `scripts/pre-index-http.mjs` for the noindex rehearsal. Configure www/preview redirects in Cloudflare after the domain is selected; preserve app separation and export a JSON backup before moving to the new origin. After publishing, inspect real sitemap, headers and canonical URLs, then submit the sitemap to Search Console. No domain purchase, DNS change, advertising, or search engine submission is performed by the build itself.

The HTTPS verification script supports both release states. Run `node scripts/pre-index-http.mjs` with the actual origin variables and the same `BRACKET_INDEX_PUBLIC` value as the deployed public build (0 rehearsal, 1 indexed release). Build matching `dist-public` and `dist-app` beforehand; always build the app with indexing set to 0. The verifier checks response headers, canonical URLs, robots.txt, the exact sitemap when enabled, bytes, missing resources and app separation. Optional contact pages are checked only when present in the corresponding build. Output reports are pre-index-http.json or post-index-http.json in release-evidence. This is a deployment diagnostic, not an additional launch approval gate. Run before adding third-party scripts or changing CSP; an ad-enabled build would need matching verification and a separate privacy review.

Latest completed baseline (43c94eb, 2026-12-12): quality run 48930800220 (64 tests, 57 routes, 359 related links, 33 task answers, indexed public build and isolated noindex app passed); preview HTTP run 48930800164 (252/252); print run 48930800171 (6 PDF cases, five deployed file hashes matched). Actual production domain and indexing are not configured.
