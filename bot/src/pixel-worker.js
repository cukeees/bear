// Draws one moving picture in its own thread, so music keeps playing smoothly meanwhile.
import { parentPort, workerData as d } from 'node:worker_threads';
import { make } from './pixel.js';
parentPort.postMessage(make(d.name, d.words, d.face));
