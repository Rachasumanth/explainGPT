import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, NormalBlending, PerspectiveCamera, Points, ShaderMaterial, Vector2, Vector3,
  type Camera, type Object3D, type WebGLRenderer,
} from 'three';

export interface EmitterOpts {
  count: number;
  color: string;
  blending?: 'add' | 'normal';
  shape?: 'soft' | 'streak';
  opacity?: number;
  /** Point size in model units (the emitter lives in the item's local space, so it scales with the item). */
  size: [number, number];
  life: [number, number];
  /** Write the starting position and velocity of particle `i`. */
  spawn(pos: Vector3, vel: Vector3, i: number): void;
  accel?: Vector3;
  /** Size multiplier reached at the end of life. */
  grow?: number;
}

export interface Emitter {
  points: Points;
  update(dt: number): void;
  dispose(): void;
}

const VERT = /* glsl */ `
attribute float aAlpha;
attribute float aSize;
uniform float uScale;
uniform float uWorld;
varying float vAlpha;
void main() {
  vAlpha = aAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aSize * uWorld * uScale / max(-mv.z, 0.05), 1.0, 128.0);
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uStreak;
varying float vAlpha;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float a;
  if (uStreak > 0.5) {
    a = (1.0 - smoothstep(0.0, 0.07, abs(p.x))) * (1.0 - smoothstep(0.35, 0.5, abs(p.y)));
  } else {
    a = 1.0 - smoothstep(0.0, 0.5, length(p));
    a *= a;
  }
  gl_FragColor = vec4(uColor, a * vAlpha * uOpacity);
  #include <colorspace_fragment>
}`;

const size = new Vector2();

export function createEmitter(o: EmitterOpts): Emitter {
  const n = o.count;
  const pos = new Float32Array(n * 3);
  const alpha = new Float32Array(n);
  const sizes = new Float32Array(n);
  const vel = new Float32Array(n * 3);
  const age = new Float32Array(n);
  const life = new Float32Array(n);
  const base = new Float32Array(n);
  const p = new Vector3();
  const v = new Vector3();
  const rand = (r: [number, number]) => r[0] + Math.random() * (r[1] - r[0]);

  const respawn = (i: number, startAge: number) => {
    o.spawn(p, v, i);
    pos.set([p.x, p.y, p.z], i * 3);
    vel.set([v.x, v.y, v.z], i * 3);
    life[i] = rand(o.life);
    age[i] = startAge * life[i]!;
    base[i] = rand(o.size);
    if (startAge > 0) {
      // Catch the particle up to where it would be, so a new effect does not start with everything at the source.
      const t = age[i]!;
      const a = o.accel;
      pos[i * 3]! += v.x * t + (a ? 0.5 * a.x * t * t : 0);
      pos[i * 3 + 1]! += v.y * t + (a ? 0.5 * a.y * t * t : 0);
      pos[i * 3 + 2]! += v.z * t + (a ? 0.5 * a.z * t * t : 0);
      if (a) vel.set([v.x + a.x * t, v.y + a.y * t, v.z + a.z * t], i * 3);
    }
  };
  // Random starting ages so the effect looks established on the first frame.
  for (let i = 0; i < n; i++) respawn(i, Math.random());

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(pos, 3));
  geometry.setAttribute('aAlpha', new BufferAttribute(alpha, 1));
  geometry.setAttribute('aSize', new BufferAttribute(sizes, 1));

  const material = new ShaderMaterial({
    uniforms: {
      uColor: { value: new Color(o.color) },
      uOpacity: { value: o.opacity ?? 1 },
      uStreak: { value: o.shape === 'streak' ? 1 : 0 },
      uScale: { value: 600 },
      uWorld: { value: 1 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: o.blending === 'normal' ? NormalBlending : AdditiveBlending,
  });

  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 10;
  points.onBeforeRender = (renderer: WebGLRenderer, _s: unknown, camera: Camera) => {
    renderer.getDrawingBufferSize(size);
    const fov = (camera as PerspectiveCamera).fov ?? 50;
    material.uniforms.uScale!.value = size.y / (2 * Math.tan((fov * Math.PI) / 360));
    material.uniforms.uWorld!.value = (points as Object3D).matrixWorld.getMaxScaleOnAxis();
  };

  const grow = o.grow ?? 1;
  const accel = o.accel;
  const update = (dt: number) => {
    for (let i = 0; i < n; i++) {
      age[i]! += dt;
      if (age[i]! >= life[i]!) respawn(i, 0);
      const k = age[i]! / life[i]!;
      const i3 = i * 3;
      if (accel) {
        vel[i3]! += accel.x * dt;
        vel[i3 + 1]! += accel.y * dt;
        vel[i3 + 2]! += accel.z * dt;
      }
      pos[i3]! += vel[i3]! * dt;
      pos[i3 + 1]! += vel[i3 + 1]! * dt;
      pos[i3 + 2]! += vel[i3 + 2]! * dt;
      // Quick fade in, long fade out.
      alpha[i] = Math.min(k / 0.12, 1) * Math.min((1 - k) / 0.45, 1);
      sizes[i] = base[i]! * (1 + (grow - 1) * k);
    }
    geometry.attributes.position!.needsUpdate = true;
    geometry.attributes.aAlpha!.needsUpdate = true;
    geometry.attributes.aSize!.needsUpdate = true;
  };
  update(0);

  return {
    points,
    update,
    dispose() {
      points.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
