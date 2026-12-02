// PostTaskExecution hook. Runs the typecheck and tests only for the workspaces with uncommitted
// changes, so a finished spec task is verified without running the whole repo every time.
import { execSync, spawnSync } from 'node:child_process';

const WORKSPACES = ['web', 'backend', 'infra', 'tools'];

export function changedWorkspaces(porcelain) {
  const hit = new Set();
  for (const line of porcelain.split('\n')) {
    const path = line.slice(3).trim().replace(/^"|"$/g, '');
    const top = path.split('/')[0];
    if (WORKSPACES.includes(top)) hit.add(top);
  }
  return [...hit];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const status = execSync('git status --porcelain', { encoding: 'utf8' });
  const targets = changedWorkspaces(status);
  if (!targets.length) process.exit(0);
  let failed = false;
  for (const ws of targets) {
    for (const script of ['typecheck', 'test']) {
      const res = spawnSync('npm', ['run', script, '-w', ws, '--silent'], { stdio: 'inherit' });
      if (res.status !== 0) { console.error(`${script} failed in ${ws}`); failed = true; }
    }
  }
  process.exit(failed ? 1 : 0);
}
