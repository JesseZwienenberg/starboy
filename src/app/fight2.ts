/**
 * Entry point of the second fight proof on `/gevecht2/`, see "Tweede proef" in
 * docs/GEVECHT.md. For now only the sky: the parts come in as they reach main.
 */
import { openStage } from './stage.ts';

openStage(document.querySelector<HTMLElement>('#app')!);
