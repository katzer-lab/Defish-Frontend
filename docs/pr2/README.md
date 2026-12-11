# Defish — Practical work 2

This stage activates the catalogue and feedback forms from PR1 and uses native `fetch` for the existing analysis API. The English interface, Manrope, photographs, real recorded predictions, bounding boxes and diagnosis panel are retained.

## Run locally

Use Node.js 22.12+ (tested with Node.js 26.10). From this source directory:

```sh
npm ci
VITE_API_URL=http://127.0.0.1:18001 npm run dev -- --host 127.0.0.1
```

The catalogue, saved diagnoses and feedback preview work without a backend. New uploads need a running local Defish-backend and Defish-inference. Set `VITE_API_URL` to that local API address; this value is captured at startup/build time. Environment files and production credentials are not included.

```sh
npm test
npm run lint
VITE_API_URL=http://127.0.0.1:18001 npm run build
npm run preview -- --host 127.0.0.1 --port 5179
```

`npm ci` must precede the first launch: `node_modules` is intentionally excluded from the delivered source. The build prerenders 20 pages and hydrates their interactive React components.

## Forms and catalogue

- Search by example title and predicted class label, case insensitive.
- Result: All, Healthy or Unhealthy. A photograph is Healthy only if all detected fish are healthy; any disease prediction makes it Unhealthy.
- Selecting a disease switches Result to Unhealthy. Healthy clears and disables Disease. Disease options come from classes represented in these examples.
- Minimum confidence: 0–100%, including fractions. It uses the original unrounded confidence. Invalid input shows an inline error and retains the last valid threshold.
- Class and confidence must match the same fish. Sorting uses the greatest confidence among matching fish. Ties preserve curated order. All predictions remain visible in matching photographs.
- Sorting: curated order, confidence descending/ascending, title A–Z. Empty results and Reset filters are supported.
- Feedback: trimmed name 2–80 characters, basic email format, trimmed message 10–2000 characters. Errors appear on blur/submit and are linked to fields. Submission focuses the first error or renders a text-only preview. Editing invalidates the preview; Clear form clears everything.
- Feedback is not emailed or saved. The catalogue form and feedback form use no database or browser storage and send no requests.

## Existing analysis API

`src/api.js` uses `fetch` and `AbortController`:

- `POST /analyze`, multipart field `image`;
- cached result or task ID followed by `GET /analyze-result/{task_id}`;
- `POST /cancel/{task_id}` when a known task is canceled.

The original backend contract is retained. The existing analyzer still supports HEIC conversion, per-fish boxes, image crops, confidence, uncertainty, top-three predictions, recommendations, keyboard operation and panel resizing. Timeouts: 120 seconds for upload, 30 seconds per poll, 420 polls and five consecutive failures. New PR2 forms have no persistence; the pre-existing analyzer continues using the backend's original storage behavior.

## Evidence

`docs/pr2/checks` contains the 55-test result, browser protocol, genuine cached JSON response with the base64 image omitted, server-side cancellation confirmation and local service logs. No browser network response was mocked in the real API checks. Unit tests use a mocked transport to exercise errors and timeouts.

The real local inference of `example-01.jpg` produced one Mycobacteriosis prediction at 93.6878%. The browser showed its red box and crop. DevTools Network shows a real `fetch` POST to `127.0.0.1:18001`. Offline was selected in DevTools; the page showed a readable error, returned to the enabled Analyze button and succeeded after restoring networking. A local worker was briefly paused to check cancellation before completion, then resumed; the server returned `status: canceled`.

Desktop and 360 px checks cover both forms, errors, empty/reset states, filters, preview and diagnosis. No horizontal overflow was found. All checks were local; there was no deployment.

PR1 remains archived separately. Its specification, diagrams and photograph credits are in `docs/pr1` and `docs/pr1-rework`; these describe the earlier stage. The cumulative report follows the supplied template through sections 1 and 2 only.
