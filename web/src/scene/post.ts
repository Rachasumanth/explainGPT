import { HalfFloatType, Vector2, WebGLRenderTarget, type Camera, type Material, type Mesh, type Object3D, type Scene, type WebGLRenderer } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

export interface PostFeatures {
  ssao: boolean;
  bloom: boolean;
}

export interface Post {
  setSize(width: number, height: number, pixelRatio: number): void;
  setFeatures(f: PostFeatures): void;
  render(dt: number): void;
  dispose(): void;
}

const materialsOf = (m: Mesh): Material[] => (Array.isArray(m.material) ? m.material : [m.material]);

/** Hair cards, lashes, glass and decals would show up as solid quads in the AO normal pass. */
const skipsAo = (o: Object3D) => {
  const m = o as Mesh;
  return m.isMesh === true && materialsOf(m).some((mat) => mat.transparent || mat.alphaTest > 0 || mat.alphaToCoverage);
};

/**
 * One chain: scene, GTAO, bloom, tone mapping and sRGB (OutputPass), SMAA. The scene target is multisampled
 * because alpha-to-coverage hair needs MSAA, SMAA then cleans up what MSAA does not reach (alpha tested edges, shader aliasing).
 * SMAA runs after OutputPass because it expects display-referred colour.
 */
export function createPost(renderer: WebGLRenderer, scene: Scene, camera: Camera, width: number, height: number, pixelRatio: number): Post {
  const target = new WebGLRenderTarget(width * pixelRatio, height * pixelRatio, { type: HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(width, height);

  const renderPass = new RenderPass(scene, camera);
  const ao = new GTAOPass(scene, camera, width, height);
  ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
  ao.blendIntensity = 0.9;
  const original = (ao as unknown as { _overrideVisibility(): void })._overrideVisibility.bind(ao);
  const cache = (ao as unknown as { _visibilityCache: Object3D[] })._visibilityCache;
  (ao as unknown as { _overrideVisibility(): void })._overrideVisibility = () => {
    original();
    scene.traverse((o) => {
      if (o.visible && skipsAo(o)) { o.visible = false; cache.push(o); }
    });
  };

  // Threshold well above 1 in linear light: lit white plastic stays under it, only emissive parts (flames, LEDs, the window) bloom.
  const bloom = new UnrealBloomPass(new Vector2(width, height), 0.25, 0.5, 1.6);
  const output = new OutputPass();
  const smaa = new SMAAPass();

  composer.addPass(renderPass);
  composer.addPass(ao);
  composer.addPass(bloom);
  composer.addPass(output);
  composer.addPass(smaa);

  return {
    setSize(w, h, pr) {
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
    },
    setFeatures(f) {
      ao.enabled = f.ssao;
      bloom.enabled = f.bloom;
    },
    render(dt) {
      composer.render(dt);
    },
    dispose() {
      composer.dispose();
      ao.dispose();
      bloom.dispose();
      output.dispose();
      smaa.dispose();
      target.dispose();
    },
  };
}
