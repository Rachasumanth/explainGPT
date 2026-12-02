import { AdditiveBlending, Color, DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial as StandardMaterial, type Material, type Mesh, type MeshStandardMaterial, type Object3D } from 'three';

const isStandard = (m: Material): m is MeshStandardMaterial => (m as MeshStandardMaterial).isMeshStandardMaterial === true;

function eachMaterial(root: Object3D, fn: (m: Material, mesh: Mesh) => Material | void) {
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const swap = (m: Material) => fn(m, mesh) ?? m;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
}

/** A physical copy of a standard material, so the glb's textures and factors carry over. */
function toPhysical(m: MeshStandardMaterial): MeshPhysicalMaterial {
  const p = new MeshPhysicalMaterial();
  // Physical's own copy() reads fields a standard source does not have, so go through the base class.
  StandardMaterial.prototype.copy.call(p, m);
  p.name = m.name;
  return p;
}

const SKIN = /^MAT_(BODY|HEAD|CARUNCLE)$/;
const HAIR = /^MAT_HAIR/;
const EYE = /^MAT_(EYE|CORNEA)/;

/**
 * Skin gets a warm sheen as a cheap stand-in for light scattering under the surface: the rim of a cheek or an arm
 * lifts toward pink instead of going grey. Hair gets alpha-to-coverage so the cut-out edge is anti-aliased and needs no sorting.
 */
export function tuneTeacherMaterials(root: Object3D) {
  eachMaterial(root, (m) => {
    if (!isStandard(m)) return;
    if (SKIN.test(m.name)) {
      const p = toPhysical(m);
      p.roughness = 0.62;
      p.sheen = 0.8;
      p.sheenRoughness = 0.5;
      p.sheenColor = new Color('#ff9f8a');
      p.specularIntensity = 0.7;
      m.dispose();
      return p;
    }
    if (HAIR.test(m.name)) {
      const p = toPhysical(m);
      p.alphaToCoverage = true;
      p.transparent = false;
      p.depthWrite = true;
      p.side = DoubleSide;
      p.roughness = 0.55;
      // A faint warm sheen lifts the edge of each strand instead of the grey spec the HDRI gives. Stronger values turn the brown gold.
      p.sheen = 0.25;
      p.sheenRoughness = 0.5;
      p.sheenColor = new Color('#b89878');
      p.specularIntensity = 0.5;
      m.dispose();
      return p;
    }
    if (EYE.test(m.name)) {
      const p = toPhysical(m);
      if (m.name === 'MAT_CORNEA') {
        // A white film at 12% opacity blends into a milky veil over the iris once blending happens in linear light.
        // Black and additive keeps only the reflection of the room, which is the catch light we want.
        p.color.set('#000000');
        p.blending = AdditiveBlending;
        p.opacity = 1;
        p.transparent = true;
        p.depthWrite = false;
        p.specularIntensity = 1;
        p.roughness = 0.04;
      } else {
        p.specularIntensity = 0.5;
        p.roughness = Math.max(m.roughness, 0.35);
      }
      m.dispose();
      return p;
    }
  });
}

/**
 * The classroom pack stores roughness and metalness in one map with factors of 1, which is right. Real glass and
 * window glow need the scene: returns the window materials so the rig can scale their glow with the preset.
 */
export function tuneClassroomMaterials(root: Object3D): MeshStandardMaterial[] {
  const windows: MeshStandardMaterial[] = [];
  eachMaterial(root, (m) => {
    if (!isStandard(m)) return;
    if (/WindowGlass/i.test(m.name)) {
      m.roughness = 0.05;
      m.metalness = 0;
      m.roughnessMap = null;
      m.metalnessMap = null;
      windows.push(m);
    }
  });
  return windows;
}

const GLASSY = /glass|lens|cornea|tank|pond|membrane|crystal/i;
const METAL = /^(chrome|steel|brass|copper|iron|silver|gold|aluminum|aluminium)/i;

/** Called for each material an equipment item clones. Names come from the generator's material table. */
export function tuneEquipmentMaterial(m: Material): void {
  if (!isStandard(m)) return;
  if (GLASSY.test(m.name)) {
    // Glass is mostly reflection and almost no diffuse, so it reads as glass on a lit stage instead of grey plastic.
    m.roughness = Math.min(m.roughness, 0.06);
    m.metalness = 0;
    m.depthWrite = false;
    return;
  }
  if (METAL.test(m.name)) {
    // Several metals are written without a metalness factor and rely on the loader default. Say it.
    m.metalness = Math.max(m.metalness, 0.85);
    m.roughness = Math.max(m.roughness, 0.1);
  }
}
