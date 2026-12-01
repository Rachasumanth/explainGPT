import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { App } from 'aws-cdk-lib';
import { ExplainGptStack } from '../lib/stack';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const app = new App();
// No env: the template is account and region agnostic, so synth needs no AWS credentials.
new ExplainGptStack(app, 'ExplainGptStack', {
  repoRoot,
  description: 'explainGPT: API, auth, storage and static hosting',
});
