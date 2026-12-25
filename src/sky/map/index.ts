/** The map of the sky. Runs everywhere, also in a worker and in Node: no DOM and no Three.js. */
export { DEFAULT_RINGS, generateSky, HEART, regionAngle, type SkyInput } from './generate.ts';
export { createGraph, visibleSky, type LitStars, type SkyGraph } from './graph.ts';
