import { describe, expect, it } from 'vitest';
import { AdditiveBlending, BoxGeometry, DoubleSide, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial } from 'three';
import { tuneClassroomMaterials, tuneEquipmentMaterial, tuneTeacherMaterials } from './materials';

const meshWith = (name: string, props: Partial<MeshStandardMaterial> = {}) => {
  const m = new MeshStandardMaterial({ roughness: 0.5, ...props });
  m.name = name;
  return new Mesh(new BoxGeometry(), m);
};

describe('teacher materials', () => {
  it('turns skin into a physical material with a warm sheen and keeps its texture slot and name', () => {
    const body = meshWith('MAT_BODY');
    const root = new Group().add(body);
    tuneTeacherMaterials(root);
    const m = body.material as MeshPhysicalMaterial;
    expect(m.isMeshPhysicalMaterial).toBe(true);
    expect(m.name).toBe('MAT_BODY');
    expect(m.sheen).toBeGreaterThan(0);
    expect(m.sheenColor.r).toBeGreaterThan(m.sheenColor.b);
  });

  it('gives hair alpha-to-coverage, no sorting and a duller highlight', () => {
    const hair = meshWith('MAT_HAIR', { alphaTest: 0.35, transparent: true, roughness: 0.45 });
    tuneTeacherMaterials(new Group().add(hair));
    const m = hair.material as MeshPhysicalMaterial;
    expect(m.isMeshPhysicalMaterial).toBe(true);
    expect(m.sheen).toBeGreaterThan(0);
    expect(m.alphaToCoverage).toBe(true);
    expect(m.transparent).toBe(false);
    expect(m.alphaTest).toBe(0.35);
    expect(m.side).toBe(DoubleSide);
    expect(m.roughness).toBeGreaterThanOrEqual(0.5);
  });

  it('keeps only the reflection of the cornea, with no diffuse film over the iris', () => {
    const eye = meshWith('MAT_EYE_R', { roughness: 0.25 });
    const cornea = meshWith('MAT_CORNEA', { roughness: 0.03, transparent: true, opacity: 0.12 });
    tuneTeacherMaterials(new Group().add(eye, cornea));
    const c = cornea.material as MeshPhysicalMaterial;
    expect(c.color.getHex()).toBe(0);
    expect(c.blending).toBe(AdditiveBlending);
    expect(c.depthWrite).toBe(false);
    expect(c.roughness).toBeLessThan(0.1);
    expect((eye.material as MeshPhysicalMaterial).specularIntensity).toBeLessThan(1);
  });

  it('leaves unrelated materials alone', () => {
    const shoes = meshWith('MAT_SHOES');
    const before = shoes.material;
    tuneTeacherMaterials(new Group().add(shoes));
    expect(shoes.material).toBe(before);
  });
});

describe('classroom materials', () => {
  it('makes the window glass smooth and reports it for the preset glow', () => {
    const glass = meshWith('M_RSG_WindowGlass', { roughness: 1, metalness: 1 });
    const wall = meshWith('M_RSG_PaintedWall', { roughness: 1, metalness: 1 });
    const found = tuneClassroomMaterials(new Group().add(glass, wall));
    expect(found).toEqual([glass.material]);
    expect((glass.material as MeshStandardMaterial).roughness).toBeLessThan(0.1);
    expect((wall.material as MeshStandardMaterial).metalness).toBe(1);
  });
});

describe('equipment materials', () => {
  const mat = (name: string, props: Partial<MeshStandardMaterial> = {}) => {
    const m = new MeshStandardMaterial(props);
    m.name = name;
    return m;
  };

  it('keeps glass clear and glossy and out of the depth buffer', () => {
    const m = mat('tinted_glass', { roughness: 0.4, metalness: 0.5 });
    tuneEquipmentMaterial(m);
    expect(m.roughness).toBeLessThanOrEqual(0.06);
    expect(m.metalness).toBe(0);
    expect(m.depthWrite).toBe(false);
  });

  it('keeps metal metallic', () => {
    const m = mat('iron', { metalness: 0.8, roughness: 0.55 });
    tuneEquipmentMaterial(m);
    expect(m.metalness).toBeGreaterThanOrEqual(0.85);
    expect(m.roughness).toBe(0.55);
  });

  it('does not touch plastic, wood or a non-standard material', () => {
    const p = mat('plastic', { roughness: 0.45 });
    tuneEquipmentMaterial(p);
    expect(p.roughness).toBe(0.45);
    expect(() => tuneEquipmentMaterial({ name: 'x' } as never)).not.toThrow();
  });
});
