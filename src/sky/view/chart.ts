import { CanvasTexture, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { REGION_IDS, type RegionId } from '../../contracts/index.ts';
import { regionAngle } from '../map/index.ts';
import { GOLD, REGION_COLORS } from '../palette.ts';
import { LIGHT } from '../stage/finish.ts';
import { drawingLines } from './drawings.ts';
import { lineGeometry, lineMaterial, type Line, type Point, type SkyUniforms } from './lines.ts';

const TAU = Math.PI * 2;
const arc = (radius: number, from: number, to: number, x = 0, y = 0): Point[] => {
  const steps = Math.max(2, Math.ceil(((to - from) / TAU) * 220));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / steps;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius] as const;
  });
};
const tick = (angle: number, from: number, to: number): Point[] =>
  [[Math.cos(angle) * from, Math.sin(angle) * from], [Math.cos(angle) * to, Math.sin(angle) * to]];

/** How much larger the band around the chart is than around the first sky. */
export const bandScale = (radius: number) => Math.max(1, radius / 9.6);

/** The paper of the old sky chart: gold circles, degrees, names and the six drawings. */
export class Chart {
  readonly group = new Group();
  private readonly ring = new Group();
  private readonly materials: { dispose(): void }[] = [];
  private readonly shares = new Map<RegionId, { value: number }>();
  private readonly names = new Map<RegionId, MeshBasicMaterial>();

  /** The band around the chart grows along with a larger sky, so its names stay readable. */
  private readonly band: number;

  constructor(private readonly radius: number, uniforms: SkyUniforms) {
    const band = this.band = bandScale(radius);
    const gold = (strength: number) => new Color(GOLD).multiplyScalar(strength);
    const R = radius;
    const still: Line[] = [
      { points: arc(R, 0, TAU), color: gold(0.62), width: 0.045 * band },
      { points: arc(R + 0.72 * band, 0, TAU), color: gold(0.42), width: 0.03 * band },
      { points: arc(R + 0.84 * band, 0, TAU), color: gold(0.2), width: 0.02 * band },
      { points: arc(R * 0.62, 0, TAU), color: gold(0.13), width: 0.02 * band },
      { points: arc(R * 0.29, 0, TAU), color: gold(0.17), width: 0.02 * band },
      // The path of the sun, off centre like on a real chart.
      { points: arc(R * 0.73, 0, TAU, R * 0.19, R * 0.12), color: gold(0.12), width: 0.02 * band },
    ];
    // The borders between the regions.
    for (const region of REGION_IDS) {
      const border = regionAngle(region) + TAU / 12;
      for (let from = R * 0.32; from < R - 0.3; from += 0.34) {
        still.push({ points: tick(border, from, from + 0.17), color: gold(0.15), width: 0.018 * band });
      }
      still.push({ points: tick(border, R, R + 0.72 * band), color: gold(0.5), width: 0.035 * band });
    }
    const turning: Line[] = [];
    for (let i = 0; i < 180; i++) {
      const size = (i % 15 === 0 ? 0.32 : i % 5 === 0 ? 0.2 : 0.11) * band;
      turning.push({ points: tick((i / 180) * TAU, R + 0.84 * band, R + 0.84 * band + size), color: gold(i % 15 ? 0.36 : 0.6), width: 0.022 * band });
    }
    for (const [from, to, r] of [[0.3, 1.5, 1.34], [2.3, 2.9, 1.42], [3.7, 5.1, 1.34], [5.5, 5.9, 1.42]] as const) {
      turning.push({ points: arc(R + r * band, from, to), color: gold(0.3), width: 0.022 * band });
    }
    const add = (lines: Line[], to: Group) => {
      const material = lineMaterial(uniforms);
      this.materials.push(material);
      const mesh = new Mesh(lineGeometry(lines, -0.05), material);
      mesh.frustumCulled = false;
      mesh.renderOrder = 0;
      to.add(mesh);
    };
    add(still, this.group);
    add(turning, this.ring);
    this.group.add(this.ring);

    for (const region of REGION_IDS) {
      const share = { value: 0 };
      this.shares.set(region, share);
      const material = lineMaterial(
        { ...uniforms, share },
        '(.19+.30*share)*(.72+.28*sin(along*1.4-time*.5+at.x))',
      );
      this.materials.push(material);
      const angle = regionAngle(region);
      const middle = [Math.cos(angle) * R * 0.66, Math.sin(angle) * R * 0.66] as const;
      const mesh = new Mesh(lineGeometry(drawingLines(region, middle, R * 0.68, new Color(REGION_COLORS[region]), 0.05 * band)), material);
      mesh.position.z = -0.9;
      mesh.renderOrder = -2;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
  }

  /** How strongly the drawing of a region glows, 0 to 1. */
  setShare(region: RegionId, share: number, shown: number) {
    this.shares.get(region)!.value = share;
    this.names.get(region)?.color.setScalar((0.55 + 0.75 * share) * shown);
  }

  /** Letters the names on the ring. */
  setNames(names: Readonly<Record<RegionId, string>>, font: string) {
    for (const region of REGION_IDS) {
      const text = names[region].toLocaleUpperCase('nl');
      const canvas = document.createElement('canvas');
      const pen = canvas.getContext('2d');
      if (!pen) return;
      const letter = 72;
      const style = () => {
        pen.font = `600 ${letter}px ${font}`;
        pen.letterSpacing = `${letter * 0.22}px`;
      };
      style();
      canvas.width = Math.ceil(pen.measureText(text).width) + 8;
      canvas.height = 96;
      style();
      pen.fillStyle = REGION_COLORS[region];
      pen.textBaseline = 'middle';
      pen.fillText(text, 4, 52);
      const map = new CanvasTexture(canvas);
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 4;
      const height = 0.72 * this.band;
      const width = (canvas.width / canvas.height) * height;
      const middle = this.radius + 0.36 * this.band;
      // Next to the middle of the region, where the stars of a boss leave the chart.
      const angle = regionAngle(region) - (0.13 + width / 2 / middle);
      const below = Math.sin(angle) < -0.05;
      const sheet = new PlaneGeometry(1, 1, 32, 1);
      const place = sheet.getAttribute('position');
      const bent: number[] = [];
      for (let i = 0; i < place.count; i++) {
        const [x, y] = [place.getX(i) * width, place.getY(i) * height];
        const turn = below ? angle + x / middle : angle - x / middle;
        const r = below ? middle - y : middle + y;
        bent.push(Math.cos(turn) * r, Math.sin(turn) * r, 0);
      }
      sheet.setAttribute('position', new Float32BufferAttribute(bent, 3));
      const material = new MeshBasicMaterial({ ...LIGHT, map, side: 2 });
      const mesh = new Mesh(sheet, material);
      mesh.renderOrder = 1;
      this.names.set(region, material);
      this.materials.push(material, map);
      this.group.add(mesh);
    }
  }

  update(time: number) {
    this.ring.rotation.z = time * 0.004;
  }

  dispose() {
    for (const material of this.materials) material.dispose();
    this.group.traverse((object) => {
      if (object instanceof Mesh) object.geometry.dispose();
    });
  }
}
