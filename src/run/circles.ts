import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, LineBasicMaterial, LineSegments } from 'three';
import { GOLD } from '../sky/palette.ts';

/** The gold circles of an old star chart behind the boss. They turn one notch at every phase. */
export function createCircles(): LineSegments<BufferGeometry, LineBasicMaterial> {
  const points: number[] = [];
  const line = (a: number, r: number, b: number, s: number): void => {
    points.push(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(b) * s, Math.sin(b) * s, 0);
  };
  const full = Math.PI * 2;
  for (const radius of [6.4, 9.6, 9.9, 13.2]) for (let i = 0; i < 180; i++) line((i / 180) * full, radius, ((i + 1) / 180) * full, radius);
  for (let i = 0; i < 144; i++) {
    const a = (i / 144) * full;
    line(a, 9.9, a, i % 12 === 0 ? 10.6 : i % 6 === 0 ? 10.3 : 10.1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  const circles = new LineSegments(geometry, new LineBasicMaterial({
    color: new Color(GOLD), transparent: true, opacity: 0.26, blending: AdditiveBlending, depthWrite: false,
  }));
  circles.frustumCulled = false;
  return circles;
}
