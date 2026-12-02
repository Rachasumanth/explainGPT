import {
  Color, Mesh, MeshBasicMaterial, MeshDepthMaterial, Object3D, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderTarget, type Texture, type WebGLRenderer,
} from 'three';
import { HorizontalBlurShader } from 'three/addons/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/addons/shaders/VerticalBlurShader.js';

export interface ContactSpec {
  /** Edge of the square region in metres. */
  size: number;
  /** How far above the floor things still darken it, in metres. */
  reach: number;
  darkness: number;
  opacity: number;
  /** Decides if the region is worth rendering this frame. */
  active(): boolean;
  /** World position of the floor point the region is centred on. Read every frame. */
  centre(out: { x: number; y: number; z: number }): void;
}

export interface ContactShadows {
  setResolution(px: number): void;
  setEnabled(on: boolean): void;
  /** Call before the main render. `casters` are the only things drawn into the depth pass. */
  update(renderer: WebGLRenderer, scene: Scene, casters: readonly Object3D[]): void;
  dispose(): void;
}

interface Region {
  spec: ContactSpec;
  plane: Mesh<PlaneGeometry, MeshBasicMaterial>;
  cam: OrthographicCamera;
  rt: WebGLRenderTarget;
  rtBlur: WebGLRenderTarget;
  /** Was the region drawn on the last pass. */
  drawn: boolean;
}

/**
 * The passes draw every other frame. A region that just turned on or off must not wait for the skipped frame:
 * its decal would stay on the table after the object is gone.
 */
export const skipsFrame = (frame: number, active: readonly boolean[], drawn: readonly boolean[]): boolean =>
  (frame & 1) === 1 && active.every((a, i) => a === drawn[i]);

const shadowTarget = (px: number) => new WebGLRenderTarget(px, px, { generateMipmaps: false });

/**
 * Soft contact shadows as in the three.js contact shadow example: an orthographic camera under the floor looks up,
 * draws the casters as dark where they are close to the floor, and the result is blurred and laid on the floor as a decal.
 * Cheaper and steadier than a second shadow map, and it works for any pose of the skinned teacher.
 */
export function createContactShadows(scene: Scene, specs: readonly ContactSpec[], px = 256): ContactShadows {
  let res = px;
  let enabled = true;
  let frame = 0;

  const depthMaterial = new MeshDepthMaterial();
  const darkness = { value: 1 };
  depthMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.darkness = darkness;
    shader.fragmentShader = `uniform float darkness;\n${shader.fragmentShader.replace(
      'gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );',
      'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * darkness );',
    )}`;
  };
  depthMaterial.depthTest = false;
  depthMaterial.depthWrite = false;

  const blurPlane = new Mesh(new PlaneGeometry(1, 1));
  blurPlane.visible = false;
  const blurScene = new Scene();
  blurScene.add(blurPlane);
  const blurCam = new OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1);
  const hBlur = new ShaderMaterial(HorizontalBlurShader);
  const vBlur = new ShaderMaterial(VerticalBlurShader);
  hBlur.depthTest = vBlur.depthTest = false;

  const regions: Region[] = specs.map((spec) => {
    const rt = shadowTarget(res);
    const rtBlur = shadowTarget(res);
    const plane = new Mesh(
      new PlaneGeometry(spec.size, spec.size).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ map: rt.texture, transparent: true, opacity: spec.opacity, depthWrite: false, toneMapped: false }),
    );
    plane.renderOrder = 1;
    plane.visible = false;
    plane.name = 'contact_shadow';
    scene.add(plane);
    const h = spec.size / 2;
    const cam = new OrthographicCamera(-h, h, h, -h, 0, spec.reach);
    // Looks up from the floor, so things near the floor are close to the camera and come out dark.
    cam.rotation.x = Math.PI / 2;
    return { spec, plane, cam, rt, rtBlur, drawn: false };
  });

  function blur(renderer: WebGLRenderer, from: WebGLRenderTarget, to: WebGLRenderTarget, material: ShaderMaterial, amount: number) {
    blurPlane.material = material;
    blurPlane.visible = true;
    material.uniforms.tDiffuse!.value = from.texture as Texture;
    material.uniforms[material === hBlur ? 'h' : 'v']!.value = amount / res;
    renderer.setRenderTarget(to);
    renderer.render(blurScene, blurCam);
    blurPlane.visible = false;
  }

  const at = { x: 0, y: 0, z: 0 };
  const prevClear = new Color();
  return {
    setResolution(next) {
      if (next === res) return;
      res = next;
      for (const r of regions) { r.rt.setSize(res, res); r.rtBlur.setSize(res, res); }
    },
    setEnabled(on) {
      enabled = on;
      if (!on) for (const r of regions) r.plane.visible = false;
    },
    update(renderer, scene3d, casters) {
      if (!enabled) return;
      // A region that went inactive loses its decal at once, whatever the frame parity.
      for (const r of regions) if (r.plane.visible && !r.spec.active()) { r.plane.visible = false; r.drawn = false; }
      // Feet move slowly compared with the frame rate, every other frame is enough.
      if (skipsFrame(frame++, regions.map((r) => r.spec.active()), regions.map((r) => r.drawn))) return;
      const prevTarget = renderer.getRenderTarget();
      const prevAuto = renderer.autoClear;
      const prevBackground = scene3d.background;
      const prevFog = scene3d.fog;
      renderer.getClearColor(prevClear);
      const prevAlpha = renderer.getClearAlpha();
      const prevShadowAuto = renderer.shadowMap.autoUpdate;
      // Only the casters are drawn: the floor itself would come out as the darkest thing in the picture.
      const hidden: Object3D[] = [];
      for (const child of scene3d.children) {
        if (child.visible && !casters.includes(child) && !(child as { isLight?: boolean }).isLight) { child.visible = false; hidden.push(child); }
      }
      for (const r of regions) r.plane.visible = false;
      scene3d.background = null;
      scene3d.fog = null;
      scene3d.overrideMaterial = depthMaterial;
      renderer.shadowMap.autoUpdate = false;
      renderer.autoClear = true;

      for (const r of regions) {
        if (!r.spec.active()) { r.drawn = false; continue; }
        r.spec.centre(at);
        // A hair above the floor so the decal never fights with it.
        r.plane.position.set(at.x, at.y + 0.004, at.z);
        r.cam.position.set(at.x, at.y, at.z);
        r.cam.far = r.spec.reach;
        r.cam.updateProjectionMatrix();
        darkness.value = r.spec.darkness;
        renderer.setRenderTarget(r.rt);
        renderer.setClearColor(0x000000, 0);
        renderer.clear();
        renderer.render(scene3d, r.cam);
        scene3d.overrideMaterial = null;
        blur(renderer, r.rt, r.rtBlur, hBlur, 1.2);
        blur(renderer, r.rtBlur, r.rt, vBlur, 1.2);
        scene3d.overrideMaterial = depthMaterial;
        r.plane.material.map = r.rt.texture;
        r.plane.visible = true;
        r.drawn = true;
      }

      scene3d.overrideMaterial = null;
      for (const c of hidden) c.visible = true;
      scene3d.background = prevBackground;
      scene3d.fog = prevFog;
      renderer.shadowMap.autoUpdate = prevShadowAuto;
      renderer.autoClear = prevAuto;
      renderer.setClearColor(prevClear, prevAlpha);
      renderer.setRenderTarget(prevTarget);
    },
    dispose() {
      for (const r of regions) {
        r.plane.removeFromParent();
        r.plane.geometry.dispose();
        r.plane.material.dispose();
        r.rt.dispose();
        r.rtBlur.dispose();
      }
      depthMaterial.dispose();
      hBlur.dispose();
      vBlur.dispose();
      blurPlane.geometry.dispose();
    },
  };
}
