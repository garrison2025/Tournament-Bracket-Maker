# Tournament Bracket Maker (BracketLab preview)

Zero runtime dependencies. Node 22: `npm test`, `npm run build`, `npm run preview` (Python 3). Cloudflare Pages build command `npm run build`, output `dist`. All 57 planned tool routes are deliberately noindex previews. See RELEASE.md for outstanding V1.4 requirements. No paid services or third-party tracking. Raw private research is not committed.

## Production deployment (generic configuration)
The default `npm run build` still produces the combined noindex preview in `dist`. Do not change its indexing setting. The selected production architecture uses two Cloudflare Pages projects/origins; set `BRACKET_PUBLIC_ORIGIN` and `BRACKET_APP_ORIGIN` to the actual distinct custom HTTPS origins in each project's build environment. No sample origin is a purchased domain.

| Purpose | BRACKET_TARGET | BRACKET_INDEX_PUBLIC | Output |
|---|---|---|---|
| Public rehearsal | public | 0 | dist-public |
| Private workspace | app | 0 | dist-app |
| Final public index release | public | 1 | dist-public |

Use the same build command `npm run build`. Optional `BRACKET_CONTACT_EMAIL` is the approved public support address. The production indexing switch is valid only for the public build and custom HTTPS origins; it generates a sitemap of exactly 57 tool routes, matching public canonicals and robots directives. Private app and preview remain noindex, and no application code is included on the public site. Before switching to 1, verify both real HTTPS origins, the public-to-app links, data isolation and actual deployment; use `scripts/pre-index-http.mjs` for the noindex rehearsal. Configure www/preview redirects in Cloudflare after the domain is selected; preserve app separation and export a JSON backup before moving to the new origin. After publishing, inspect real sitemap, headers and canonical URLs, then submit the sitemap to Search Console. No domain purchase, DNS change, advertising, or search engine submission is performed by the build itself.

The HTTPS verification script supports both release states. Run `node scripts/pre-index-http.mjs` with the actual origin variables and the same `BRACKET_INDEX_PUBLIC` value as the deployed public build (0 rehearsal, 1 indexed release). Build matching `dist-public` and `dist-app` beforehand; always build the app with indexing set to 0. The verifier checks response headers, canonical URLs, robots.txt, the exact sitemap when enabled, bytes, missing resources and app separation. Optional contact pages are checked only when present in the corresponding build. Output reports are pre-index-http.json or post-index-http.json in release-evidence. This is a deployment diagnostic, not an additional launch approval gate. Run before adding third-party scripts or changing CSP; an ad-enabled build would need matching verification and a separate privacy review.

Latest completed baseline (43c94eb, 2026-12-12): quality run 48930800220 (64 tests, 57 routes, 359 related links, 33 task answers, indexed public build and isolated noindex app passed); preview HTTP run 48930800164 (252/252); print run 48930800171 (6 PDF cases, five deployed file hashes matched). At that baseline the production domain and indexing were not configured.

## Confirmed domain and support address — 2026-12-12
Owner confirmed purchase of `bracketmakertools.com`, Cloudflare binding and `contact@bracketmakertools.com`. Public brand: Bracket Maker Tools; app origin: `https://app.bracketmakertools.com` (planned, binding not verified). The previous generic instructions remain useful for rehearsal, but use these exact Cloudflare Pages commands for this site:

| Pages project | Build command | Output directory | Custom domain |
|---|---|---|---|
| Existing preview | npm run build | dist | tournament-bracket-maker-64w.pages.dev |
| Public site | npm run build:public | dist-public | bracketmakertools.com |
| Workspace | npm run build:app | dist-app | app.bracketmakertools.com |

Use GitHub main and Node 22 for both production projects. Default public build is noindex. Once both custom domains are active and the workspace opens from the public page, set BRACKET_INDEX_PUBLIC=1 in the public project's production build environment and redeploy. The app command always sets it to 0. Keep any Pages preview environment noindex. The commands supply the approved contact and exact origins; no extra origin variables are needed. Use Cloudflare redirect rules to redirect www to the apex, preserving path and query, once www resolves. Existing preview host can remain noindex until migration of saved local projects is confirmed; export/import JSON across origins. No DNS, Cloudflare project settings, mail delivery, search engine submission or ads were changed by this commit.
