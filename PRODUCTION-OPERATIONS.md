# Production remediation — 2026-12-12

Evidence: main e54e45e, [HTTP 365/368](https://github.com/garrison2025/Tournament-Bracket-Maker/actions/runs/48946876112), [live browser failure](https://github.com/garrison2025/Tournament-Bracket-Maker/actions/runs/48946876103), [domain diagnostics](https://github.com/garrison2025/Tournament-Bracket-Maker/actions/runs/48940025017). Approved architecture: one Pages project, apex bracketmakertools.com, browser-local data, no third-party scripts. No paid service, runtime worker, extra project or new origin.

## Dashboard actions (not executable by repository build)
1. Disable automatic Web Analytics/Insights injection for this Pages project and zone; verify no requests to static.cloudflareinsights.com and no beacon in HTML. Keep self-only CSP and strict browser assertions. Do not relax them to pass tests.
2. Check zone Cache Rules/Page Rules and Browser Cache TTL; respect origin headers, bypass edge cache for /sw.js and purge affected URLs (/sw.js, /assets/style.css, /assets/brackets/home.svg). Do not use a broad cache-everything override. Verify actual /sw.js no-cache/no-store and no positive max-age. Confirm the apex example SVG and CSS do not receive noindex, while pages.dev and direct PDF templates remain noindex.
3. Add proxied www DNS and a 301 to apex, preserving path/query. Test https://www.bracketmakertools.com/round-robin/?teams=8. Keep old pages.dev reachable and noindex until users have exported local JSON and imported it on the apex; only then add a hostname-specific permanent redirect. Do not delete browser storage or blindly redirect old saved workspaces.
4. Check contact@bracketmakertools.com delivery; submit the 57-URL sitemap in Search Console after production checks. Indexing/ranking and real crawler access remain external evidence.

## Verification
- Run Tournament quality, Full production HTTP verification, and Arena live HTTPS browser acceptance on the current main SHA. HTTP audit must cover all built resources and strict headers, not just status 200. Live browser must retain zero unexpected cross-origin or non-read requests.
- Domain diagnostics records DNS, redirects, sitemap and synthetic crawler requests; synthetic UA is not real bot access.
- If dashboard changes are made without a source push, rerun the current workflows. Monthly regression remains enabled; historical design workflows are not required for routine production maintenance.

References: https://developers.cloudflare.com/pages/configuration/headers/ and https://developers.cloudflare.com/pages/configuration/serving-pages/.

## 26e4a366 live follow-up
The live browser job HTTP preflight reported 368/368, while the separate HTTP job reported 366/368, with `noindex, follow` still on the example SVG and CSS on its sampled edge. Both returned matching bytes; the Service Worker cache check passed in both runs. Cloudflare Insights requests still failed the strict production browser network test. Core tests and the schedule-retention browser regression passed. Treat cache/robots as edge-dependent until repeated checks agree; do not relax checks. Dashboard changes remain outstanding. Evidence: [HTTP](https://github.com/garrison2025/Tournament-Bracket-Maker/actions/runs/48949145962), [live browser](https://github.com/garrison2025/Tournament-Bracket-Maker/actions/runs/48949145924), [quality](https://github.com/garrison2025/Tournament-Bracket-Maker/actions/runs/48949145939).

## Origin no-transform defense
Cloudflare documents that `Cache-Control: public, no-transform` prevents automatic Web Analytics beacon injection by its proxy (https://developers.cloudflare.com/web-analytics/faq/). Generated Pages headers now use `public, max-age=0, must-revalidate, no-transform` for stable-name resources, with existing worker no-store and contact no-cache overrides. This retains conditional revalidation and asks the proxy not to rewrite content. The production HTTP audit now checks no-transform and absence of the beacon in HTML; strict browser network checks are unchanged. Domain diagnostics also capture the two problematic asset responses and edge IDs. This is defense in depth, not proof of a Pages dashboard change or a successful deployed fix. If injection persists, disable the automatic analytics setting on Pages and the zone; reverify rather than loosening CSP or acceptance checks.

## 21b97879 live follow-up
Full HTTP run 48949944526 reached 367/368: only /assets/brackets/home.svg retained `noindex, follow`. All HTML no-transform/no-beacon checks passed in that job; actual browser network acceptance remains separate. Latest no-transform code is deployed by Pages; dashboard DNS/redirect/analytics settings remain unmodified. Do not interpret an HTML response from a non-browser probe as proof that browser beacon requests have stopped.

## 0d149c79 follow-up
All 75 unit tests, full local browser quality (including live-session smoke), and printing passed. Two HTTP jobs reported 368/369 and 367/369; only the same intermittent CSS/SVG robots headers failed. The live browser passed Chromium and Firefox at both widths, then WebKit test instrumentation failed because `waitForFunction` attempted string evaluation under strict CSP. Use the existing DOM-state polling helper instead; do not enable unsafe-eval. Alias noindex headers are now scoped to HTML routes rather than all assets, preserving the apex exclusion and PDF rules. This addresses a likely cross-host header contamination path, not proven cache-root cause; dashboard purge and repeated verification may still be necessary.

Header rule implementation uses route-family patterns plus exact root/trust paths to fit Cloudflare Pages' documented maximum of 100 rules. Build asserts the rule and line length budgets. See https://developers.cloudflare.com/pages/configuration/headers/.
