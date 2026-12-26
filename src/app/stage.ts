import { texts } from '../content/index.ts';
import { createStage } from '../sky/index.ts';

/** A phone without WebGL cannot draw the sky. Say so, instead of staying dark. */
export function openStage(host: HTMLElement) {
  try {
    return createStage(document.querySelector<HTMLCanvasElement>('#sky')!);
  } catch (error) {
    host.className = 'starboy';
    const message = document.createElement('p');
    message.className = 'trouble';
    message.setAttribute('role', 'alert');
    message.textContent = texts.ui['trouble.noPicture'] ?? '';
    host.append(message);
    throw error;
  }
}
