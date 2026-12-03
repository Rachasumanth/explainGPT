import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { App } from 'aws-cdk-lib';
import { parseHosting } from '../lib/hosting';
import { ExplainGptStack } from '../lib/stack';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const app = new App();
// `cdk -c hosting=amplify -c siteOrigin=https://main.<app id>.amplifyapp.com` swaps CloudFront for Amplify Hosting.
const hosting = parseHosting({ hosting: app.node.tryGetContext('hosting'), siteOrigin: app.node.tryGetContext('siteOrigin') });
// PR-1: us-east-1. The account stays unset, so the template is account agnostic and synth needs no AWS credentials.
new ExplainGptStack(app, 'ExplainGptStack', {
  env: { region: 'us-east-1' },
  repoRoot,
  hosting,
  description: 'explainGPT: API, auth, storage and static hosting',
});
