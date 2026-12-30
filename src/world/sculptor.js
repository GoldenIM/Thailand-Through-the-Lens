// Worker: sculpts shapes or paints pictures, one job after another, and hands the finished data back.
import { bakery } from './sculpt.js';
import { JOBS } from './figures.js';
import { paint } from './textures.js';
import { Q } from '../core/quality.js';

onmessage = ({ data: { loc, i, paint: name, args, lite } }) => {
  Q.lite = lite;
  if (name) { let r = null; try { r = paint(name, args); } catch { /* no canvas in workers here: the page paints it */ } return postMessage(r, r ? Object.values(r).map((x) => x.data.buffer) : []); }
  bakery.log = []; JOBS[loc][i](); const list = bakery.log; bakery.log = null; postMessage(list, list.flatMap(([, a]) => Object.values(a).map((x) => x.buffer)));
};
