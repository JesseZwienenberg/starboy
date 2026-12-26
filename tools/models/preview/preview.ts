/**
 * Bosses next to each other in the light of the style study, to judge the models
 * before there is a run to see them in. `node tools/models/look.ts` takes pictures of it.
 *
 *   ?boss=tennis-player,the-wall  &focus=0..1  &gone=0..1  &angle=-0.8..0.8  &time=4  &still
 *
 * How a boss with joints moves, one picture per moment (seconds until the blow):
 *   ?boss=tennis-player&motion=smash&windup=2.6&until=2,1,0.3,0,-0.3   &light&hits=0,0.6   or   &stance=ready
 *   ?boss=the-wall-fight&stones=4&gathering&until=0,0.5,1
 */
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, HalfFloatType, LineBasicMaterial, LinearSRGBColorSpace,
  LineSegments, Mesh, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, SphereGeometry, Vector2,
  WebGLRenderer, WebGLRenderTarget, type Texture,
} from 'three';
import { createBossFigure, loadBossModel, type Acting, type BossFigure, type Doing } from '../../../src/bosses/index.ts';
import { backdrop, blur, finish, fullScreen } from './light.ts';

const query = new URLSearchParams(location.search);
const number = (key: string, fallback: number): number => Number(query.get(key) ?? fallback);
const moments = query.get('until')?.split(',').map(Number);
const asked = (query.get('boss') ?? 'tennis-player,the-wall,empty-page,eight-headed').split(',');
const names = moments ? moments.map(() => asked[0]!) : asked;
const doing = (until: number | undefined): Doing => ({
  stance: (query.get('stance') ?? 'idle') as Doing['stance'], stones: number('stones', 0),
  ...(query.has('gathering') && { gathering: until ?? 0 }),
  ...(until !== undefined && query.has('motion') && { acting: {
    motion: query.get('motion') as Acting['motion'], light: query.has('light'), until, since: number('windup', 2.4) - until,
    hits: (query.get('hits') ?? '0').split(',').map(Number),
  } }),
});
const [WIDTH, HEIGHT] = [390, 800];
const scale = number('scale', 1);

const renderer = new WebGLRenderer({ preserveDrawingBuffer: true });
renderer.outputColorSpace = LinearSRGBColorSpace;
renderer.setSize(WIDTH * scale, HEIGHT * scale, false);

const target = (share: number, samples = 0): WebGLRenderTarget =>
  new WebGLRenderTarget(Math.ceil(WIDTH * scale * share), Math.ceil(HEIGHT * scale * share), { type: HalfFloatType, samples });
const picture = target(1, 4);
const steps = [1 / 2, 1 / 4, 1 / 8, 1 / 16, 1 / 32].map((share) => [target(share), target(share)] as const);

const flat = new Mesh(new PlaneGeometry(2, 2));
flat.frustumCulled = false;
const flatScene = new Scene().add(flat);
const flatCamera = new OrthographicCamera();
const blurred = new ShaderMaterial({ vertexShader: fullScreen, fragmentShader: blur, uniforms: { map: { value: null }, step: { value: new Vector2() }, threshold: { value: 0 } } });
const finished = new ShaderMaterial({ vertexShader: fullScreen, fragmentShader: finish, uniforms: { map: { value: picture.texture }, near: { value: steps[1]![0].texture }, wide: { value: steps[4]![0].texture }, mid: { value: steps[3]![0].texture } } });
const pass = (material: ShaderMaterial, to: WebGLRenderTarget | null): void => {
  flat.material = material;
  renderer.setRenderTarget(to);
  renderer.render(flatScene, flatCamera);
};

function draw(scene: Scene, camera: PerspectiveCamera): void {
  renderer.setRenderTarget(picture);
  renderer.render(scene, camera);
  let from: Texture = picture.texture;
  steps.forEach(([a, b], i) => {
    const u = blurred.uniforms;
    u.threshold!.value = i === 0 ? 0.5 : 0;
    u.map!.value = from; u.step!.value.set(1 / a.width, 0); pass(blurred, b);
    u.threshold!.value = 0;
    u.map!.value = b.texture; u.step!.value.set(0, 1 / a.height); pass(blurred, a);
    from = a.texture;
  });
  pass(finished, null);
}

const skyTime = { value: 0 };
function surroundings(scene: Scene): void {
  const sky = new Mesh(new SphereGeometry(100, 40, 24), new ShaderMaterial({ side: BackSide, depthWrite: false, depthTest: false, uniforms: { uTime: skyTime }, ...backdrop }));
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  const points: number[] = [];
  for (const [radius, z, lean] of [[13.5, -10, 0.1], [13.9, -10, 0.1], [17, -11, 0.32], [10.4, -9, -0.2]] as const) {
    for (let i = 0; i < 160; i++) for (const a of [i, i + 1].map((n) => (n / 160) * Math.PI * 2)) {
      points.push(Math.cos(a) * radius, 6 + Math.sin(a) * radius * Math.cos(lean), z + Math.sin(a) * radius * Math.sin(lean));
    }
  }
  const circles = new BufferGeometry().setAttribute('position', new BufferAttribute(Float32Array.from(points), 3));
  scene.add(sky, new LineSegments(circles, new LineBasicMaterial({ color: '#e2b26a', transparent: true, opacity: 0.34, blending: AdditiveBlending, depthWrite: false })));
}

const shows = await Promise.all(names.map(async (name, index) => {
  // Before anything is awaited, so the bosses stand in the order that was asked.
  const canvas = document.body.appendChild(document.createElement('canvas'));
  const scene = new Scene();
  surroundings(scene);
  const figure: BossFigure = createBossFigure(name, await loadBossModel(name));
  figure.setFocus(number('focus', 0));
  figure.setGone(number('gone', 0));
  scene.add(figure.group);
  canvas.width = WIDTH * scale;
  canvas.height = HEIGHT * scale;
  const hydra = name === 'eight-headed';
  const camera = new PerspectiveCamera(34, WIDTH / HEIGHT, 1, 160);
  const distance = (hydra ? 9.4 * 0.84 : 5.6 * 1.04) / (Math.tan((17 * Math.PI) / 180) * camera.aspect);
  return {
    render(time: number, angle: number): void {
      camera.position.set(Math.sin(angle) * distance, 2.6, Math.cos(angle) * distance);
      camera.lookAt(0, hydra ? 4.4 : 4.75, 0);
      figure.update(time);
      if (query.has('motion') || query.has('stance') || query.has('gathering')) figure.act(doing(moments?.[index]), time, 1);
      skyTime.value = time;
      draw(scene, camera);
      canvas.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
    },
  };
}));

const frame = (time: number): void => {
  for (const show of shows) show.render(time, number('angle', 0) + Math.sin(time * 0.13) * 0.09);
};
frame(number('time', 4));
document.body.dataset.ready = 'yes';
if (!query.has('still')) {
  const loop = (ms: number): void => { frame(ms / 1000); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
