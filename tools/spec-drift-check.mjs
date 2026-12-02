// Cheap structural checks that catch specs and steering drifting away from the repo.
// Exit 1 with a list of problems, exit 0 when clean.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export function checkSpecs(root) {
  const problems = [];
  const specsDir = join(root, '.kiro/specs');
  if (existsSync(specsDir)) {
    for (const name of readdirSync(specsDir)) {
      const dir = join(specsDir, name);
      if (!statSync(dir).isDirectory()) continue;
      if (name === 'security') continue; // cross-cutting rules, not a feature lifecycle
      // A bugfix spec keeps its requirements in bugfix.md.
      const first = existsSync(join(dir, 'bugfix.md')) ? 'bugfix.md' : 'requirements.md';
      for (const f of [first, 'design.md', 'tasks.md']) {
        if (!existsSync(join(dir, f))) problems.push(`spec ${name} is missing ${f}`);
      }
    }
  }
  return problems;
}

export function checkReferences(root) {
  const problems = [];
  const steeringDir = join(root, '.kiro/steering');
  if (!existsSync(steeringDir)) return problems;
  for (const f of readdirSync(steeringDir).filter((n) => n.endsWith('.md'))) {
    const text = readFileSync(join(steeringDir, f), 'utf8');
    if (!/^---\ninclusion: (always|fileMatch|manual|auto)\b/.test(text)) problems.push(`steering ${f} has no inclusion front matter`);
    for (const m of text.matchAll(/#\[\[file:([^\]:]+)(?::[\d-]+)?\]\]/g)) {
      if (!existsSync(join(root, m[1]))) problems.push(`steering ${f} references missing file ${m[1]}`);
    }
  }
  return problems;
}

// Every EARS requirement line should say WHEN/WHILE/IF ... SHALL.
export function checkEars(root) {
  const problems = [];
  const specsDir = join(root, '.kiro/specs');
  if (!existsSync(specsDir)) return problems;
  for (const name of readdirSync(specsDir)) {
    const file = join(specsDir, name, 'requirements.md');
    if (!existsSync(file)) continue;
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      if (!/^- \*\*[A-Z]+-?[A-Z]*-?\d+/.test(line)) return;
      if (!/\b(WHEN|WHILE|IF|WHERE)\b/.test(line) || !/\bSHALL\b/.test(line)) problems.push(`${name}/requirements.md:${i + 1} is not in EARS form`);
    });
  }
  return problems;
}

// The power ships its own copy of each skill so it works when installed on its own. Keep them equal.
export function checkSkillMirror(root) {
  const problems = [];
  const power = join(root, 'powers');
  if (!existsSync(power)) return problems;
  for (const pw of readdirSync(power)) {
    const skills = join(power, pw, 'skills');
    if (!existsSync(skills)) continue;
    for (const name of readdirSync(skills)) {
      const mirror = join(root, '.kiro/skills', name, 'SKILL.md');
      const source = join(skills, name, 'SKILL.md');
      if (!existsSync(mirror)) problems.push(`skill ${name} from power ${pw} is not mirrored in .kiro/skills`);
      else if (readFileSync(mirror, 'utf8') !== readFileSync(source, 'utf8')) problems.push(`skill ${name} differs between powers/${pw} and .kiro/skills`);
    }
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = process.cwd();
  const problems = [...checkSpecs(root), ...checkReferences(root), ...checkEars(root), ...checkSkillMirror(root)];
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
}
