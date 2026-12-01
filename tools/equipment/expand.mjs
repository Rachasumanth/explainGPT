// Turns a family definition into concrete variants. Pure functions, covered by vitest.
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

export function product(axes) {
  const keys = Object.keys(axes);
  let rows = [{}];
  for (const k of keys) rows = rows.flatMap((r) => axes[k].map((v) => ({ ...r, [k]: v })));
  return rows;
}

// Picks `count` combinations spread evenly over the full product so every axis value shows up.
export function expandFamily(family) {
  const all = product(family.axes);
  const n = family.count;
  if (all.length < n) throw new Error(`${family.id}: ${all.length} combinations but ${n} requested`);
  const picked = [];
  for (let i = 0; i < n; i++) picked.push(all[Math.floor((i * all.length) / n)]);
  const seen = new Set();
  return picked.map((params) => {
    const keys = Object.values(params).map((v) => v.key).filter(Boolean);
    const id = `${family.id}-${keys.map(slug).join('-')}`;
    if (seen.has(id)) throw new Error(`${family.id}: duplicate variant id ${id}`);
    seen.add(id);
    const labels = Object.values(params).map((v) => v.label).filter(Boolean);
    const name = family.title ? family.title(params) : labels.length ? `${family.name} (${labels.join(', ')})` : family.name;
    const extraTags = Object.values(params).flatMap((v) => v.tags ?? []);
    const labelWords = labels.flatMap((l) => String(l).toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2));
    const tags = [...new Set([...family.tags, ...extraTags, ...labelWords].map((t) => t.toLowerCase()))];
    const grade = typeof family.grade === 'function' ? family.grade(params) : family.grade;
    return { id, name, params, tags, grade };
  });
}

export function assertTotal(families, total) {
  const sum = families.reduce((s, f) => s + f.count, 0);
  if (sum !== total) throw new Error(`families add up to ${sum} items, expected ${total}`);
}
