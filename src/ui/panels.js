import { DISCOVERIES, BONUS, LOCATIONS, TYPES, SOURCES, byId } from '../data/discoveries.js';
import { store } from '../core/store.js';
import { Q } from '../core/quality.js';

const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
export const stats = (loc) => { const l = DISCOVERIES.filter((d) => d.loc === loc); return { n: l.filter((d) => store.isFound(d.id)).length, of: l.length }; };
export const sources = (ids) => ids.map((s) => `<a href="${SOURCES[s][1]}" target="_blank" rel="noopener">${SOURCES[s][0]}</a>`).join('<br>');
const urls = new Map();
export const photoURL = (p) => { if (!urls.has(p.id)) urls.set(p.id, URL.createObjectURL(p.blob)); return urls.get(p.id); };
const forget = (id) => { if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); } };

export function download(p) {
  const a = document.createElement('a'); a.href = photoURL(p); a.download = `thailand-lens-${p.loc}-${new Date(p.time).toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`; a.click();
}

export class Panels {
  constructor(root, hooks) { this.root = root; this.hooks = hooks; this.filter = 'all'; this.loc = 'arun'; this.tab = 'guide'; }
  get open() { return !!this.node; }
  show(title, tabs, body, back) {
    this.node?.remove(); this.cleanup?.(); this.cleanup = null;
    const n = this.node = el(`<div class="panel" role="dialog" aria-modal="true"><section class="sheet"><header><h2>${title}</h2>${tabs || ''}<button class="x">${back ? 'ย้อนกลับ' : 'ปิด'}</button></header>${body}</section></div>`);
    n.querySelector('.x').onclick = () => (back ? back() : this.close());
    n.onclick = (e) => { if (e.target === n) this.close(); };
    this.root.append(n); n.querySelector('.x').focus({ preventScroll: true }); this.hooks.opened(); return n;
  }
  close() { if (!this.node) return; this.cleanup?.(); this.cleanup = null; this.node.remove(); this.node = null; this.hooks.closed(); }

  journal(tab = this.tab) {
    this.tab = tab;
    const T = `<div class="tabs"><button data-t="guide" aria-pressed="${tab === 'guide'}">Discovery Guide</button><button data-t="album" aria-pressed="${tab === 'album'}">My Photography</button></div>`;
    const n = this.show('สมุดบันทึกการเดินทาง', T, `<div class="body">${tab === 'guide' ? this.guide() : this.album()}</div>`);
    n.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => this.journal(b.dataset.t)));
    n.querySelectorAll('[data-loc]').forEach((b) => (b.onclick = () => { this.loc = b.dataset.loc; this.journal('guide'); }));
    n.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => this.info(b.dataset.id, () => this.journal('guide'))));
    n.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => { this.filter = b.dataset.f; this.journal('album'); }));
    n.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => this.photo(b.dataset.p)));
  }
  guide() {
    const s = stats(this.loc);
    return `<div class="chips">${Object.entries(LOCATIONS).map(([k, l]) => `<button data-loc="${k}" aria-pressed="${k === this.loc}">${l.short}</button>`).join('')}</div>
      <div class="prog"><span>ค้นพบแล้ว ${s.n}/${s.of} รายการ</span><div class="meter"><i style="width:${s.n / s.of * 100}%"></i></div></div>
      <div class="gridc">${DISCOVERIES.filter((d) => d.loc === this.loc).map((d) => {
        if (!store.isFound(d.id)) return `<div class="slot locked"><div class="pic"><svg width="34" height="40" viewBox="0 0 34 40" fill="none" stroke="#8a7f66" stroke-width="3" role="img" aria-label="ยังไม่ค้นพบ"><rect x="3" y="17" width="28" height="20" rx="4"/><path d="M9 17v-5a8 8 0 0116 0v5"/></svg></div><div class="cap"><b>${d.th}</b><span>ยังไม่ค้นพบ</span></div></div>`;
        const c = store.cover(d.id);
        return `<button class="slot" data-id="${d.id}"><div class="pic" ${c ? `style="background-image:url(${c.thumb})"` : ''}>${c ? '' : '<span>ถ่ายภาพใหม่เพื่อใส่ปก</span>'}</div><div class="cap"><b>${d.th}</b><span class="ok">✓ ค้นพบแล้ว</span></div></button>`;
      }).join('')}</div>`;
  }
  album() {
    const F = { all: ['ทั้งหมด', () => 1], arun: ['วัดอรุณ', (p) => p.loc === 'arun'], kaew: ['วัดพระแก้ว', (p) => p.loc === 'kaew'],
      architecture: ['สถาปัตยกรรม', (p) => p.types.includes('architecture')], sculpture: ['ประติมากรรม', (p) => p.types.includes('sculpture')], buddha: ['พระพุทธรูป', (p) => p.types.includes('buddha')],
      art: ['โบราณวัตถุและศิลปกรรม', (p) => p.types.some((t) => ['artifact', 'art', 'ornament'].includes(t))], mural: ['จิตรกรรมฝาผนัง', (p) => p.types.includes('mural')], scenic: ['ทัศนียภาพ', (p) => p.scenic],
      drone: ['ภาพถ่ายจากโดรน', (p) => p.mode === 'drone'], ground: ['ภาพถ่ายภาคพื้นดิน', (p) => p.mode === 'walk'], free: ['ภาพถ่ายอิสระ', (p) => !p.subjects.length], fav: ['ภาพโปรด', (p) => p.fav] };
    const all = store.photos.filter((p) => !p.edu), list = all.filter(F[this.filter][1]);
    return `<div class="chips">${Object.entries(F).map(([k, [t, f]]) => `<button data-f="${k}" aria-pressed="${k === this.filter}">${t} ${all.filter(f).length}</button>`).join('')}</div>
      ${list.length ? `<div class="gridc">${list.map((p) => `<button class="shot" data-p="${p.id}" aria-label="ภาพถ่าย${LOCATIONS[p.loc].short}" style="background-image:url(${p.thumb})">${p.fav ? '<i>★</i>' : ''}</button>`).join('')}</div>`
        : `<div class="empty">${all.length ? 'ยังไม่มีภาพในหมวดนี้' : Q.touch ? 'อัลบั้มยังว่างอยู่ แตะปุ่มกล้องแล้วกดชัตเตอร์เพื่อถ่ายภาพแรก' : 'อัลบั้มยังว่างอยู่ กด F เพื่อยกกล้อง แล้วคลิกซ้ายเพื่อถ่ายภาพแรก'}</div>`}`;
  }
  photo(id) {
    const p = store.photo(id); if (!p) return this.journal('album');
    const found = p.subjects.filter((s) => store.isFound(s)), back = () => this.journal('album');
    const n = this.show(LOCATIONS[p.loc].short, '', `<div class="body"><img class="big" src="${photoURL(p)}" alt="ภาพถ่ายของคุณ">
      <div class="tags"><span>${new Date(p.time).toLocaleString('th-TH', { dateStyle: 'long', timeStyle: 'short' })}</span><span>${p.mode === 'drone' ? 'โดรน' : 'ภาคพื้นดิน'}</span><span>${p.focal} มม.</span>${p.types.map((t) => `<span>${TYPES[t]}</span>`).join('')}${p.scenic ? '<span>ทัศนียภาพ</span>' : ''}${p.subjects.length ? '' : '<span>ภาพถ่ายอิสระ</span>'}</div>
      <div class="acts"><button class="btn" data-a="dl">ดาวน์โหลด PNG</button><button class="btn quiet" data-a="fav">${p.fav ? '★ เอาออกจากภาพโปรด' : '☆ เพิ่มเป็นภาพโปรด'}</button>${found.map((s) => `<button class="btn quiet" data-c="${s}">${store.progress.found[s].cover === id ? '✓ ภาพปก: ' : 'ใช้เป็นปก: '}${byId[s].th}</button>`).join('')}<button class="btn quiet" data-a="del">ลบภาพ</button></div></div>`, back);
    const A = (a) => n.querySelector(`[data-a=${a}]`);
    A('dl').onclick = () => download(p);
    A('fav').onclick = async () => { p.fav = !p.fav; await store.write(p); this.photo(id); };
    A('del').onclick = async (e) => { if (!e.target.classList.contains('warn')) { e.target.classList.add('warn'); e.target.classList.remove('quiet'); e.target.textContent = 'ยืนยันลบภาพถาวร'; return; } await store.remove(id); forget(id); back(); };
    n.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { store.setCover(b.dataset.c, id); this.photo(id); }));
  }
  info(id, back, fresh) {
    const d = byId[id], c = store.cover(id), others = store.photos.filter((p) => !p.edu && p.subjects.includes(id) && p.id !== c?.id).slice(0, 6);
    const n = this.show(fresh ? 'ค้นพบสิ่งใหม่' : 'ข้อมูลการค้นพบ', '', `<div class="body info"><div>${c ? `<img src="${photoURL(c)}" alt="ภาพ${d.th}ที่คุณถ่าย">` : '<div class="noimg">ยังไม่มีภาพปก ถ่ายภาพสิ่งนี้อีกครั้งแล้วเลือกเป็นปกได้</div>'}
      <p class="note">${c?.edu ? 'ภาพบันทึกเพื่อการศึกษาจาก Educational Scan ใช้เฉพาะในสมุดคู่มือ' : 'ภาพถ่ายของคุณ'}</p>
      ${others.length ? `<h3>เปลี่ยนภาพปก</h3><div class="gridc" style="grid-template-columns:repeat(3,1fr);gap:8px">${others.map((p) => `<button class="shot" data-c="${p.id}" aria-label="ใช้ภาพนี้เป็นปก" style="background-image:url(${p.thumb})"></button>`).join('')}</div>` : ''}</div>
      <div><h2>${d.th}</h2><p class="en">${d.en}</p><div class="tags">${d.types.map((t) => `<span>${TYPES[t]}</span>`).join('')}</div>
      ${d.study ? '<div class="acts"><button class="btn" data-s>ศึกษาพระแก้วมรกตและเครื่องทรงสามฤดู</button></div>' : ''}
      ${d.look ? `<div class="look"><b>ลองสังเกต</b>${d.look}</div>` : ''}
      <h3>ประวัติความเป็นมา</h3><p>${d.history}</p><h3>ความสำคัญ</h3><p>${d.meaning}</p><h3>รายละเอียดที่น่าสนใจ</h3><ul>${d.details.map((x) => `<li>${x}</li>`).join('')}</ul>
      ${BONUS.needs.includes(id) && BONUS.needs.every((k) => store.isFound(k)) ? `<div class="look bonus"><b>เรื่องเชื่อมสองวัด: ${BONUS.title}</b>${BONUS.body}</div>` : ''}
      <h3>แหล่งอ้างอิง</h3><p>${sources(d.src)}</p>${d.reviewed ? '' : '<p class="note">เนื้อหาฉบับร่าง รอผู้เชี่ยวชาญตรวจทานก่อนใช้จริง</p>'}</div></div>`, back);
    n.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { store.setCover(id, b.dataset.c); this.info(id, back); }));
    const s = n.querySelector('[data-s]'); if (s) s.onclick = () => this.study(() => this.info(id, back));
  }
  async study(back) { const { openStudy } = await import('./study.js'); openStudy(this, back); }
  help() {
    const g = (t, r) => `<div><h3>${t}</h3>${r.map(([k, d]) => `<p><kbd>${k}</kbd><span>${d}</span></p>`).join('')}</div>`;
    const edu = '<p class="note">ในพระอุโบสถวัดพระแก้ว เกมใช้ Educational Scan แทนการถ่ายภาพอิสระ เพื่อให้เกียรติสถานที่</p>';
    if (Q.touch) return void this.show('วิธีเล่น', '', `<div class="body"><div class="help">
      ${g('เดินและมอง', [['ซ้ายของจอ', 'ลากเพื่อเดิน ลากสุดวงเพื่อวิ่ง'], ['ขวาของจอ', 'ลากเพื่อหันมอง'], ['ปุ่มวิ่ง', 'แตะเพื่อวิ่งตลอด แตะอีกครั้งเพื่อเดิน'], ['ปุ่มกระโดด', 'ใช้ได้ทั้งตอนเดินและวิ่ง'], ['เลือกจุดบิน', 'ตอนใช้โดรน แตะเพื่อเปิดรายการจุดบิน เลื่อนลงดูจุดที่เหลือ']])}
      ${g('โดรน', [['ปุ่มโดรน', 'ปล่อยหรือเรียกกลับ'], ['ปุ่มลูกศร', 'บินขึ้นหรือลง'], ['แถบด้านบน', 'บินไปจุดสำคัญ บินชมรอบวัด หรือข้ามไปอีกวัด'], ['ปุ่มมุมมอง', 'เห็นตัวโดรนหรือมองจากกล้องโดรน']])}
      ${g('กล้องและสแกน', [['ปุ่มกล้อง', 'ยกหรือลดกล้อง'], ['สองนิ้ว', 'กางหรือหุบเพื่อซูม'], ['ปุ่มชัตเตอร์', 'ถ่ายภาพ'], ['ปุ่มสแกน', 'สแกนสิ่งที่อยู่ในกรอบกล้อง']])}</div>${edu}</div>`);
    this.show('วิธีเล่น', '', `<div class="body"><div class="help">
      ${g('เดินสำรวจ', [['W A S D', 'เดิน'], ['เมาส์', 'หันมอง'], ['Shift', 'กดค้างครู่เดียวแล้วปล่อยได้ จะวิ่งต่อจนกว่าจะหยุดเดิน หรือแตะหนึ่งครั้งเพื่อวิ่งตลอด'], ['W W', 'แตะสองครั้งแล้วค้างไว้เพื่อวิ่ง'], ['Space', 'กระโดด ใช้ตอนวิ่งและขึ้นขอบพื้นเตี้ย ๆ ได้'], ['Q', 'กระโดดแทน Space ใช้เมื่อกด W Shift Space พร้อมกันแล้วแป้นพิมพ์รับไม่ครบ ตอนวิ่งกด E หรือคลิกซ้ายก็ได้'], ['V', 'ปล่อยหรือเรียกโดรนกลับ']])}
      ${g('โดรน', [['W A S D', 'บินไปตามทิศที่มอง'], ['Space', 'บินขึ้น'], ['C', 'บินลง'], ['Shift', 'บินเร็ว'], ['Q', 'สลับมุมมอง เห็นตัวโดรนหรือมองจากกล้องโดรน'], ['1-9', 'โฉบไปหาจุดสำคัญแล้วบินวนรอบ'], ['R', 'บินชมรอบวัดอัตโนมัติ'], ['0', 'บินข้ามไปอีกวัด คลิกซ้ายค้างแล้วลากเพื่อดูวิว'], ['N', 'แสดงหรือซ่อนป้ายชื่อ']])}
      ${g('กล้อง', [['F หรือคลิกขวา', 'ยกหรือลดกล้อง'], ['ล้อเมาส์', 'ซูม'], ['คลิกซ้าย', 'กดชัตเตอร์'], ['Z X', 'เอียงกล้อง กดพร้อมกันเพื่อตั้งตรง'], ['G', 'เส้นตาราง Rule of Thirds']])}
      ${g('ค้นพบ', [['E', 'สแกนสิ่งที่อยู่ในกรอบกล้อง'], ['J', 'เปิดสมุดบันทึก'], ['T', 'เปลี่ยนช่วงเวลาของวัน'], ['U', 'ซ่อนข้อความบนจอ'], ['Esc', 'หยุดพัก']])}</div>
      <p class="note keytest">ทดสอบแป้นพิมพ์ กดหลายปุ่มค้างพร้อมกัน เช่น Shift W Space แล้วดูว่าขึ้นครบไหม <b></b></p>${edu}</div>`);
    const down = new Set(), out = this.node.querySelector('.keytest b'), on = (e) => { if (e.code === 'Space') e.preventDefault(); if (e.type === 'keydown') down.add(e.code); else down.delete(e.code); out.innerHTML = [...down].map((c) => `<kbd>${c.replace(/^Key|^Digit|Left$|Right$/g, '')}</kbd>`).join(' '); }; // some keyboards drop the third key
    addEventListener('keydown', on); addEventListener('keyup', on); this.cleanup = () => { removeEventListener('keydown', on); removeEventListener('keyup', on); };
  }
}
