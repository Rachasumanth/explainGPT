import { run } from './assemble.mjs';

/**
 * Joins the first `atSec` seconds of an earlier take with a later stretch recorded by `--window`.
 * The recipe plays the same lesson both times, but small things differ between takes (idle variants, camera drift), so
 * the join is a short dissolve over frames that show the same moment of the lesson, and no later mark moves.
 */
export async function splice(oldFile, windowFile, atSec, out, { fps = 30, blendFrames = 8 } = {}) {
  const frames = Math.round(atSec * fps);
  const graph = `[0:v]trim=start_frame=0:end_frame=${frames + blendFrames},setpts=PTS-STARTPTS[a];[1:v]setpts=PTS-STARTPTS[b];[a][b]xfade=transition=fade:duration=${(blendFrames / fps).toFixed(4)}:offset=${(frames / fps).toFixed(4)}[v]`;
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', oldFile, '-i', windowFile, '-filter_complex', graph, '-map', '[v]',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '14', '-pix_fmt', 'yuv420p', '-r', String(fps), '-movflags', '+faststart', out]);
}
