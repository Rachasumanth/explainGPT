// Final assembly: scene clips joined with crossfades, narration placed on the timeline, the music bed ducked under it,
// loudness normalised to -14 LUFS, one H.264 + AAC file.
import { spawn } from 'node:child_process';

export function run(cmd, args, { quiet = true } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; if (!quiet) process.stderr.write(d); });
    p.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} exited ${code}: ${err.slice(-600)}`))));
  });
}

export async function duration(file) {
  const out = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file]);
  return Number(out.trim());
}

/** The ffmpeg filter graph. `clips` and `narration` carry the file and the placement, `music` the bed. */
export function buildFilter({ clips, narration, total, crossfade, musicVolume = 0.5, musicFade = 2.5 }) {
  const f = [];
  // video
  let acc = clips[0].seconds;
  let prev = '[0:v]';
  clips.slice(1).forEach((c, i) => {
    const out = `[v${i + 1}]`;
    f.push(`${prev}[${i + 1}:v]xfade=transition=fade:duration=${crossfade}:offset=${(acc - crossfade).toFixed(3)}${out}`);
    acc += c.seconds - crossfade;
    prev = out;
  });
  f.push(`${prev}format=yuv420p[vout]`);
  // narration bus
  const base = clips.length;
  const names = narration.map((n, i) => {
    const ms = Math.round(n.start * 1000);
    f.push(`[${base + i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${ms}|${ms}[n${i}]`);
    return `[n${i}]`;
  });
  f.push(`${names.join('')}amix=inputs=${names.length}:normalize=0:dropout_transition=0,apad=whole_dur=${total.toFixed(3)}[narr]`);
  f.push('[narr]asplit=2[narr_mix][narr_sc]');
  // music bed, ducked by the narration
  const mi = base + narration.length;
  f.push(`[${mi}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${total.toFixed(3)},asetpts=PTS-STARTPTS,volume=${musicVolume},afade=t=in:d=${musicFade},afade=t=out:st=${(total - musicFade).toFixed(3)}:d=${musicFade}[bed]`);
  f.push('[bed][narr_sc]sidechaincompress=threshold=0.015:ratio=10:attack=15:release=450:makeup=1[ducked]');
  f.push(`[narr_mix][ducked]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=11,atrim=0:${total.toFixed(3)}[aout]`);
  return f.join(';');
}

export async function assemble({ clips, narration, music, total, crossfade, out, crf = 20, log = () => {} }) {
  const args = ['-y', '-loglevel', 'error'];
  for (const c of clips) args.push('-i', c.file);
  for (const n of narration) args.push('-i', n.file);
  args.push('-i', music);
  args.push('-filter_complex', buildFilter({ clips, narration, total, crossfade }));
  args.push('-map', '[vout]', '-map', '[aout]', '-r', '30', '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-maxrate', '10M', '-bufsize', '20M',
    '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-t', total.toFixed(3), out);
  log(`ffmpeg: ${clips.length} clips, ${narration.length} narration lines`);
  await run('ffmpeg', args);
}
