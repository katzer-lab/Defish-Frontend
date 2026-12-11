# Defish — PR2 local revision

Defish analyzes aquarium photographs and shows per-fish boxes, condition predictions, confidence and recommendations. PR2 activates catalogue filters and feedback validation/preview and moves the existing API client to native `fetch`. English UI, Manrope, original branding and real prepared examples are retained.

## Run locally

Use Node.js 22.12+ (tests checked with Node.js 26.10).

```sh
npm ci
VITE_API_URL=http://127.0.0.1:18001 npm run dev -- --host 127.0.0.1
```

Install dependencies with `npm ci` before the first launch. The delivered source excludes `node_modules` and environment files. Prepared examples and both PR2 forms work without a backend; new uploads need a running local Defish API. Set `VITE_API_URL` before starting/building.

```sh
npm test
npm run lint
VITE_API_URL=http://127.0.0.1:18001 npm run build
npm run preview -- --host 127.0.0.1 --port 5179
```

The build prerenders 20 HTML pages with shared `dist/assets/style.css`. React hydrates the same markup, preserving interactive boxes and analysis. Routes: `/`, `/examples/`, `/examples/example-01/` through `example-15/`, `/diagnose/`, `/contacts/`, `/404.html`.

## Where to edit

- `src/Site.jsx`: pages, catalogue controls, feedback form and preview.
- `src/interactions.js`: selection/sorting rules and field validation.
- `src/index.css`: `@font-face`, fonts/colours, layout, form states and breakpoints.
- `src/App.jsx` and `src/App.css`: original analyzer, image crop and diagnosis panel.
- `src/api.js`: native fetch requests, polling, timeout and cancellation.
- `src/examples.json`: real recorded predictions; no fabricated classes or confidences.

[PR2 behavior, API contract and check details](docs/pr2/README.md).
[PR1 specification](docs/pr1/TZ.md), [photograph credits](docs/pr1/CREDITS.md), [original inference and hashes](docs/pr1-rework/README.md).

55 tests, ESLint and build pass. Browser checks cover desktop/360 px, real local inference, cache, cancellation, offline/recovery and boxes/crops/keyboard. Protocols are in `docs/pr2/checks`; unit transport mocks are separate from the genuine browser/API checks. The two new forms do not save or send messages. No production deployment was performed. PR1 materials describe the earlier stage and are retained separately.
