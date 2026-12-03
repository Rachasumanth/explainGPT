// `AWS_PROFILE=<profile> npm run deploy`. One command from a clean checkout to a live site (PR-6).
// Flags: --dry-run prints every command and runs none. --approve passes --require-approval never to cdk, for
// non-interactive runs after you have read the IAM diff (`npm exec -w infra -- cdk diff`). --skip-tests skips the backend tests. --reuse-voice keeps voice/build/lambda.
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildVoice, selfTest, OUT as VOICE_OUT } from './build-voice.mjs';
import { REGION, STACK, awsEnv, repoRoot, run } from './lib.mjs';
import { upload } from './upload.mjs';
import { envFromOutputs, outputsFromFile, writeEnvProduction } from './write-env.mjs';

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const OUTPUTS = join(repoRoot, 'infra', 'cdk.out', 'deploy-outputs.json');

function step(title, plan, fn) {
  console.log(`\n== ${title}`);
  if (dryRun) return console.log(`[dry run] ${plan}`);
  return fn();
}

function npm(...a) {
  run('npm', a);
}

async function main() {
  const env = awsEnv();
  if (dryRun) console.log('dry run: nothing below is executed');
  console.log(`profile ${process.env.AWS_PROFILE ?? '(access key from environment)'}, region ${REGION}, stack ${STACK}`);

  step('backend: typecheck and tests', 'npm run typecheck -w backend; npm test -w backend', () => {
    npm('run', 'typecheck', '-w', 'backend');
    if (!args.has('--skip-tests')) npm('test', '-w', 'backend');
  });

  step('voice: build the Lambda package', 'node tools/deploy/build-voice.mjs (wheels for manylinux x86_64, model, size check, self test)', () => {
    if (args.has('--reuse-voice') && existsSync(join(VOICE_OUT, 'models'))) return console.log('reusing voice/build/lambda');
    buildVoice();
    selfTest();
  });

  step('infra: synth', 'npm run synth -w infra', () => npm('run', 'synth', '-w', 'infra'));

  step('infra: deploy', `cdk deploy ${STACK} --outputs-file infra/cdk.out/deploy-outputs.json`, () => {
    mkdirSync(join(repoRoot, 'infra', 'cdk.out'), { recursive: true });
    // No --require-approval flag: CDK asks before it widens IAM or security group rules, and this runs in your terminal.
    const approval = args.has('--approve') ? ['--require-approval', 'never'] : [];
    run('npm', ['exec', '-w', 'infra', '--', 'cdk', 'deploy', STACK, '--no-notices', ...approval, '--outputs-file', OUTPUTS], { env });
  });

  let outputs = { SiteBucket: '<SiteBucket>', DistributionId: '<DistributionId>', SiteUrl: '<SiteUrl>' };
  step('web: write .env.production from the stack outputs', 'node tools/deploy/write-env.mjs', () => {
    outputs = outputsFromFile(OUTPUTS);
    envFromOutputs(outputs);
    console.log('wrote', writeEnvProduction(OUTPUTS));
  });

  step('web: production build', 'npm run build -w web', () => npm('run', 'build', '-w', 'web'));

  console.log('\n== upload to the bucket and invalidate CloudFront');
  upload({ bucket: outputs.SiteBucket, distributionId: outputs.DistributionId, dryRun });

  console.log(`\nDone. Site: ${outputs.SiteUrl}\nNext: npm run deploy:secrets (first deploy only), then npm run smoke -- ${outputs.SiteUrl}`);
}

main().catch((e) => {
  console.error(`\ndeploy failed: ${e.message}`);
  process.exit(1);
});
