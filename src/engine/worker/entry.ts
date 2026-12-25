/** What runs inside the worker. */
import type { Request } from './messages.ts';
import { answer } from './perform.ts';

self.addEventListener('message', (event: MessageEvent<Request>) => self.postMessage(answer(event.data)));
