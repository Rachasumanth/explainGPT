import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

/** Pipes screenshots into ffmpeg and writes one intermediate clip. The intermediate is near lossless, the final encode happens once at the end. */
export function startEncoder(out, { fps = 30, width, height, codec = 'mjpeg' } = {}) {
  mkdirSync(dirname(out), { recursive: true });
  const args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', codec, '-i', '-',
    ...(width && height ? ['-vf', `scale=${width}:${height}:flags=lanczos`] : []),
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '14', '-pix_fmt', 'yuv420p', '-r', String(fps), '-movflags', '+faststart', out];
  const proc = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = '';
  proc.stderr.on('data', (d) => { err += d; });
  const exited = once(proc, 'close');
  let frames = 0;
  return {
    async write(buf) {
      frames++;
      if (!proc.stdin.write(buf)) await once(proc.stdin, 'drain');
    },
    get frames() { return frames; },
    async finish() {
      proc.stdin.end();
      const [code] = await exited;
      if (code !== 0) throw new Error(`ffmpeg exited with ${code}: ${err.slice(-400)}`);
      return frames;
    },
    abort() { proc.kill('SIGKILL'); },
  };
}
