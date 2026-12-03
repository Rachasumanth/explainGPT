// Command line of `npm run deploy`. Kept apart from deploy.mjs so the rules can be tested without running a deploy.

export const AMPLIFY_APP_ID = /^d[a-z0-9]{8,16}$/;
// Amplify branch names may hold slashes, but the branch URL replaces them, so the derived site origin would be wrong.
const BRANCH = /^[a-z0-9][a-z0-9-]{0,62}$/;

const FLAGS = new Set(['--dry-run', '--approve', '--skip-tests', '--reuse-voice']);
const VALUES = new Set(['--hosting', '--amplify-app', '--branch', '--site-origin']);

/** The origin Amplify gives a branch: https://<branch>.<app id>.amplifyapp.com. */
export function amplifySiteOrigin(appId, branch) {
  return `https://${branch}.${appId}.amplifyapp.com`;
}

export function parseOptions(argv) {
  const flags = new Set();
  const values = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (FLAGS.has(a)) flags.add(a);
    else if (VALUES.has(a)) {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`${a} needs a value`);
      values[a] = v;
    } else throw new Error(`unknown option ${a}`);
  }

  const hosting = values['--hosting'] ?? 'cloudfront';
  if (hosting !== 'cloudfront' && hosting !== 'amplify') throw new Error(`--hosting must be cloudfront or amplify, got ${hosting}`);

  const opts = {
    dryRun: flags.has('--dry-run'),
    approve: flags.has('--approve'),
    skipTests: flags.has('--skip-tests'),
    reuseVoice: flags.has('--reuse-voice'),
    hosting,
  };

  if (hosting === 'cloudfront') {
    for (const f of ['--amplify-app', '--branch', '--site-origin']) if (f in values) throw new Error(`${f} only applies with --hosting amplify`);
    return opts;
  }

  const appId = values['--amplify-app'];
  if (!appId) throw new Error('--hosting amplify needs --amplify-app <app id>, for example d2xkym054aq3dw');
  if (!AMPLIFY_APP_ID.test(appId)) throw new Error(`--amplify-app ${appId} does not look like an Amplify app id`);
  const branch = values['--branch'] ?? 'main';
  if (!BRANCH.test(branch)) throw new Error(`--branch ${branch} must be lower case letters, digits and dashes`);
  // An origin that is not exactly what the browser sends would make API Gateway refuse every call, so it is checked
  // here and again by `parseHosting` in the CDK app.
  const siteOrigin = values['--site-origin'] ?? amplifySiteOrigin(appId, branch);
  if (!/^https:\/\/[a-z0-9][a-z0-9.-]*[a-z0-9]$/.test(siteOrigin)) throw new Error('--site-origin must be an https origin without a path or trailing slash');
  return { ...opts, appId, branch, siteOrigin };
}

/** The `-c` arguments `cdk synth` and `cdk deploy` take for this mode. Empty for CloudFront, which is the default. */
export function cdkContextArgs(opts) {
  if (opts.hosting !== 'amplify') return [];
  return ['-c', 'hosting=amplify', '-c', `siteOrigin=${opts.siteOrigin}`];
}
