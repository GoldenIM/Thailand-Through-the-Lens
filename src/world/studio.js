import Sculptor from './sculptor.js?worker&inline';
import { bakery } from './sculpt.js';
import { JOBS } from './figures.js';
import { Q } from '../core/quality.js';

// A small crew of workers sculpts figures and paints pictures while the page keeps working. A job nobody can do resolves to nothing, and the page does it itself.
export const crew = {
  size: Math.min(8, Math.max(1, (navigator.hardwareConcurrency || 4) - 1), Q.lite ? 5 : 8), queue: [], free: [], all: 0, broken: false,
  ask(job, first) { return new Promise((done) => { this.queue[first ? 'unshift' : 'push']({ job, done }); this.go(); }); },
  go() {
    while (this.queue.length) {
      if (this.broken) { this.queue.shift().done(null); continue; }
      const w = this.free.pop() || (this.all < this.size && this.hire()); if (!w) return;
      const { job, done } = this.queue.shift(); w.onmessage = ({ data }) => { this.free.push(w); done(data); this.go(); };
      w.onerror = () => { w.terminate(); this.all--; done(null); if (!this.worked) this.broken = true; this.go(); }; w.postMessage({ ...job, lite: Q.lite });
    }
    clearTimeout(this.home); this.home = setTimeout(() => { if (this.queue.length || this.free.length < this.all) return; for (const w of this.free) w.terminate(); this.free = []; this.all = 0; }, 8000); // nothing left to do
  },
  hire() { try { const w = new Sculptor(); this.all++; return w; } catch { this.broken = true; return null; } },
};
export const sculptAhead = (loc) => Promise.all(JOBS[loc].map((_, i) => crew.ask({ loc, i }).then((list) => { if (list) { crew.worked = true; bakery.put(list); } })));
