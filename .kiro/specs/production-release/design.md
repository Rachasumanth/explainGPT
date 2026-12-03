# Production release design
- Deploy scripts in `tools/deploy/` (node, no secrets in argv; secrets through stdin to `aws secretsmanager put-secret-value --secret-string file:///dev/stdin`).
- CloudFront: one distribution with the S3 site origin and the API as a second origin under `/api/*` and `/tts/*`, so the browser stays same-origin and CORS is not needed in production.
- Voice Lambda: Python 3.12 zip built for `manylinux2014_x86_64` with piper-tts and onnxruntime, model fetched at build time into the asset (or a layer), 1536 MB memory, 20 s timeout; if the package cannot fit Lambda limits, document it and ship browser voice.
- Smoke test: `tools/deploy/smoke.mjs`.
