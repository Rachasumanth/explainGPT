import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { App } from 'aws-cdk-lib';
import { ExplainGptStack } from '../lib/stack';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const app = new App();
// PR-1: us-east-1. The account stays unset, so the template is account agnostic and synth needs no AWS credentials.
new ExplainGptStack(app, 'ExplainGptStack', {
  env: { region: 'us-east-1' },
  repoRoot,
  description: 'explainGPT: API, auth, storage and static hosting',
});
