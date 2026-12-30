// Worker: sculpts one group of figures and hands the finished meshes back.
import { bakery } from './sculpt.js';
import { JOBS } from './figures.js';

onmessage = ({ data }) => {
  bakery.log = []; JOBS[data]();
  const list = bakery.log; bakery.log = null; postMessage(list);
};
