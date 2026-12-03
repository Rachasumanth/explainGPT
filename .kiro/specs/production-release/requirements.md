# Production release

- **PR-1** WHEN the stack is deployed THE SYSTEM SHALL serve the web app from CloudFront over HTTPS, with the API, auth, tables, secret and media cache from `infra/`, in us-east-1.
- **PR-2** WHEN Lambdas are created THE SYSTEM SHALL use the Node.js 22 runtime (Node 20 is deprecated by AWS).
- **PR-3** WHEN the web app is built for production THE SYSTEM SHALL read the API URL, region, identity pool id and user pool client id from the stack outputs (a script writes `web/.env.production`), and SHALL work for guests without sign-in.
- **PR-4** WHEN a production lesson speaks THE SYSTEM SHALL use a cloud voice (Piper in a Lambda behind the same `/tts` path through CloudFront, or the browser voice if that is not deployable), and SHALL fall back as it does locally.
- **PR-5** WHEN CloudFront serves the app THE SYSTEM SHALL send a Content-Security-Policy that allows only self, the API origin, images.unsplash.com and upload.wikimedia.org, plus HSTS, X-Content-Type-Options, Referrer-Policy and frame-ancestors 'none', and SHALL cache hashed assets for a year and `index.html` for no more than 60 s.
- **PR-6** WHEN the deploy runs THE SYSTEM SHALL be one command (`npm run deploy`) that builds the backend, synthesizes, deploys, writes the web env, builds the web app, uploads it and invalidates CloudFront, and a second command (`npm run deploy:secrets`) that writes provider and Unsplash keys from `.env.local` into the secret without printing them.
- **PR-7** WHEN anything fails in production THE SYSTEM SHALL log a structured error with a request id, never the user's text or keys, and the web app SHALL show a friendly message instead of a blank or frozen stage.
- **PR-8** WHEN the deployed site is checked THE SYSTEM SHALL pass a smoke test script (`npm run smoke -- <url>`): health, outline, beat, media, a headless page load with no console errors.
- **PR-9** WHEN the app is released THE SYSTEM SHALL have no unhandled promise rejections, swallowed errors without a reason comment, leaked GPU resources on lesson change, or timers left running after stop, verified by tests where possible.
