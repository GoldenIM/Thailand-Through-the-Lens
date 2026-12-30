import '@fontsource/sarabun/400.css'; import '@fontsource/sarabun/600.css'; import '@fontsource/sarabun/700.css'; import '@fontsource/chonburi/400.css';
import './ui/style.css';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { Engine, LIGHTS } from './core/engine.js';
import { Player } from './core/player.js';
import { findTarget, subjectsInFrame } from './core/scan.js';
import { store } from './core/store.js';
import { initAudio, hush, sfx } from './core/audio.js';
import { Panels, stats } from './ui/panels.js';
import { touchHTML, bindTouch, ICON } from './ui/touch.js';
import { LOCATIONS, byId } from './data/discoveries.js';
import { buildWatArun } from './world/watArun.js';
import { buildWatPhraKaew } from './world/watPhraKaew.js';
import { droneModel } from './world/drone.js';
import { Q, paced } from './core/quality.js';
import { sculptAhead } from './world/studio.js';
import { painted, upload } from './world/painter.js';
import { buildRiverside } from './world/riverside.js';
import { flightSpots, Departure, Crossing, routeStart } from './core/flight.js';
import { nearest, toMap, between } from './core/atlas.js';

const BUILD = { arun: buildWatArun, kaew: buildWatPhraKaew }, PHOTO = [1620, 1080], ASPECT = 1.5;
const $ = (s) => document.querySelector(s), ui = $('#ui'), canvas = $('#view');
ui.innerHTML = `
<div id="hud" class="hide">
  <div id="vf" class="hide"><b class="c"></b><b class="c"></b><b class="c"></b><b class="c"></b><div class="grid"></div><div class="hor"></div><div class="edu hide">เขตงดถ่ายภาพ ใช้ Educational Scan</div><div class="read"><span id="focal"></span><span id="tilt"></span><span id="alt"></span></div></div>
  <div id="target" class="hide"><div class="prog"></div><div class="lab"></div></div>
  <div id="labels"></div>
  <div class="tl"><div class="disp" id="place"></div><small id="sub"></small></div>
  <div class="foot"><button id="drop" aria-haspopup="dialog" aria-expanded="false"><span>เลือกจุดบิน</span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button><div class="pick"><div class="ph"><b>เลือกจุดบิน</b><button id="dropx" aria-label="ปิด"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div id="spots"></div></div><div class="keys" id="keys"></div></div><div id="print"></div><div id="flash"></div>
</div>
<div id="pause" class="hide"><h2>หยุดพัก</h2><button class="btn" data-g="go">เล่นต่อ</button><button class="btn quiet" data-g="journal">สมุดบันทึก</button><button class="btn quiet" data-g="help">วิธีเล่น</button><button class="btn quiet" data-g="menu">เปลี่ยนสถานที่</button></div>
<button id="side" class="hide" aria-label="สมุดบันทึก">${ICON.book}<kbd>J</kbd></button>${touchHTML}
<div id="load"><div class="disp" style="font-size:26px"></div><div class="bar"><i></i></div></div><div id="menu" class="hide"></div><div id="toast" role="status"></div>
<div id="veil"><div class="disp"></div></div>
<div id="rotate"><div>${ICON.rotate}<div class="disp">หมุนเครื่องเป็นแนวนอน</div><p>เกมนี้เล่นในแนวนอน ถ้าหมุนแล้วจอไม่เปลี่ยน ให้ปลดล็อกการหมุนหน้าจอก่อน</p><button class="btn">เปิดเต็มจอแนวนอน</button></div></div>`;
document.documentElement.classList.toggle('touch', Q.touch); const say = (pc, touch) => (Q.touch ? touch : pc);

const engine = new Engine(canvas), player = new Player(engine.camera), worlds = {};
const G = { state: 'menu', loc: null, raised: false, grid: true, light: 'day', target: null, scan: null, last: null, names: true, tour: false, travel: null };
const drone = droneModel(); engine.scene.add(drone); let spots = [], tags = [];
try { player.fpv = localStorage.getItem('ttl-drone-view') === 'fpv'; } catch { /* storage blocked */ }
const panels = new Panels(ui, { opened() { player.keys.clear(); unlock(); }, closed() { if (G.state === 'play') lock(); else menu(); } });
const show = (s, on) => $(s).classList.toggle('hide', !on);
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
let toastT; const toast = (t, ms = 2600) => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); };

/* ---------- loading ---------- */
// The title shows at once. The river and one temple are built behind it; the second temple follows in small slices, or on phones only when someone goes there.
const jobs = {}, built = {}; let river, urgent = null, shown = false, first = 'arun', left = 0;
const gentle = () => shown && !urgent, bar = (p, s) => { const L = $('#load'); L.querySelector('i').style.width = p + '%'; if (s) L.querySelector('.disp').textContent = s; };
const step = { v: 0, up(to) { this.v += (to - this.v) * 0.04; bar(this.v); } };
function* counted(work, to) { for (;;) { const r = work.next(); if (r.done) return r.value; if (!gentle()) step.up(to); yield; } }
function need(loc) {
  return (jobs[loc] ||= (async () => {
    left++; engine.busy = true; const figures = (built[loc] ||= sculptAhead(loc)); await base; await figures; const w = await paced(counted(BUILD[loc](engine), 92), gentle), q = new THREE.Sphere();
    w.bvh = new MeshBVH(w.collider); w.envClear = (p, r) => { toMap(loc, p, q.center); q.radius = r; return !river.bvh.intersectsSphere(q); };
    await wait(0); engine.add(w); await painted(); await paced(upload(engine.renderer), gentle); if (shown && !urgent) { await paced(engine.warm(w), gentle); await engine.compile(w); }
    worlds[loc] = w; engine.busy = --left > 0; return w;
  })());
}
let base; async function boot() {
  built[first] = sculptAhead(first); await wait(0);
  base = paced(counted(buildRiverside(engine), 55), gentle).then((r) => { river = player.river = r; engine.adopt(r); });
  await base; const loc = first; await need(loc); if (!G.loc) goTo(loc); engine.follow(engine.camera.position); await engine.compile({ group: engine.scene }); bar(100); shown = true; 
  if (!urgent) veilOff(); if (!Q.lite) { await wait(1200); need(elsewhere()[0]); }
}
function veilOff() { const L = $('#load'); L.style.opacity = 0; setTimeout(() => { if (!urgent) L.classList.add('hide'); L.classList.remove('front'); }, 600); }
function goTo(loc) {
  if (G.loc === loc) return; G.loc = loc; engine.setWorld(worlds[loc]); player.setWorld(worlds[loc]); G.light = loc === 'arun' ? 'dawn' : 'day'; engine.setLight(G.light);
}

/* ---------- menu ---------- */
function menu() {
  G.state = 'menu'; G.travel = null; $('#veil').classList.remove('on'); sfx.drone(0); raise(false); show('#hud', false); show('#pause', false); show('#side', false); show('#touch', false); show('#menu', true); unlock();
  $('#menu').innerHTML = `<div class="col"><h1>Thailand<br>Through the Lens</h1><p class="lead">เดินชมวัดไทยในฐานะช่างภาพ บินโดรน ถ่ายภาพ และสแกนเพื่อเรียนรู้เรื่องราวเบื้องหลัง</p>
    ${Object.entries(LOCATIONS).map(([k, l]) => `<button class="place" data-loc="${k}"><div class="disp n">${l.th}</div></button>`).join('')}
    <div class="row"><button data-j>สมุดบันทึก</button><button data-h>วิธีเล่น</button></div><p class="credit">ผังเมืองและแม่น้ำ <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> (ODbL)</p></div>`;
  $('#menu').querySelectorAll('[data-loc]').forEach((b) => (b.onclick = () => enter(b.dataset.loc)));
  $('#menu [data-j]').onclick = () => panels.journal(); $('#menu [data-h]').onclick = () => panels.help();
}
async function enter(loc) {
  initAudio(); if (Q.touch) fullscreen(); show('#menu', false);
  if (!worlds[loc] || !shown) { // not built yet: everything else waits for it
    G.state = 'wait'; urgent = loc; if (!built[loc] && !river) first = loc; const L = $('#load'); L.classList.remove('hide'); L.classList.add('front'); L.style.opacity = 1; if (shown) step.v = 30; bar(step.v, `กำลังเตรียม${LOCATIONS[loc].short}`);
    await Promise.all([need(loc), started]); bar(100); await wait(40);
  }
  goTo(loc); player.setWorld(engine.world); G.state = 'play'; panels.loc = loc; show('#hud', true); show('#side', true); show('#touch', Q.touch); setSpots(); hud();
  if (urgent) { urgent = null; engine.render(); veilOff(); } lock();
}
const upright = () => Q.touch && innerHeight > innerWidth;
async function fullscreen() { try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch { /* iPhone has neither; the rotate screen covers it */ } }
$('#rotate button').onclick = fullscreen; if (!document.documentElement.requestFullscreen) $('#rotate button').remove();
const turned = () => { $('#rotate').classList.toggle('on', upright()); player.keys.clear(); player.stick.x = player.stick.y = 0; }; addEventListener('resize', turned); turned();
document.addEventListener('visibilitychange', () => { hush(document.hidden); if (document.hidden) player.keys.clear(); });

/* ---------- input ---------- */
let locked = false, drag = null, fails = 0; // after a few refusals the mouse is used by dragging instead
function lock() { show('#pause', false); if (Q.touch) return; canvas.focus(); try { const p = canvas.requestPointerLock(); p?.catch?.(() => fails++); } catch { fails++; } }
function unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
const playing = () => G.state === 'play' && !upright() && !panels.open && $('#pause').classList.contains('hide');
document.addEventListener('pointerlockchange', () => {
  const was = locked; locked = document.pointerLockElement === canvas; if (locked) fails = 0;
  if (was && !locked && G.state === 'play' && !panels.open) pause();
});
function pause() { player.keys.clear(); player.holding = false; show('#pause', true); }
$('#side').onclick = () => { if (panels.open) return; show('#pause', false); $('#side').blur(); panels.journal('guide'); };
$('#pause').onclick = (e) => { const g = e.target.dataset.g; if (g === 'go') lock(); if (g === 'menu') menu(); if (g === 'journal' || g === 'help') { show('#pause', false); panels[g](); } };
canvas.addEventListener('mousedown', (e) => {
  if (Q.touch || !playing()) return; if (e.button === 2) return raise(!G.raised);
  if (e.button !== 0) return; player.holding = !G.raised; if (locked) return void (G.raised ? shoot() : player.mode === 'walk' && Math.hypot(player.vel.x, player.vel.z) > 0.5 && player.press('Space')); drag = { x: e.clientX, y: e.clientY, m: 0 }; // a locked click jumps while moving: it never clashes with the keys
});
addEventListener('mousemove', (e) => {
  if (Q.touch || !playing()) return; if (locked) return player.look(e.movementX, e.movementY);
  if (drag) { player.look((drag.x - e.clientX) * -1.6, (drag.y - e.clientY) * -1.6); drag.m += Math.abs(drag.x - e.clientX) + Math.abs(drag.y - e.clientY); drag.x = e.clientX; drag.y = e.clientY; }
});
addEventListener('mouseup', () => { player.holding = false; if (drag && drag.m < 5 && playing()) { if (G.raised) shoot(); else if (fails < 4) lock(); } drag = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
const zoom = (k) => { if (playing()) player.fovTarget = THREE.MathUtils.clamp(player.fovTarget * k, G.raised ? 7 : 40, G.raised ? 88 : 75); };
addEventListener('wheel', (e) => zoom(Math.exp(e.deltaY * 0.0011)), { passive: true });
addEventListener('blur', () => player.keys.clear());
addEventListener('keyup', (e) => { player.keys.delete(e.code); if (e.key === 'Shift' && playing() && player.tapShift(false)) { toast(player.sprint ? 'เปิดวิ่ง แตะ Shift อีกครั้งเพื่อกลับไปเดิน' : 'กลับมาเดินแล้ว'); hud(); } });
addEventListener('keydown', (e) => {
  if (panels.open) { if (e.code === 'Escape' || e.code === 'KeyJ') panels.close(); return; }
  if (G.state !== 'play') return;
  if (e.code === 'Escape' && !locked) return $('#pause').classList.contains('hide') ? pause() : lock();
  if (!playing()) return;
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  player.keys.add(e.code); if (e.repeat) return; if (e.key === 'Shift') player.tapShift(true); command(e.code);
});
function command(code) { // one place for keys and touch buttons
  player.press(code); if (code === 'KeyE' && player.jumpKey(code)) return;
  const k = { KeyF: () => raise(!G.raised), KeyE: startScan, KeyJ: () => panels.journal('guide'), KeyH: () => panels.help(), KeyG: () => { G.grid = !G.grid; $('#vf .grid').classList.toggle('hide', !G.grid); },
    KeyT: () => { const l = Object.keys(LIGHTS); G.light = l[(l.indexOf(G.light) + 1) % l.length]; engine.setLight(G.light); toast(LIGHTS[G.light].th); },
    KeyQ: () => { if (player.mode !== 'drone' || G.raised) return; player.fpv = !player.fpv; try { localStorage.setItem('ttl-drone-view', player.fpv ? 'fpv' : 'chase'); } catch { /* storage blocked */ } sfx.soft(); toast(player.fpv ? 'มุมมองจากกล้องโดรน' : 'มุมมองตามหลังโดรน'); },
    Digit0: () => travel(elsewhere()[0]), KeyR: () => tour(), KeyN: () => { G.names = !G.names; toast(G.names ? 'แสดงป้ายชื่อสถานที่' : 'ซ่อนป้ายชื่อสถานที่'); }, KeyU: () => { const off = $('#hud').classList.toggle('bare'); toast(off ? 'ซ่อนข้อความบนจอ กด U เพื่อแสดงอีกครั้ง' : 'แสดงข้อความบนจอแล้ว'); },
    KeyV: () => { if (G.scan) return; G.tour = false; const r = player.toggleDrone(); if (r === 'indoors') return toast('ใช้โดรนได้เฉพาะพื้นที่กลางแจ้ง'); sfx.drone(r === 'drone' ? 0.035 : 0); sfx.soft(); toast(r === 'drone' ? say('โดรนขึ้นบินแล้ว กด Space ขึ้น กด C ลง', 'โดรนขึ้นบินแล้ว ใช้ปุ่มลูกศรเพื่อขึ้นหรือลง') : 'เรียกโดรนกลับแล้ว'); hud(); },
    KeyB: async () => { if (G.last) { G.last.fav = !G.last.fav; await store.write(G.last); toast(G.last.fav ? 'เพิ่มเป็นภาพโปรดแล้ว' : 'นำออกจากภาพโปรดแล้ว'); } },
    Delete: async () => { if (G.last) { const id = G.last.id; G.last = null; await store.remove(id); $('#print').classList.remove('on'); toast('ลบภาพล่าสุดแล้ว'); } }, Run: () => { player.sprint = !player.running; player.latch = false; hud(); }, Shoot: shoot, Pause: pause }[code];
  if (/^Digit[1-9]$/.test(code)) { G.tour = false; flyTo(+code[5] - 1); }
  k?.();
}
if (Q.touch) bindTouch({ canvas, player, playing, command, zoom, raised: () => G.raised });
player.onStep = () => sfx.step(); let warned = 0; player.onBlocked = () => { if (performance.now() - warned > 4000) { warned = performance.now(); toast('โดรนเข้าภายในอาคารไม่ได้'); } };

/* ---------- drone fly-overs ---------- */
// Touch screens list the destinations in a window at the centre, three at a time; the keyboard layout shows them all.
const drop = (on) => { $('#hud').classList.toggle('drop', on); $('#drop').setAttribute('aria-expanded', on); if (on) { const l = $('#spots'), c = l.querySelector('.on'); l.scrollTop = c ? c.offsetTop - l.offsetTop : 0; } };
$('#dropx').onclick = () => drop(false);
$('#drop').onclick = () => { if (playing()) drop(!$('#hud').classList.contains('drop')); };
canvas.addEventListener('pointerdown', () => drop(false));
function setSpots() {
  spots = flightSpots(engine.world, G.loc); G.tour = false;
  $('#spots').innerHTML = spots.map((s, i) => `<button data-i="${i}"><kbd>${i + 1}</kbd>${s.th}<small>${s.en}</small></button>`).join('') + '<button data-i="tour"><kbd>R</kbd>บินชมรอบวัด<small>วนชมทุกจุดเอง</small></button>' + elsewhere().map((l, i) => `<button data-to="${l}">${i ? '' : '<kbd>0</kbd>'}บินไป${LOCATIONS[l].short}<small>บินข้ามแม่น้ำเจ้าพระยา</small></button>`).join('');
  $('#spots').querySelectorAll('button').forEach((b) => (b.onclick = () => { b.blur(); drop(false); if (G.travel) return; if (b.dataset.to) travel(b.dataset.to); else if (b.dataset.i === 'tour') tour(); else { G.tour = false; flyTo(+b.dataset.i); } }));
  tags = [...spots, ...elsewhere().map((l) => ({ far: l, th: LOCATIONS[l].short, top: new THREE.Vector3(0, l === 'arun' ? 68 : 46, 0).applyMatrix4(between(l, G.loc)) }))]; $('#labels').innerHTML = tags.map((s) => `<div><b>${s.th}</b><i></i></div>`).join('');
}
function flyTo(i) {
  const s = spots[i]; if (!s || G.scan) return false;
  if (player.mode === 'walk') { if (player.toggleDrone() === 'indoors') { toast('ใช้โดรนได้เฉพาะพื้นที่กลางแจ้ง'); return false; } sfx.drone(0.035); }
  if (!player.flyTo(s)) { toast(`ตรงนี้ไม่มีทางบินโล่งไป${s.th} ลองบินสูงขึ้นก่อน`); hud(); return false; }
  G.spot = i; sfx.soft(); hud(); return true;
}
function tour() { if (G.tour) { G.tour = false; toast('หยุดบินชมรอบวัด โดรนยังวนอยู่ที่เดิม'); return hud(); } if (flyTo(0)) { G.tour = true; toast(say('บินชมรอบวัด กดปุ่มบินเพื่อควบคุมเอง', 'บินชมรอบวัด แตะคันบังคับเพื่อควบคุมเอง')); hud(); } }
const elsewhere = () => Object.keys(LOCATIONS).filter((l) => l !== G.loc);
// Fly from one temple to the other along the river. Any flight key takes over the controls at once.
function travel(loc) {
  if (!loc || G.travel || G.scan || busy) return; if (G.raised) raise(false); G.tour = false;
  if (player.mode === 'walk') { if (player.toggleDrone() === 'indoors') return toast('ใช้โดรนได้เฉพาะพื้นที่กลางแจ้ง'); sfx.drone(0.035); }
  const out = new Departure(player.bvh, engine.world, player.pos, routeStart(G.loc)); if (!out.ok) return toast('ตรงนี้ไม่มีทางบินโล่ง ลองบินสูงขึ้นก่อน');
  G.travel = { loc }; player.auto = out; hud(); sfx.soft(); need(loc); toast(say('บินข้ามแม่น้ำเจ้าพระยา คลิกซ้ายค้างแล้วลากเพื่อหมุนดูวิว กด Shift เพื่อเร่ง หรือ W A S D เพื่อบินเอง', 'บินข้ามแม่น้ำเจ้าพระยา ลากนิ้วบนจอเพื่อหมุนดูวิว แตะคันบังคับเพื่อบินเอง'), 5200);
}
function handoff() { // the temple nearer to the drone becomes the active one
  if (player.mode !== 'drone' || G.raised || G.scan) return; if (player.auto && !player.auto.crossing) return;
  const [a, b] = nearest(toMap(G.loc, player.pos, hv)); const o = a[0] === G.loc ? b : a; if (o[1] < 700 && !jobs[o[0]] && shown) need(o[0]); if (o === b || b[1] - a[1] < 50 || !worlds[a[0]]) return;
  G.loc = a[0]; player.cross(worlds[G.loc]); engine.setWorld(worlds[G.loc]); engine.follow(player.pos); panels.loc = G.loc; const t = G.tour; setSpots(); G.tour = t; G.spot = 0; hud();
}
const hv = new THREE.Vector3();
let wasAuto = null; const lv = new THREE.Vector3();
function flightTick(dt, on) {
  handoff(); if (player.auto?.crossing) player.auto.fast = player.keys.has('ShiftLeft') || player.keys.has('ShiftRight');
  if (G.travel) {
    const A = player.auto; if (!A) { G.travel = null; toast('ควบคุมโดรนเองแล้ว'); hud(); } else if (A.leaving && A.done) player.auto = new Crossing(G.loc, player.pos, player.vel);
    else if (A.crossing && A.done && G.loc !== G.travel.loc) { if (!G.travel.told) { G.travel.told = true; toast(`กำลังเตรียม${LOCATIONS[G.travel.loc].short} โดรนลอยรออยู่ตรงนี้`, 4000); } } else if (A.crossing && A.done) { G.travel = null; if (flyTo(0)) player.auto.rolling = true; else player.auto = null; hud(); } else if (!A.leaving && !A.crossing) G.travel = null;
  }
  if (player.auto !== wasAuto) { wasAuto = player.auto; if (!wasAuto) G.tour = false; hud(); }
  if (on && G.tour && player.auto?.held > 11 && !G.raised) for (let k = 1; k <= spots.length; k++) if (flyTo((G.spot + k) % spots.length)) break;
  drone.visible = player.mode === 'drone' && !G.raised && player.trail > 0.7;
  if (drone.visible) { drone.position.copy(player.pos); drone.rotation.set(0, player.sy, 0); drone.userData.body.rotation.set(player.lean, 0, player.bank * 1.25, 'YXZ'); drone.userData.spin(dt); }
  const show = player.mode === 'drone' && !G.raised && G.names, box = $('#labels'); box.classList.toggle('hide', !show); if (!show) return;
  const w = innerWidth, h = innerHeight, used = [];
  [...box.children].map((e, i) => { lv.copy(tags[i].top); const d = lv.distanceTo(engine.camera.position); if (tags[i].far) { const s = `${tags[i].th} ${Math.round(d / 10) * 10} ม.`; if (e.firstChild.textContent !== s) e.firstChild.textContent = s; } lv.project(engine.camera); return { e, i, d, x: (lv.x * 0.5 + 0.5) * w, y: (0.5 - lv.y * 0.5) * h, z: lv.z }; }).sort((a, b) => a.d - b.d).forEach((q) => {
    const vis = q.z < 1 && q.x > 60 && q.x < w - 60 && q.y > Math.min(120, h * 0.24) && q.y < h - Math.min(150, h * 0.2) && q.d > 16; let len = 34; // stack names that would overlap
    if (vis) { while (len < 160 && used.some(([x, y]) => Math.abs(x - q.x) < 150 && Math.abs(y - (q.y - len)) < 26)) len += 13; used.push([q.x, q.y - len]); }
    q.e.style.opacity = vis ? 1 : 0; if (vis) { q.e.style.transform = `translate(${q.x.toFixed(1)}px, ${(q.y - len).toFixed(1)}px)`; q.e.lastChild.style.height = len - 13 + 'px'; }
  });
}

/* ---------- camera ---------- */
function frame() { // viewfinder rectangle as NDC half-extents
  const h = Math.min(innerHeight * 0.84, innerWidth * 0.9 / ASPECT); return { h: h / innerHeight, w: h * ASPECT / innerWidth, px: h * ASPECT, py: h };
}
function raise(on) {
  if (G.raised === on) return; G.raised = player.raised = on; player.fovTarget = on ? 50 : 65; if (!on) { player.roll = 0; G.scan = null; $('#print').classList.remove('on'); }
  show('#vf', on); G.hint = 0; show('#target', false); $('#target').classList.remove('scan'); hud(); if (G.state === 'play') sfx.soft();
}
const edu = () => player.world && player.interiorAt(player.camera.position)?.edu;
const focal = (fov) => Math.round(12 / Math.tan(THREE.MathUtils.degToRad(fov / 2)) / 1);
const frameFov = () => THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(player.fov / 2)) * frame().h));

async function capture(extra = {}) {
  const c = engine.camera, r = engine.renderer, f = frame(), subjects = subjectsInFrame(c, player.world, player.bvh, f);
  const cam = c.clone(); cam.aspect = ASPECT; cam.fov = frameFov(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  r.setPixelRatio(1); r.setSize(...PHOTO, false); engine.render(cam);
  const copy = (w, h) => { const o = document.createElement('canvas'); o.width = w; o.height = h; const g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, w, h); return o; };
  const full = copy(...PHOTO), thumb = copy(480, 320).toDataURL('image/jpeg', 0.85); engine.resize(); engine.render();
  const blob = await new Promise((ok) => full.toBlob(ok, 'image/png'));
  const types = [...new Set(subjects.flatMap((s) => byId[s].types))], indoor = !!player.interiorAt(c.position);
  return store.add({ id: crypto.randomUUID?.() || String(Date.now() + Math.random()), time: Date.now(), loc: G.loc, mode: player.mode, subjects, types, scenic: !indoor && (player.mode === 'drone' || !subjects.length || subjects.filter((s) => byId[s].types.includes('architecture')).length > 1), fav: false, focal: focal(frameFov()), blob, thumb, ...extra });
}
let busy = false, printT;
async function shoot() {
  if (busy || G.scan) return; if (edu()) return toast(say('ที่นี่งดถ่ายภาพอิสระเพื่อให้เกียรติสถานที่ กด E เพื่อใช้ Educational Scan', 'ที่นี่งดถ่ายภาพอิสระเพื่อให้เกียรติสถานที่ แตะปุ่มสแกนเพื่อใช้ Educational Scan'), 3600);
  busy = true; sfx.shutter(); const fl = $('#flash'); fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on');
  const p = (G.last = await capture()); const el = $('#print');
  el.innerHTML = `<img src="${p.thumb}" alt="ภาพที่เพิ่งถ่าย"><div>${p.subjects.length ? p.subjects.map((s) => byId[s].th).slice(0, 2).join(', ') : 'ภาพถ่ายอิสระ'}</div><div class="do">${Q.touch ? '<button data-k="KeyB">ภาพโปรด</button><button data-k="Delete">ลบ</button>' : '<kbd>B</kbd> ภาพโปรด <kbd>Del</kbd> ลบ'}</div>`; el.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => command(b.dataset.k)));
  el.classList.add('on'); clearTimeout(printT); printT = setTimeout(() => { el.classList.remove('on'); }, 4500);
  if (!store.persistent) toast('เบราว์เซอร์นี้ไม่อนุญาตให้บันทึกถาวร ภาพจะหายเมื่อปิดหน้า');
  busy = false;
}

/* ---------- scanning ---------- */
// Nothing is detected or drawn until the player presses E.
function startScan() {
  if (!G.raised) return toast('กด F เพื่อยกกล้องก่อนสแกน'); if (G.scan || busy) return;
  const t = (G.target = findTarget(engine.camera, player.world, player.bvh, frame()));
  if (!t) { G.hint = 0; return toast('ไม่พบสิ่งที่สแกนได้ในกรอบ ลองเล็งใหม่หรือเข้าใกล้ขึ้น'); }
  if (t.state === 'ready') { G.scan = { id: t.id, t: 0, tick: 0 }; $('#target').classList.add('scan'); } else G.hint = 2.5;
}
async function finishScan(id) {
  G.scan = null; busy = true; const isEdu = !!(edu() || byId[id].edu), fresh = !store.isFound(id), old = store.cover(id);
  const p = await capture({ edu: isEdu }); if (!p.subjects.includes(id)) { p.subjects.push(id); p.types = [...new Set([...p.types, ...byId[id].types])]; await store.write(p); }
  if (fresh) store.discover(id, p.id); else if (isEdu || !old) { store.setCover(id, p.id); if (old?.edu) await store.remove(old.id); }
  if (fresh) sfx.success(); hud(); busy = false; panels.info(id, null, fresh);
}
let probe = 0;
function updateTarget(dt) {
  const el = $('#target'); G.hint = Math.max(0, (G.hint || 0) - dt); if (!G.raised || (!G.scan && !G.hint)) return show('#target', false);
  if ((probe += dt) > 0.09) { probe = 0; G.target = findTarget(engine.camera, player.world, player.bvh, frame()); }
  const t = G.target; if (!t) { G.scan = null; el.classList.remove('scan'); return show('#target', false); }
  const f = frame(), cl = (v, m) => Math.max(-m * 0.97, Math.min(m * 0.97, v)), X = (v) => (cl(v, f.w) * 0.5 + 0.5) * innerWidth, Y = (v) => (0.5 - cl(v, f.h) * 0.5) * innerHeight;
  const x0 = X(t.rect.x0), y0 = Y(t.rect.y1), w = X(t.rect.x1) - x0, h = Math.min(Y(t.rect.y0), innerHeight * (0.5 + f.h * 0.5) - 78) - y0;
  Object.assign(el.style, { left: x0 + 'px', top: y0 + 'px', width: w + 'px', height: Math.max(30, h) + 'px' }); show('#target', true); el.classList.toggle('ready', t.state === 'ready');
  if (G.scan && (G.scan.id !== t.id || t.state !== 'ready')) { G.scan = null; el.classList.remove('scan'); toast('วัตถุหลุดจากกรอบ ลองสแกนอีกครั้ง'); }
  const name = store.isFound(t.id) ? byId[t.id].th : 'พบสิ่งที่สแกนได้';
  el.querySelector('.lab').textContent = G.scan ? 'กำลังสแกน เล็งค้างไว้' : t.state === 'far' ? `${name} เข้าใกล้อีก ${Math.ceil(t.distance - t.mesh.userData.max)} ม.` : t.state === 'frame' ? `${name} จัดให้อยู่ในกรอบหรือซูมเข้า` : `${name} ${say('กด E เพื่อ', 'แตะปุ่มสแกนเพื่อ')}${t.edu ? ' Educational Scan' : 'สแกน'}`;
  el.querySelector('.prog').style.width = G.scan ? Math.min(100, G.scan.t / 1.1 * 100) + '%' : 0;
  if (G.scan) { G.scan.t += dt; if (G.scan.t > G.scan.tick * 0.22) { G.scan.tick++; sfx.scanTick(); } if (G.scan.t >= 1.1) { el.classList.remove('scan'); finishScan(t.id); } }
}

/* ---------- hud & loop ---------- */
function hud() {
  if (!G.loc) return; const s = stats(G.loc), at = player.auto && spots[G.spot]; $('#place').textContent = G.travel ? `บินไป${LOCATIONS[G.travel.loc].short}` : at ? at.th : LOCATIONS[G.loc].short; const away = player.mode !== 'drone' || G.raised; $('#spots').classList.toggle('hide', away); $('#drop').classList.toggle('hide', away || !!G.travel); if (away || G.travel) drop(false);
  $('#spots').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.i === 'tour' ? G.tour : !!at && +b.dataset.i === G.spot));
  $('#sub').textContent = G.travel ? LOCATIONS[G.travel.loc].en : at ? at.en : `ค้นพบแล้ว ${s.n}/${s.of} · ${player.mode === 'drone' ? 'โดรน' : player.running ? 'วิ่งอยู่' : 'เดินสำรวจ'}`; $('#touch').dataset.mode = G.raised ? 'camera' : player.mode; $('#touch [data-k=Run]').classList.toggle('on', player.sprint);
  const k = G.raised ? [['คลิก', 'ถ่ายภาพ'], ['E', 'สแกน'], ['ล้อเมาส์', 'ซูม'], ['Z X', 'เอียง'], ['G', 'ตาราง'], ['F', 'ลดกล้อง']] : player.mode === 'drone' ? [['WASD', 'บิน'], ['Shift', 'เร็ว'], ['Space', 'ขึ้น'], ['C', 'ลง'], ['Q', 'สลับมุมมอง'], ['F', 'ยกกล้อง'], ['T', 'เวลา'], ['N', 'ป้ายชื่อ'], ['U', 'ซ่อนข้อความ'], ['V', 'เรียกกลับ']] : [['WASD', 'เดิน'], ['Shift', 'วิ่ง'], ['Space / Q', 'กระโดด'], ['F', 'ยกกล้อง'], ['V', 'โดรน'], ['T', 'เวลา'], ['J', 'สมุดบันทึก'], ['H', 'วิธีเล่น']];
  $('#keys').innerHTML = k.map(([a, d]) => `<span><kbd>${a}</kbd>${d}</span>`).join('');
}
const clock = new THREE.Timer(); let T = 0, lodT = 0;
function tick(now) {
  clock.update(now); const dt = Math.min(clock.getDelta(), 0.1); T += dt;
  if (!engine.world || !shown || urgent || upright()) return;
  for (const f of engine.world.ticks) f(dt, T); for (const f of engine.river.ticks) f(dt, T); engine.high = G.state === 'menu' || player.mode === 'drone'; engine.nearRiver = G.loc === 'arun' && engine.camera.position.x > 52;
  if (G.state === 'menu') { drone.visible = false; // slow aerial pass behind the title
    const a = T * 0.03 + (G.loc === 'arun' ? 1.0 : 0.6), c = engine.camera, R = G.loc === 'arun' ? 112 : 92; engine.ambient = 1;
    c.position.set(Math.sin(a) * R, 38, Math.cos(a) * R - 6); c.fov = 48; c.lookAt(-Math.cos(a) * 22, 20, Math.sin(a) * 22 - 6); c.updateProjectionMatrix(); c.updateMatrixWorld();
  } else {
    const on = playing(); if (G.ran !== player.running) { G.ran = player.running; hud(); } if (G.raised && on) { const z = player.keys.has('KeyZ'), x = player.keys.has('KeyX'); if (z && x) player.roll = 0; else player.roll = THREE.MathUtils.clamp(player.roll + ((z ? 1 : 0) - (x ? 1 : 0)) * dt * 0.6, -0.8, 0.8); }
    player.update(dt, on); flightTick(dt, on); const inside = !!player.interiorAt(engine.camera.position); engine.ambient += ((inside ? 0.38 : 1) - engine.ambient) * Math.min(1, dt * 2.5);
    if (G.raised) {
      const f = frame(), v = $('#vf'); v.style.width = f.px + 'px'; v.style.height = f.py + 'px'; $('#focal').textContent = focal(frameFov()) + ' มม.'; const d = Math.round(-THREE.MathUtils.radToDeg(player.roll)); $('#tilt').textContent = `เอียง ${d}°`; $('#vf .hor').style.opacity = d ? 0.75 : 0; $('#vf .hor').style.transform = `rotate(${THREE.MathUtils.radToDeg(player.roll)}deg)`;
      $('#alt').textContent = player.mode === 'drone' ? `สูง ${Math.round(player.pos.y)} ม.` : ''; $('#vf .edu').classList.toggle('hide', !edu());
    }
    if (on) updateTarget(dt);
  }
  if ((lodT += dt) > 0.2) { lodT = 0; engine.world.updateLods(engine.camera.position); engine.follow(engine.camera.position); }
  engine.update(dt); if (!panels.open || G.state === 'menu') engine.render();
}

store.load(); menu(); const started = boot(); engine.renderer.setAnimationLoop(tick);
if (import.meta.env.DEV) window.__game = { G, player, engine, store, panels, enter, raise, shoot, startScan, capture, tick, THREE, worlds, need, command, travel };
