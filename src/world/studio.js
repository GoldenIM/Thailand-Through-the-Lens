import Sculptor from './sculptor.js?worker&inline';
import { bakery } from './sculpt.js';
import { JOBS } from './figures.js';

// Sculpt the figures in parallel while the page keeps working. Whatever a worker cannot deliver is made later on the main thread.
export function sculptAhead() {
  const queue = JOBS.map((_, i) => i), n = Math.min(queue.length, Math.max(1, (navigator.hardwareConcurrency || 4) - 1));
  const run = () => new Promise((done) => {
    let w; try { w = new Sculptor(); } catch { return done(); }
    const next = () => { if (!queue.length) { w.terminate(); return done(); } w.postMessage(queue.shift()); };
    w.onmessage = ({ data }) => { bakery.put(data); next(); }; w.onerror = () => { w.terminate(); done(); }; next();
  });
  return Promise.all(Array.from({ length: n }, run));
}
