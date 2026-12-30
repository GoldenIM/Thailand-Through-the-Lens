// Touch controls: a floating stick on the left, looking on the right, and buttons that send the same commands as the keyboard.
const svg = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  book: svg('<path d="M5 4.5A1.5 1.5 0 0 1 6.500 3H19v15H6.500A1.500 1.500 0 0 0 5 19.500zM5 19.500A1.500 1.500 0 0 0 6.500 21H19v-3M9 7.500h6M9 11h4"/>'),
  rotate: svg('<rect x="7" y="2.500" width="7.500" height="13" rx="1.500"/><path d="M17.500 8a6 6 0 0 1 1 9l-2.500 2.500M16 16v3.500h3.500M3 15v4.500A1.500 1.500 0 0 0 4.500 21H12"/>'),
  jump: svg('<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>'), up: svg('<path d="M12 20V5M6 11l6-6 6 6"/>'), down: svg('<path d="M12 4v15M6 13l6 6 6-6"/>'),
  camera: svg('<path d="M4 8h3.500l1.500-2.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13.200" r="3.400"/>'), lower: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  drone: svg('<rect x="9" y="10" width="6" height="4" rx="1.200"/><path d="M9 11L5.500 8M15 11l3.500-3M9 13l-3.500 3M15 13l3.500 3"/><circle cx="5" cy="7" r="2.200"/><circle cx="19" cy="7" r="2.200"/><circle cx="5" cy="17" r="2.200"/><circle cx="19" cy="17" r="2.200"/>'),
  scan: svg('<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16"/>'), run: svg('<circle cx="14.500" cy="4.500" r="1.700"/><path d="M8 9l4-2 3 3 3 .5M12 7l-1.500 6 3.500 2.500V21M10.500 13L8.500 17 5 18"/>'),
  time: svg('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400"/>'),
  pause: svg('<path d="M9 5v14M15 5v14"/>'), view: svg('<path d="M20.300 10A8.600 8.600 0 0 0 5 7M4.600 3.300V7.300H8.600M3.700 14A8.600 8.600 0 0 0 19 17M19.400 20.700V16.700H15.400"/><rect x="7.600" y="9.600" width="5.800" height="4.800" rx="1"/><path d="M13.400 11.600l2.800-1.500v3.800l-2.800-1.500"/>'), // camera with turning arrows: swap the drone's view
};
const b = (k, icon, label, cls = '') => `<button data-k="${k}" class="${cls}" aria-label="${label}">${ICON[icon] || ''}</button>`;
export const touchHTML = `<div id="touch" class="hide" data-mode="walk"><div class="stick"><i></i></div>
  <div class="tools">${b('KeyQ', 'view', 'สลับมุมมองโดรน', 'd')}${b('KeyT', 'time', 'เปลี่ยนช่วงเวลา', 'w d')}${b('Pause', 'pause', 'หยุดพัก', 'w d c')}</div>
  <div class="act">${b('KeyV', 'drone', 'โดรน', 'w d v')}${b('KeyF', 'camera', 'ยกกล้อง', 'w d f')}${b('Run', 'run', 'วิ่ง', 'w r')}${b('Space', 'jump', 'กระโดด', 'w main')}${b('Space', 'up', 'บินขึ้น', 'd r')}${b('KeyC', 'down', 'บินลง', 'd main')}${b('KeyF', 'lower', 'ลดกล้อง', 'c f')}${b('KeyE', 'scan', 'สแกน', 'c r')}${b('Shoot', '', 'กดชัตเตอร์', 'c main shut')}</div></div>`;

export function bindTouch({ canvas, player, playing, command, zoom, raised }) {
  const root = document.querySelector('#touch'), base = root.querySelector('.stick'), knob = base.firstChild, live = new Map(), R = 52; let gap = 0;
  const looks = () => [...live.values()].filter((p) => p.kind === 'look'), span = () => { const [a, c] = looks(); return Math.hypot(a.x - c.x, a.y - c.y); };
  const rest = () => { player.stick.x = player.stick.y = 0; player.stick.run = false; knob.style.transform = ''; base.classList.remove('on', 'run'); base.style.left = base.style.top = ''; };
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); // no imitation mouse events, no page gestures
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (!playing()) return; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    const stick = e.clientX < innerWidth * 0.4 && ![...live.values()].some((p) => p.kind === 'stick'); live.set(e.pointerId, { kind: stick ? 'stick' : 'look', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
    if (stick) { base.classList.add('on'); base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; } else { player.holding = !raised(); if (looks().length === 2) gap = span(); }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = live.get(e.pointerId); if (!p) return; if (!playing()) return void end(e); const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (p.kind === 'stick') {
      let x = p.x - p.x0, y = p.y - p.y0; const l = Math.hypot(x, y), k = l > R ? R / l : 1; x *= k; y *= k; knob.style.transform = `translate(${x}px, ${y}px)`;
      const dead = l < 7 ? 0 : 1; player.stick.x = x / R * dead; player.stick.y = -y / R * dead; player.stick.run = l > R * 1.25 && y < 0; base.classList.toggle('run', player.stick.run);
    } else if (looks().length === 2) { const g = span(); if (gap > 0 && g > 0) zoom(gap / g); gap = g; } else player.look(dx * 2.6, dy * 2.6);
  });
  const end = (e) => { const p = live.get(e.pointerId); if (!p) return; live.delete(e.pointerId); if (p.kind === 'stick') rest(); if (!looks().length) player.holding = false; };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, end);
  root.querySelectorAll('[data-k]').forEach((q) => {
    const code = q.dataset.k; q.addEventListener('contextmenu', (e) => e.preventDefault());
    if (code !== 'Space' && code !== 'KeyC') return void (q.onclick = () => { if (playing()) command(code); });
    q.addEventListener('pointerdown', (e) => { if (!playing()) return; e.preventDefault(); try { q.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } player.keys.add(code); command(code); q.classList.add('on'); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) q.addEventListener(t, () => { player.keys.delete(code); q.classList.remove('on'); });
  });
}
