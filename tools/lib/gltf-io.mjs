import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';

export function createIO() {
  return new NodeIO().registerExtensions(ALL_EXTENSIONS);
}

export function enableWebP(doc) {
  return doc.createExtension(EXTTextureWebP).setRequired(true);
}
