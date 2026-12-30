import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EMERALD_STUDY as S } from '../data/discoveries.js';
import { emeraldBuddha, currentSeason, SEASONS } from '../world/emerald.js';
import { sources } from './panels.js';

export function openStudy(panels, back) {
  let tab = 'costume', mode = currentSeason();
  const n = panels.show('พระแก้วมรกต', '', `<div class="study"><div class="stage"><canvas></canvas><div class="names"></div><div class="sw">${[['none', 'องค์พระ'], ...SEASONS.map((s) => [s, S.seasons[s].t]), ['all', 'เปรียบเทียบ 3 ฤดู']].map(([k, t]) => `<button data-m="${k}">${t}</button>`).join('')}</div></div>
    <div class="text"><div class="chips">${[['costume', 'เครื่องทรงสามฤดู'], ...Object.entries(S.tabs).map(([k, v]) => [k, v.t])].map(([k, t]) => `<button data-t="${k}">${t}</button>`).join('')}</div><div class="c"></div></div></div>`, back);
  const canvas = n.querySelector('canvas'), stage = n.querySelector('.stage');
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; r.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.05, 30), pm = new THREE.PMREMGenerator(r);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.65;
  const key = new THREE.DirectionalLight('#ffe2b8', 2.4); key.position.set(2, 3, 4); scene.add(key); const rim = new THREE.DirectionalLight('#9fd0d8', 1.4); rim.position.set(-3, 2, -3); scene.add(rim);
  const ctl = new OrbitControls(cam, canvas); ctl.enablePan = false; ctl.enableDamping = true; ctl.maxPolarAngle = 1.62; ctl.minPolarAngle = 0.7;
  const models = {}, get = (k) => { if (!models[k]) { models[k] = emeraldBuddha(k === 'none' ? null : k); scene.add(models[k]); } return models[k]; };
  let base = 4;
  const fit = () => { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); const width = mode === 'all' ? 4.1 : 1.5, d = Math.max(1.75 / (2 * Math.tan(0.262)), width / (2 * Math.tan(0.262) * cam.aspect)) * 1.1; ctl.minDistance = d * 0.35; ctl.maxDistance = d * 1.3; cam.position.sub(ctl.target).setLength(d * (cam.position.distanceTo(ctl.target) / base || 1)).add(ctl.target); base = d; };
  const draw = () => {
    n.querySelectorAll('[data-m]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === mode)); n.querySelectorAll('[data-t]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === tab));
    const on = mode === 'all' ? SEASONS : [mode]; on.forEach(get); for (const [k, m] of Object.entries(models)) { m.visible = on.includes(k); m.position.x = mode === 'all' ? (SEASONS.indexOf(k) - 1) * 1.35 : 0; }
    n.querySelector('.names').innerHTML = mode === 'all' ? SEASONS.map((s) => `<span>${S.seasons[s].t}</span>`).join('') : '';
    const c = n.querySelector('.c'), t = S.tabs[tab];
    c.innerHTML = tab === 'costume' ? SEASONS.map((s) => `<div class="season" style="${mode === s || mode === 'all' || mode === 'none' ? '' : 'opacity:.6'}"><b>${S.seasons[s].t}</b><div class="note" style="margin:0 0 5px">${S.seasons[s].when} · ${S.seasons[s].by}</div>${S.seasons[s].d}<div class="note" style="margin:5px 0 0">จุดสังเกต: ${S.seasons[s].look}</div></div>`).join('') + `<div class="quiz"><b>${S.quiz.q}</b><div class="chips">${SEASONS.map((s) => `<button data-q="${s}">${S.seasons[s].t}</button>`).join('')}</div><span role="status"></span></div>` + '<p class="note">วันเปลี่ยนเครื่องทรงนับตามจันทรคติ วันจริงในแต่ละปีให้ดูประกาศของทางการ</p><p class="note">โมเดลสร้างขึ้นเพื่อการเรียนรู้ รายละเอียดลวดลายและอัญมณีย่อจากของจริง</p>'
      : t.timeline ? `<ul class="tl2">${t.timeline.map(([y, d]) => `<li><b>${y}</b><span>${d}</span></li>`).join('')}</ul>` : t.body.map((p) => `<p>${p}</p>`).join('');
    c.innerHTML += `<p class="note">อ้างอิง<br>${sources(S.src)}</p>`;
    c.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => { const ok = b.dataset.q === S.quiz.a; c.querySelectorAll('[data-q]').forEach((x) => x.setAttribute('aria-pressed', x === b)); c.querySelector('.quiz span').textContent = ok ? `ถูกต้อง ${S.seasons[S.quiz.a].look}` : 'ยังไม่ใช่ ลองกดเปรียบเทียบ 3 ฤดูแล้วดูที่พระอังสาอีกครั้ง'; }));
  };
  n.querySelectorAll('[data-m]').forEach((b) => (b.onclick = () => { mode = b.dataset.m; if (mode !== 'none') tab = 'costume'; draw(); fit(); })); n.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { tab = b.dataset.t; draw(); }));
  ctl.target.set(0, 0.62, 0); cam.position.set(0.5, 0.8, 4); draw(); fit(); const ro = new ResizeObserver(fit); ro.observe(stage);
  r.setAnimationLoop(() => { ctl.update(); r.render(scene, cam); });
  panels.cleanup = () => { ro.disconnect(); r.setAnimationLoop(null); ctl.dispose(); pm.dispose(); r.dispose(); r.forceContextLoss(); };
}
