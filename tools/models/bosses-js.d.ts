declare module '*/bosses.js' {
  interface ReferenceBoss { lo: number[]; hi: number[]; p: string; i: string; k: string; eyes: number[][] }
  const bosses: Record<'tennis' | 'hydra', ReferenceBoss>;
  export default bosses;
}
