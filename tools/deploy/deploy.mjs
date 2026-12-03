// `AWS_PROFILE=<profile> npm run deploy`. One command from a clean checkout to a live site (PR-6).
// Flags: --dry-run prints every command and runs none. --approve passes --require-approval never to cdk, for
// non-interactive runs after you have read the IAM diff (`npm exec -w infra -- cdk diff`). --skip-tests skips the backend tests. --reuse-voice keeps voice/build/lambda.
// Hosting: CloudFront by default. `--hosting amplify --amplify-app <app id> [--branch main] [--site-origin <origin>]`
// publishes to an existing Amplify Hosting app instead, for accounts CloudFront has not verified yet (docs/deploy.md).
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { configureApp, distExtensions, dryIo, preflight, publish, realIo } from './amplify.mjs';
import { buildVoice, selfTest, OUT as VOICE_OUT } from './build-voice.mjs';
import { REGION, STACK, awsEnv, repoRoot, run } from './lib.mjs';
import { cdkContextArgs, parseOptions } from './options.mjs';
import { upload } from './upload.mjs';
import { envFromOutputs, outputsFromFile, writeEnvProduction } from './write-env.mjs';

const OUTPUTS = join(repoRoot, 'infra', 'cdk.out', 'deploy-outputs.json');
const DIST = join(repoRoot, 'web', 'dist');
const ZIP = join(repoRoot, 'infra', 'cdk.out', 'explaingpt-web.zip');

function npm(...a) {
  run('npm', a);
}

async function main() {
  const opts = parseOptions(process.argv.slice(2));
  const { dryRun } = opts;
  const amplify = opts.hosting === 'amplify';
  const env = awsEnv();
  const ctx = cdkContextArgs(opts);

  function step(title, plan, fn) {
    console.log(`\n== ${title}`);
    if (dryRun) return console.log(`[dry run] ${plan}`);
    return fn();
  }

  if (dryRun) console.log('dry run: nothing below is executed');
  console.log(`profile ${process.env.AWS_PROFILE ?? '(access key from environment)'}, region ${REGION}, stack ${STACK}, hosting ${opts.hosting}`);
  if (amplify) console.log(`amplify app ${opts.appId}, branch ${opts.branch}, site ${opts.siteOrigin}`);

  const io = dryRun ? dryIo() : realIo({ env });

  if (amplify) {
    // First, because it is cheap and a wrong app id, region or profile would otherwise show up after the CDK deploy.
    console.log('\n== amplify: check the app');
    preflight({ appId: opts.appId, io });
  }

  step('backend: typecheck and tests', 'npm run typecheck -w backend; npm test -w backend', () => {
    npm('run', 'typecheck', '-w', 'backend');
    if (!opts.skipTests) npm('test', '-w', 'backend');
  });

  step('voice: build the Lambda package', 'node tools/deploy/build-voice.mjs (wheels for manylinux x86_64, model, size check, self test)', () => {
    if (opts.reuseVoice && existsSync(join(VOICE_OUT, 'models'))) return console.log('reusing voice/build/lambda');
    buildVoice();
    selfTest();
  });

  const synthArgs = ['run', 'synth', '-w', 'infra', ...(ctx.length ? ['--', ...ctx] : [])];
  step('infra: synth', `npm ${synthArgs.join(' ')}`, () => npm(...synthArgs));

  // No --require-approval flag unless --approve: CDK asks before it widens IAM or security group rules, and this runs in your terminal.
  const deployArgs = ['exec', '-w', 'infra', '--', 'cdk', 'deploy', STACK, '--no-notices', ...ctx, ...(opts.approve ? ['--require-approval', 'never'] : []), '--outputs-file', OUTPUTS];
  step('infra: deploy', `npm ${deployArgs.join(' ')}`, () => {
    mkdirSync(join(repoRoot, 'infra', 'cdk.out'), { recursive: true });
    run('npm', deployArgs, { env });
  });

  let outputs = amplify
    ? { SiteUrl: opts.siteOrigin, ApiUrl: `https://<api id>.execute-api.${REGION}.amazonaws.com`, HostingMode: 'amplify' }
    : { SiteBucket: '<SiteBucket>', DistributionId: '<DistributionId>', SiteUrl: '<SiteUrl>' };
  step('web: write .env.production from the stack outputs', 'node tools/deploy/write-env.mjs', () => {
    outputs = outputsFromFile(OUTPUTS);
    if (amplify) {
      // A leftover outputs file from a CloudFront deploy, or a site origin that differs from the one CDK allowed, would
      // build a site that cannot reach its API. Stop before building.
      if (outputs.HostingMode !== 'amplify') throw new Error(`${OUTPUTS} is from a ${outputs.HostingMode ?? 'cloudfront'} deploy, not an amplify one`);
      if (outputs.SiteUrl !== opts.siteOrigin) throw new Error(`the stack allows ${outputs.SiteUrl} but this deploy publishes to ${opts.siteOrigin}`);
    }
    envFromOutputs(outputs);
    console.log('wrote', writeEnvProduction(OUTPUTS));
  });

  step('web: production build', 'npm run build -w web', () => npm('run', 'build', '-w', 'web'));

  if (amplify) {
    console.log('\n== amplify: custom headers (CSP, HSTS, cache rules) and the SPA rewrite');
    // The API host is only known once the stack exists, so a dry run shows a placeholder in the policy.
    const apiOrigin = dryRun ? outputs.ApiUrl : new URL(outputs.ApiUrl).origin;
    configureApp({ appId: opts.appId, region: REGION, apiOrigin, extensions: distExtensions(DIST), io });
    console.log('\n== amplify: publish web/dist');
    await publish({ appId: opts.appId, branch: opts.branch, dist: DIST, zipPath: ZIP, io, dry: dryRun });
    console.log(`\nDone. Site: ${outputs.SiteUrl}\nNext: npm run deploy:secrets (first deploy only), then npm run smoke -- ${outputs.SiteUrl}`);
    return;
  }

  console.log('\n== upload to the bucket and invalidate CloudFront');
  upload({ bucket: outputs.SiteBucket, distributionId: outputs.DistributionId, dryRun });

  console.log(`\nDone. Site: ${outputs.SiteUrl}\nNext: npm run deploy:secrets (first deploy only), then npm run smoke -- ${outputs.SiteUrl}`);
}

main().catch((e) => {
  console.error(`\ndeploy failed: ${e.message}`);
  process.exit(1);
});
