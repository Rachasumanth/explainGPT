import sharp from 'sharp';

sharp.cache(false);

// Joins a colour map and a separate alpha map into one RGBA webp, which glTF needs for cutout materials.
export async function toWebp(src, { size, quality = 82, alphaFrom, alphaChannel = 0, flatten } = {}) {
  let img = sharp(src, { limitInputPixels: false });
  if (size) img = img.resize(size, size, { fit: 'inside', kernel: 'lanczos3' });
  if (flatten) img = img.flatten({ background: flatten });
  else img = img.removeAlpha();
  if (alphaFrom) {
    const w = size ?? (await sharp(src, { limitInputPixels: false }).metadata()).width;
    const a = await sharp(alphaFrom, { limitInputPixels: false }).resize(w, w, { fit: 'fill' }).extractChannel(alphaChannel).toBuffer();
    img = img.joinChannel(a);
  }
  return img.webp({ quality, alphaQuality: 90, effort: 5 }).toBuffer();
}

export async function toWebpKeepAlpha(src, { size, quality = 82 } = {}) {
  let img = sharp(src, { limitInputPixels: false });
  if (size) img = img.resize(size, size, { fit: 'inside', kernel: 'lanczos3' });
  return img.ensureAlpha().webp({ quality, alphaQuality: 90, effort: 5 }).toBuffer();
}
