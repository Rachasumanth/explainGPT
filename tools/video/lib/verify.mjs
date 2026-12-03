import { statSync } from 'node:fs';
import { run } from './assemble.mjs';

/** PV-1 against what ffprobe reports. Returns a list of problems, empty when the file passes. */
export function judge(info, bytes) {
  const problems = [];
  const v = info.streams.find((s) => s.codec_type === 'video');
  const a = info.streams.find((s) => s.codec_type === 'audio');
  const secs = Number(info.format.duration);
  if (!v || v.codec_name !== 'h264') problems.push(`video codec is ${v?.codec_name ?? 'missing'}, expected h264`);
  if (v && (v.width !== 1920 || v.height !== 1080)) problems.push(`size is ${v.width}x${v.height}, expected 1920x1080`);
  if (v && Math.abs(eval2(v.avg_frame_rate) - 30) > 0.01) problems.push(`frame rate is ${v.avg_frame_rate}, expected 30`);
  if (!a || a.codec_name !== 'aac') problems.push(`audio codec is ${a?.codec_name ?? 'missing'}, expected aac`);
  if (secs < 90 || secs > 120) problems.push(`length is ${secs.toFixed(1)}s, expected 90 to 120`);
  if (bytes >= 45e6) problems.push(`file is ${(bytes / 1e6).toFixed(1)} MB, expected under 45`);
  return problems;
}

const eval2 = (r) => { const [n, d] = String(r).split('/').map(Number); return d ? n / d : n; };

export async function verify(file) {
  const out = await run('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', file]);
  return judge(JSON.parse(out), statSync(file).size);
}
