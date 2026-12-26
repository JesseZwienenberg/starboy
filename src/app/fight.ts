/**
 * Entry point of the fight proof on `/gevecht/`, see docs/GEVECHT.md. It has its own
 * build and never opens the save of the game that is live.
 */
import { createStage } from '../sky/index.ts';

createStage(document.querySelector<HTMLCanvasElement>('#sky')!);
