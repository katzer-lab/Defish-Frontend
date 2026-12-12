# Defish frontend — PR3 local revision
## PR4 release packaging

The main site remains https://defish.katzer.ru/ behind the existing host Caddy service; inference remains on its separate server. New Docker builds use pinned runtime dependencies and base-image digests. Deployment is performed by the owner; automated checks are local only. See [release and upgrade instructions](../Defish-backend/docs/pr4/README.md).


English React/Vite interface with Manrope and the original Defish branding. PR3 reads public examples from PostgreSQL through the API and adds registration, login/logout, private automatic analysis history and saved feedback.

## Run locally

Start the local backend from its source directory with `docker compose -f compose.local.yaml up -d --build`. It listens on `127.0.0.1:18011` and imports the public catalogue. Then:

```sh
npm ci
VITE_API_URL=/api npm run dev -- --host 127.0.0.1
```

`npm ci` is required before the first launch; `node_modules` is excluded from coursework archives. Vite proxies `/api` to `http://127.0.0.1:18011`. Use same-origin `/api` for cookies and private image crops. `LOCAL_API_TARGET` can point the proxy at a different **local** API.

```sh
npm test
npm run lint
VITE_API_URL=/api npm run build
npm run preview -- --host 127.0.0.1 --port 5180
```

The build prerenders 23 HTML shells; dynamic history URLs mount the correct component. Public catalogue data comes from the server at runtime. The earlier JSON snapshot is retained only for build route names and test fixtures, not as a runtime fallback.

Production builds use `/api` on the same origin. The public Caddy host must proxy `/api/*` to the backend with the `/api` prefix removed, before the SPA fallback. HTML must be revalidated (`Cache-Control: no-cache`); Vite gives CSS and JavaScript content hashes so a new release cannot reuse an old stylesheet URL.

## Pages

- `/`, `/examples/`, `/examples/{slug}/`: server-backed public examples; the existing filters/sorting remain.
- `/diagnose/`: original analyzer. Guests receive a temporary result; signed-in users automatically save successful analyses.
- `/contacts/`: validation, preview and server-side saving of a message. No email delivery.
- `/register/`, `/login/`: account forms.
- `/history/`, `/history/{id}/`: owner-only analysis history, original photo, boxes and diagnosis panel.

The backend checks access to results, private images, tasks and cancellation. Hiding a link is not the access check. Photographs and full results survive Redis loss and service restart; new photographs still require the local inference service and its existing model files.

## Where to edit

`src/index.css` defines fonts, colours and page/form layout. `src/App.css` styles the original analyzer. `src/Site.jsx` contains public pages and feedback; `src/AccountPages.jsx` contains account/history views. `src/useRemote.js` loads server resources. `src/api.js` retains native fetch, polling, timeout and cancellation. `src/App.jsx` retains HEIC conversion, original-coordinate boxes, crops, confidence, uncertainty, alternatives, advice, keyboard operation and resizing.

60 tests, ESLint and build pass. Real local browser checks cover two isolated accounts, a guest, saved feedback, persistence after restart/cache clearing and 360 px layouts, with no final React page errors or horizontal overflow. No production deployment was performed. Earlier stage documentation is retained under `docs/pr1` and `docs/pr2`.
