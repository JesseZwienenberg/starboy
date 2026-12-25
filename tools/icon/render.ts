/** Draws the app icons: `node tools/icon/render.ts`. A star with a ray for each region, inside a gold ring. */
import { chromium } from '@playwright/test';
import { join } from 'node:path';
import { REGION_IDS } from '../../src/contracts/vocabulary.ts';
import { GOLD, REGION_COLORS } from '../../src/sky/palette.ts';

const ray = (length: number, width: number) =>
  `M0 0 Q${width} ${-length * 0.16} 0 ${-length} Q${-width} ${-length * 0.16} 0 0Z`;

/** `room` is the share of the picture that is always visible; Android may cut the rest off. */
function icon(room: number): string {
  const rays = REGION_IDS.map((region, i) => `
    <g transform="rotate(${i * 60})">
      <path d="${ray(172, 40)}" fill="${REGION_COLORS[region]}" filter="url(#wide)" opacity=".75"/>
      <path d="${ray(168, 34)}" fill="${REGION_COLORS[region]}"/>
      <path d="${ray(120, 15)}" fill="#fff" opacity=".8"/>
    </g>
    <path transform="rotate(${i * 60 + 30})" d="${ray(74, 18)}" fill="#dfe6ff" opacity=".85"/>
    <circle transform="rotate(${i * 60})" cy="-206" r="7" fill="${REGION_COLORS[region]}"/>`).join('');
  const marks = Array.from({ length: 72 }, (_, i) =>
    `<path transform="rotate(${i * 5})" d="M0 -${i % 6 === 0 ? 190 : 197}V-201" stroke="${GOLD}" stroke-width="1.6" opacity=".7"/>`).join('');
  const dust = Array.from({ length: 70 }, (_, i) => {
    const angle = i * 2.39996;
    const far = 60 + 26 * Math.sqrt(i * 1.35 + 3);
    return `<circle cx="${Math.cos(angle) * far}" cy="${Math.sin(angle) * far}" r="${0.8 + (i * 7 % 5) * 0.4}" fill="#cfd8ff" opacity="${0.25 + (i * 3 % 5) * 0.12}"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-256 -256 512 512" width="512" height="512">
    <defs>
      <radialGradient id="night"><stop offset="0" stop-color="#3a2f78"/><stop offset=".5" stop-color="#1a1a45"/><stop offset="1" stop-color="#0a0c18"/></radialGradient>
      <radialGradient id="heart"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#fff6de"/><stop offset="1" stop-color="#ffdf9a" stop-opacity="0"/></radialGradient>
      <filter id="wide" x="-2" y="-1" width="5" height="3"><feGaussianBlur stdDeviation="16"/></filter>
    </defs>
    <rect x="-256" y="-256" width="512" height="512" fill="#0a0c18"/>
    <circle r="330" fill="url(#night)"/>
    ${dust}
    <g transform="scale(${room})">
      <circle r="206" fill="none" stroke="${GOLD}" stroke-width="3"/>${marks}
      ${rays}
      <circle r="62" fill="url(#heart)"/>
    </g></svg>`;
}

const browser = await chromium.launch();
for (const [name, size, room] of [['icon-192', 192, 1.08], ['icon-512', 512, 1.08], ['maskable-512', 512, 0.88]] as const) {
  const page = await browser.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: size / 512 });
  await page.setContent(`<style>body{margin:0}svg{display:block}</style>${icon(room)}`);
  await page.screenshot({ path: join(import.meta.dirname, `../../public/icons/${name}.png`) });
}
await browser.close();
