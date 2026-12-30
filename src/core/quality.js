// What this device should be asked to do. Phones and tablets get touch controls and a lighter build of the same scene.
// ?touch or ?lite in the address switches either on for testing on a computer.
const page = typeof window !== 'undefined', has = (k) => page && new URLSearchParams(location.search).has(k);
const touch = has('touch') || (page && navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches);
export const Q = { touch, lite: touch || has('lite') }; // workers are told by the page
// Sculpting resolution: small shapes are already coarse enough.
export const grain = (res) => (Q.lite && res > 40 ? Math.round(res * 0.56) : res);

// Work that can pause. Builders are generators that yield between pieces; while someone is playing only a few milliseconds go into each frame.
export async function paced(work, gentle = () => false) {
  for (;;) {
    const t = performance.now(), soft = gentle(); let r;
    do r = work.next(); while (!r.done && performance.now() - t < (soft ? 5 : 90));
    if (r.done) return r.value;
    await new Promise((ok) => (soft && !document.hidden ? requestAnimationFrame(() => setTimeout(ok)) : setTimeout(ok)));
  }
}
