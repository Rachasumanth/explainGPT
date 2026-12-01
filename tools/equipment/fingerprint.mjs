import { createHash } from 'node:crypto';

// Hash of what you would see: world transforms, geometry and material values. Node and material names are ignored,
// so two variants that only differ by their id are caught as duplicates.
export function fingerprint(doc) {
  const h = createHash('sha1');
  const walk = (node, parentKey) => {
    const key = `${parentKey}|${node.getTranslation().map((x) => x.toFixed(5))}|${node.getRotation().map((x) => x.toFixed(5))}|${node.getScale().map((x) => x.toFixed(5))}`;
    const mesh = node.getMesh();
    if (mesh) {
      h.update(key);
      for (const prim of mesh.listPrimitives()) {
        h.update(Buffer.from(prim.getAttribute('POSITION').getArray().buffer));
        const m = prim.getMaterial();
        if (m) h.update(JSON.stringify([m.getBaseColorFactor(), m.getEmissiveFactor(), m.getRoughnessFactor(), m.getMetallicFactor(), m.getAlphaMode()]));
      }
    }
    node.listChildren().forEach((c) => walk(c, key));
  };
  doc.getRoot().listScenes()[0].listChildren().forEach((n) => walk(n, ''));
  const extras = [];
  doc.getRoot().listNodes().forEach((n) => { if (n.getExtras()?.label) extras.push(n.getExtras().label); });
  h.update(extras.join(','));
  return h.digest('hex');
}
