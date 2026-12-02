import { DataUtils, EquirectangularReflectionMapping, HalfFloatType, PMREMGenerator, type DataTexture, type Texture, type WebGLRenderer } from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

/**
 * Azimuth (radians, `atan2(z, x)` as three's equirect lookup uses it) of the brightest area of an equirectangular
 * image. Luminance is cubed so the window wins over the large dim walls. Samples a coarse grid, the image is only 1k wide.
 */
export function brightestAzimuth(width: number, height: number, luminanceAt: (x: number, y: number) => number): number {
  const step = Math.max(1, Math.floor(width / 128));
  let sx = 0;
  let sz = 0;
  let total = 0;
  for (let y = 0; y < height; y += step) {
    // Rows near the poles cover less sky, weight them down by the cosine of latitude.
    const lat = ((0.5 - (y + 0.5) / height) * Math.PI);
    const w = Math.cos(lat);
    for (let x = 0; x < width; x += step) {
      const l = luminanceAt(x, y);
      const k = l * l * l * w;
      const az = ((x + 0.5) / width - 0.5) * 2 * Math.PI;
      sx += Math.cos(az) * k;
      sz += Math.sin(az) * k;
      total += k;
    }
  }
  // A sky with no dominant direction would otherwise return the angle of rounding noise.
  return Math.hypot(sx, sz) < total * 1e-3 ? 0 : Math.atan2(sz, sx);
}

/** Rotation about +Y that moves the HDRI's brightest direction onto `targetAzimuth`. */
export const rotationToAlign = (peak: number, targetAzimuth: number) => peak - targetAzimuth;

export interface Environment {
  /** PMREM prefiltered cube map, assign to `scene.environment`. */
  texture: Texture;
  /** Rotation about Y for `scene.environmentRotation` so the HDRI's window sits where the classroom window is. */
  rotationY: number;
  dispose(): void;
}

export async function loadEnvironment(renderer: WebGLRenderer, url: string, windowAzimuth: number): Promise<Environment> {
  const loader = new HDRLoader();
  loader.setDataType(HalfFloatType);
  const source: DataTexture = await loader.loadAsync(url);
  source.mapping = EquirectangularReflectionMapping;

  const { width, height, data } = source.image as { width: number; height: number; data: Uint16Array };
  const lum = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return 0.2126 * DataUtils.fromHalfFloat(data[i]!) + 0.7152 * DataUtils.fromHalfFloat(data[i + 1]!) + 0.0722 * DataUtils.fromHalfFloat(data[i + 2]!);
  };
  const rotationY = rotationToAlign(brightestAzimuth(width, height, lum), windowAzimuth);

  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromEquirectangular(source);
  source.dispose();
  pmrem.dispose();
  return { texture: target.texture, rotationY, dispose: () => target.dispose() };
}
