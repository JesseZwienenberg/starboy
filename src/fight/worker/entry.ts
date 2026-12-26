/** What runs inside the worker. */
import { answer, type Request } from './perform.ts';

self.addEventListener('message', (event: MessageEvent<Request>) => self.postMessage(answer(event.data)));
