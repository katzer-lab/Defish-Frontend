# Defish — PR1 local revision

Defish analyzes an aquarium photograph, outlines each detected fish and opens its condition prediction, confidence, uncertainty, top-three classes and recommendations. The existing API client, HEIC conversion, polling, cancellation and result panel are retained.

This revision adds a separate Home page, a catalogue of 15 real model outputs, a detailed page for every example, an Analyze page and Contact. English UI, Manrope, the original logo and blue/purple colours. Search, filters, sorting and the feedback form are disabled layouts for PR1. There is no new authentication or personal journal. User uploads are not copied into the public example catalogue.

## Run locally
Use Node.js compatible with Vite 7 (checked with the bundled Node 24.22.3).

```sh
npm ci
npm test
npm run lint
VITE_API_URL=/api npm run build
npm run preview -- --host 127.0.0.1
```

The build produces 20 HTML files: Home, catalogue, 15 examples, Analyze, Contact and 404. They share `dist/assets/style.css`. React hydrates the same markup, so the existing analyzer and clickable boxes remain active. `scripts/prerender.mjs` does not remove the application script.

The prepared examples work without a backend. Uploads require the existing Defish API: set `VITE_API_URL` to your **local** API address before starting Vite/building, or provide the existing `/api` route. The Analyze screen uses `/diagnose/`, leaving backend `/analyze` paths separate. No server configuration or production deployment is part of this revision.

## Where to edit
- `src/index.css`: `@font-face`, `:root` font/colour variables, shared pages, cards, layout and breakpoints.
- `src/App.css`: upload form, SVG photo view, result buttons and diagnosis panel.
- `src/Site.jsx`: page markup and navigation.
- `src/App.jsx`: original analyzer flow, also used to display saved examples.
- `src/api.js`: unchanged existing request/poll/cancel contract.
- `src/examples.json`: normalized copies of recorded model results; no invented confidences.

## Data and checks
The 15 catalogue photographs were selected from 33 public Commons photos passed through the existing local detector and classifier. The selected set has 21 detections and three represented prediction classes. A class prediction is not expert-confirmed disease ground truth. Low-confidence results keep `uncertain`.

- [One-page technical specification](docs/pr1/TZ.md)
- [Sources, authors and licences](docs/pr1/CREDITS.md)
- [Site map](docs/pr1/sitemap.svg) and [wireframe](docs/pr1/wireframe.svg)
- [Raw inference and model/source hashes](docs/pr1-rework/README.md)
- `docs/pr1/checks`: local validation and test evidence; browser evidence is added after capture.

45 tests pass: the 44 existing checks plus keyboard opening/closing of a saved diagnosis. API tests mock the transport; the example inference used real local weights. Browser checks cover five page types at desktop and 360 px, matching image/overlay rectangles and opening the diagnosis panel. This is not a new end-to-end test of the production backend.

Older architecture and design-decision documents under `docs/` describe the October single-page baseline and its synthetic mock screenshots. Their API/error-handling rationale remains relevant; the active page structure and real catalogue data are documented above. The rejected static observation-journal draft is preserved in the ignored archive and is not built or packaged.
