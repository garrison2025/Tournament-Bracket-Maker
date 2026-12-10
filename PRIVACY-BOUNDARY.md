# Origin isolation deployment contract

Default npm run build preserves the existing noindex pages.dev preview; do not attach ads or analytics there because it contains the editor. Split builds are explicitly selected.

- Public project: environment BRACKET_TARGET=public; BRACKET_PUBLIC_ORIGIN=https://<approved-domain>; BRACKET_APP_ORIGIN=https://app.<approved-domain>; build command npm run build, output dist-public.
- App project: same origin variables, BRACKET_TARGET=app; output dist-app. No ads, analytics, shared cookies, iframes, cross-origin messages or third-party scripts. Both outputs remain noindex. No production domain is assumed.
- Public pages contain only fictional examples and ordinary links with fixed route presets. User enters real names only on the top-level app. Public output omits all application JS and roster fields.
- Existing preview IndexedDB data will NOT transfer automatically across origins. Export JSON from the old preview and import on the new app; verify saved data before discarding the old copy.
- To validate: npm install; node scripts/build-isolation.mjs; install Playwright browsers; node scripts/isolation-smoke.mjs. Test ports simulate distinct origins; production HTTPS, Cloudflare headers, actual DNS, third-party advertising behavior and direct-navigation friction are still deployment gates.
- Do not switch the current Pages project or enable indexing until approved domain, separate app project, actual HTTP checks and user-flow acceptance are available.
