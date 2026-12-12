# Bracket Maker Tools

Browser-local tournament tools. One Cloudflare Pages project, no runtime dependencies, no remote database, no third-party scripts. Node 22: `npm test`, `npm run build`, `npm run preview`.

## Production — single project (owner approved 2026-12-12)

| Setting | Value |
|---|---|
| Existing Pages project | tournament-bracket-maker-64w |
| Production branch | main |
| Build command | npm run build |
| Output directory | dist |
| Custom domain | bracketmakertools.com |
| Support | contact@bracketmakertools.com |

Cloudflare supplies CF_PAGES=1 and CF_PAGES_BRANCH=main; these select the combined, indexed production build. No second project, app domain, server, worker or additional build environment variable is needed. Outside Cloudflare, the default build remains a noindex preview. For local production verification set BRACKET_TARGET=combined (for PowerShell: `$env:BRACKET_TARGET="combined"; npm run build`; unset after). BRACKET_INDEX_PUBLIC=0 can temporarily suppress indexing if required.

Production includes all 57 interactive tool routes, correct canonicals, sitemap, Contact, and the existing browser-local/offline functionality. Privacy, terms, contact, shared snapshots and missing pages remain noindex. Host-specific Pages headers mark the old pages.dev host, its deployment aliases and www HTML documents noindex; shared static resources are not covered by alias noindex rules. Verify these on actual HTTPS responses; this is not a redirect rule. The previous split-origin build modes remain available only as regression-test fixtures and are not the deployment architecture. The old split-origin instructions and pre-index-http script are superseded for this deployment.

## Cloudflare DNS and redirects

Apex HTTPS returned 200 in diagnostics 48937724867, while www and app did not resolve; the apex was serving the old preview build. No app host is needed now. Keep existing Pages custom domain. Add www DNS and a 301 redirect to the apex, preserving path and query (Cloudflare account Bulk Redirects). Before enabling the old pages.dev host redirect, export important saved local tournaments as JSON, open the new domain and import them; browser storage is origin-specific. The old host has an explicit migration notice with a saved-project library shortcut and official-domain link. On the apex, open a sample or create a bracket, import each JSON backup and save. Do not delete the old origin's stored data. Configure the old hostname 301 after migration. See https://developers.cloudflare.com/pages/how-to/redirect-to-custom-domain/ and https://developers.cloudflare.com/pages/how-to/www-redirect/ . DNS, redirects and mail delivery are external account settings; the build cannot change them.

## Verification and monetization

Quality workflow exercises the combined production and noindex branch preview; existing engine and browser tests remain. The production HTTP workflow verifies every built file against the apex plus headers, canonical, and 404. Print verification targets apex. The read-only production-domain diagnostics workflow can be run when needed. A passing build does not prove production deployed. Check live sitemap before Search Console submission. No advertising or analytics has been added. Same-origin third-party scripts could read local tournament data; do not weaken the self-only CSP or inject third-party scripts into interactive pages without an isolation design and updated privacy disclosure.

Baseline 2026-12-12: b3a3c27 quality, HTTP and print workflows passed before the approved single-project change. Domain diagnostics 48937724867 confirmed apex HTTPS, Cloudflare NS/MX, old preview canonical and noindex, and missing www/app DNS. No Cloudflare management settings were changed by this repository.

## Production remediation (2026-12-12)
The exact live build audit at e54e45e returned 365/368: apex CSS and example SVG had unexpected robots headers, and /sw.js had a 14400-second browser TTL despite its source no-cache rule. Live browser acceptance also observed a Cloudflare Insights script request. This commit hardens generated origin rules and retains strict runtime verification; it does not change zone settings or establish a live pass. See [production operations](PRODUCTION-OPERATIONS.md) for remaining dashboard steps. Older split-origin and historical release documents are evidence only; README governs the approved single-project deployment. Until origin isolation is redesigned, do not add third-party scripts or ads to this shared data origin.
