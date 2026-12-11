# PR4 frontend image

Build with `docker build -t defish-web:pr4 .`. Node and npm ci are used only in the build stage; nginx serves the generated 23 pages in the runtime image. The API base remains /api. No UI or model results were changed in PR4.

Use the release Compose and instructions from Defish-backend/docs/pr4/README.md. The web service publishes only 127.0.0.1:8080 for the existing Caddy host service. Public deployment is performed by the owner.
