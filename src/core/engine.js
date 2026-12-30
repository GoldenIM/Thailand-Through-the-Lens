import * as THREE from 'three';
import { T } from '../world/painter.js';
import { NIGHT } from './night.js';
import { Q } from './quality.js';
import { FRAMES, between, toMap, toLocal } from './atlas.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// Three.js turns its shadow samples by a random angle per screen pixel. That grain crawls over the floor as the camera moves, so a fixed, smooth 3 x 3 filter is used instead.
{ const C = THREE.ShaderChunk, a = C.shadowmap_pars_fragment.indexOf('shadow = (', C.shadowmap_pars_fragment.indexOf('float phi = interleavedGradientNoise')), z = C.shadowmap_pars_fragment.indexOf(') * 0.2;', a);
  if (a > 0 && z > a) C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.slice(0, a) + 'shadow = 0.; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) shadow += texture(shadowMap, vec3(shadowCoord.xy + vec2(i, j) * texelSize * 1.35, shadowCoord.z)) * float((2 - abs(i)) * (2 - abs(j))) / 16.;' + C.shadowmap_pars_fragment.slice(z + 8); else console.warn('shadow filter not found'); }

// Film look carried over from the owner's Robot Tranform game: soft bloom, colour lift, gentle S-curve, vignette and grain.
const GRADE = {
  uniforms: { tDiffuse: { value: null }, uSat: { value: 1 }, uLift: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform float uSat; uniform vec3 uLift;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){ vec2 c = u - .5; float r = dot(c, c); vec3 k = texture2D(tDiffuse, u).rgb;
      float l = dot(k, vec3(.2126,.7152,.0722)); k = mix(vec3(l), k, uSat) * uLift; k = mix(k, k*k*(3.-2.*k), .28);
      k *= 1. - smoothstep(.16, .62, r) * .36; k += (h(u * vec2(917.,613.)) - .5) * .006; gl_FragColor = vec4(k, 1.); }`,
};

// Contact shade: darkens creases, ledges and the ground under things, worked out from the depth buffer alone.
class Crevice extends Pass {
  constructor(light) { // light: half the samples and a 3 x 3 pattern, for phones
    super(); const N = light ? 8 : 14, M = light ? 3 : 4; this.k = light ? 0.5 : 0.6; const U = { tDepth: { value: null }, tDiffuse: { value: null }, tAO: { value: null }, P: { value: new THREE.Matrix4() }, I: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, power: { value: 1 } };
    const vs = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', head = 'varying vec2 u; uniform sampler2D tDepth, tDiffuse, tAO; uniform mat4 P, I; uniform vec2 px; uniform float power; vec3 vp(vec2 q){ vec4 p = I * vec4(vec3(q, texture2D(tDepth, q).x) * 2. - 1., 1.); return p.xyz / p.w; }';
    this.u = U; this.rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.ao = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: U, vertexShader: vs, fragmentShader: `${head}
      void main(){ vec3 p = vp(u); if (-p.z > 420.) { gl_FragColor = vec4(1.); return; }
        vec3 a = vp(u + vec2(px.x, 0.)) - p, b = p - vp(u - vec2(px.x, 0.)), c = vp(u + vec2(0., px.y)) - p, d = p - vp(u - vec2(0., px.y));
        vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
        float R = clamp(-p.z * .045, .35, 2.6), rot = ${light ? '.2667 * float((int(gl_FragCoord.x) % 3) * 5 + (int(gl_FragCoord.y) % 3) * 3)' : '.3927 * float((int(gl_FragCoord.x) % 4) * 5 + (int(gl_FragCoord.y) % 4) * 4 + (int(gl_FragCoord.x) % 2) * (int(gl_FragCoord.y) % 2) * 2)'}, s = 0., scr = min(R * P[1][1] / -p.z * .5, .22);
        for (int i = 0; i < ${N}; i++) { float t = (float(i) + .5) / ${N}., g = rot + float(i) * 2.4; vec2 o = vec2(cos(g) * P[0][0] / P[1][1], sin(g)) * scr * t; vec3 v = vp(u + o) - p; float l = dot(v, v); s += max(0., dot(v, n) - .012 * -p.z * .12 - .015) / (l + .02 * R) * smoothstep(R * R * 1.6, 0., l) ; }
        gl_FragColor = vec4(vec3(clamp(1. - s * R * ${(2.94 / N).toFixed(4)}, 0., 1.)), 1.); }` }));
    this.mix = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: U, vertexShader: vs, fragmentShader: `${head}
      void main(){ float z = vp(u).z, s = 0., w = 0.; for (int x = 0; x < ${M}; x++) for (int y = 0; y < ${M}; y++) { vec2 q = u + (vec2(x, y) - ${((M - 1) / 2).toFixed(1)}) * px / ${this.k}; // one full turn of the sampling pattern: nothing of it is left to shimmer
          float k = exp(-abs(vp(q).z - z) / (.02 * -z + .05) * 2.); s += texture2D(tAO, q).r * k; w += k; }
        float a = mix(1., pow(s / w, 1.35), power * smoothstep(420., 160., -z)); vec4 c = texture2D(tDiffuse, u); gl_FragColor = vec4(c.rgb * mix(vec3(a), vec3(1.), .12 * a) * mix(vec3(1.05, .98, .94), vec3(1.), a), c.a); }` }));
  }
  setSize(w, h) { this.u.px.value.set(1 / w, 1 / h); this.rt.setSize(Math.ceil(w * this.k), Math.ceil(h * this.k)); }
  render(r, write, read) {
    this.u.tDepth.value = this.depth; this.u.tDiffuse.value = read.texture; this.u.tAO.value = this.rt.texture;
    r.setRenderTarget(this.rt); this.ao.render(r); r.setRenderTarget(this.renderToScreen ? null : write); this.mix.render(r);
  }
}

export const LIGHTS = {
  dawn: { th: 'รุ่งอรุณ', el: 9, az: 78, sun: '#ffc08a', power: 4.2, zen: '#4f78b8', hor: '#f7c39a', env: 0.85, fog: '#dcb39a', fd: 0.0011, exp: 0.92, hemi: 0.35, sat: 1.08, lift: [1.02, 1, 0.98], bloom: 0.3 },
  day: { th: 'กลางวัน', el: 52, az: 140, sun: '#ffe9cf', power: 5.2, zen: '#2f68b8', hor: '#d3dce2', env: 0.8, fog: '#c5ced4', fd: 0.0007, exp: 0.8, hemi: 0.15, sat: 1.08, lift: [1.02, 1, 0.97], bloom: 0.24 },
  golden: { th: 'แสงทองยามเย็น', el: 16, az: 246, sun: '#ffb060', power: 5, zen: '#46659f', hor: '#f8b878', env: 0.75, fog: '#d9a883', fd: 0.0011, exp: 0.9, hemi: 0.5, sat: 1.08, lift: [1.02, 1, 0.97], bloom: 0.32 },
  night: { th: 'ค่ำคืนเปิดไฟวัด', el: 34, az: 118, sun: '#8fa6d8', power: 0.8, zen: '#141d4e', hor: '#7a5468', env: 0.7, fog: '#4d3f55', fd: 0.0008, exp: 1.12, night: 1, hemi: 0, sat: 1.1, lift: [0.97, 1, 1.06], bloom: 0.32 },
};

export class Engine {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(65, 1, 0.14, 5200);
    this.sun = new THREE.DirectionalLight(); this.sun.castShadow = true;
    { const n = Q.lite ? Math.min(3072, r.capabilities.maxTextureSize) : 4096; this.sun.shadow.mapSize.set(n, n); } this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06;
    this.sun.shadow.radius = 2.6; this.hemi = new THREE.HemisphereLight('#a9bddc', '#5a4a44', 0); this.scene.add(this.sun, this.sun.target, this.hemi);
    this.comp = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: Q.lite ? 2 : 4 })); r.debug.checkShaderErrors = import.meta.env.DEV; // asking for errors makes the page wait for every shader
    this.ratio = Math.min(devicePixelRatio, Q.lite ? 1.5 : 1.75);
    this.comp.addPass(this.view = new RenderPass(this.scene, this.camera)); this.comp.addPass(this.shade = new Crevice(Q.lite)); this.comp.addPass(this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.24, 0.55, 1.3));
    const hp = this.bloom.materialHighPassFilter; hp.fragmentShader = hp.fragmentShader.replace('65504.0', '1.9'); // sun glints on gold glow without washing out the view
    this.comp.addPass(new OutputPass()); this.comp.addPass(this.grade = new ShaderPass(GRADE));
    this.sky = this.makeSky(); this.scene.add(this.sky);
    this.pmrem = new THREE.PMREMGenerator(r);
    this.waterTime = { value: 0 };
    this.ambient = 1; this.lite = Q.lite; this.top = 2; this.effects(Q.lite ? 1 : 2); // phones start with the glow; contact shade joins once the game has proved smooth
    canvas.addEventListener('webglcontextrestored', () => location.reload()); addEventListener('resize', () => this.resize()); this.resize();
  }
  effects(n) { this.fx = n; this.bloom.enabled = n > 0; this.shade.enabled = n > 1; this.cw = 0; } // 2 glow and contact shade, 1 glow, 0 neither
  resize() {
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
  }
  makeSky() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { sunDir: { value: new THREE.Vector3() }, zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, time: { value: 0 }, night: NIGHT.night, turn: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 sunDir, zen, hor, sun; uniform float time, night, turn;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.; a*=.5; } return s; }
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); float s=max(dot(v,sunDir),0.);
          vec3 c=mix(hor,zen,pow(y,.48)); c+=sun*(pow(s,9.)*.22+pow(s,180.)*.7)*(1.-.8*night); vec2 e0=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*v.xz; c+=night*vec3(1.,.36,.11)*exp(-y*7.5)*(.16+.75*pow(max(.5-.5*e0.x/max(length(e0),.01),0.),2.));
          if(v.y>.015){ vec2 w=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*v.xz; vec2 q=w/(v.y+.12)*1.5+time*.004; float k=smoothstep(.48,.82,fbm(q)); float lit=fbm(q+sunDir.xz*.25);
            vec3 cl=mix(hor*1.05+sun*.16, mix(zen,hor,.55), smoothstep(.35,.8,lit)); c=mix(c,cl,k*smoothstep(.015,.2,v.y)*.8); }
          if(night>0.&&v.y>.05){ vec2 sg=vec2(atan(v.z,v.x)*150.,v.y*190.), si=floor(sg); float sh=h(si); c+=night*vec3(.8,.85,1.)*step(.985,sh)*smoothstep(.2,.0,length(fract(sg)-.5))*(.25+75.*fract(sh*913.)*(1.-sh))*smoothstep(.05,.4,v.y)*.7; }
          c+=sun*smoothstep(.99965,.99985,s)*mix(14.,1.6,night); c=mix(c,vec3(.62,.52,.40)*(.35+.65*hor)*(1.-.88*night),smoothstep(0.,-.22,v.y));
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), m); s.frustumCulled = false; s.renderOrder = -1;
    return s;
  }
  setLight(name) {
    const L = LIGHTS[name]; this.lightName = name; this.L = L;
    const el = THREE.MathUtils.degToRad(L.el), az = THREE.MathUtils.degToRad(L.az) + (this.turn || 0); // azimuth from north, +x east, -z north
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const u = this.sky.material.uniforms;
    u.sunDir.value.copy(dir); u.zen.value.set(L.zen); u.hor.value.set(L.hor); u.sun.value.set(L.sun);
    NIGHT.night.value = L.night || 0; const sc = this.shadowCenter; if (sc) { NIGHT.flood.value.set(sc.x, sc.y, sc.z, this.shadowRadius); { const a = this.hidden === 'arun', c = new THREE.Vector3(a ? -4 : 0, 0, a ? -38 : -5).applyMatrix4(between(this.hidden, this.world.loc)); NIGHT.flood2.value.set(c.x, c.y, c.z, a ? 122 : 100); } } if (this.world) { const c = toLocal(this.world.loc, new THREE.Vector3(285, 0, -775)); NIGHT.flood3.value.set(c.x, 0, c.z, 125); } u.turn.value = this.turn || 0;
    this.sun.color.set(L.sun); this.sun.intensity = L.power; this.dir = dir;
    this.scene.fog = new THREE.FogExp2(L.fog, L.fd);
    this.renderer.toneMappingExposure = L.exp; this.hemi.intensity = L.hemi; this.bloom.strength = L.bloom;
    this.grade.uniforms.uSat.value = L.sat; this.grade.uniforms.uLift.value.set(...L.lift);
    const s = new THREE.Scene(); s.add(this.sky);
    this.env?.dispose(); this.env = this.pmrem.fromScene(s, 0, 0.1, 10); this.scene.environment = this.env.texture;
    this.scene.add(this.sky);
    this.fitShadow();
  }
  fitShadow() { // the scenery is static, so one large map is rendered only when the light changes
    const c = this.sun.shadow.camera, R = this.shadowRadius || 120;
    this.sun.target.position.copy(this.shadowCenter || new THREE.Vector3());
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.dir, 260);
    c.left = c.bottom = -R; c.right = c.top = R; c.near = 20; c.far = 520; c.updateProjectionMatrix();
    this.sun.target.updateMatrixWorld(); this.renderer.shadowMap.needsUpdate = true;
  }
  // Both temples and the riverside share one scene. The active temple sits at the origin; everything else is placed around it from the map.
  adopt(river) {
    this.worlds = {}; this.river = river; this.scene.add(river.group); this.lamps = Array.from({ length: 4 }, () => { const l = new THREE.PointLight('#fff', 0, 20, 1.6); this.scene.add(l); return l; }); // always four: changing the number would rebuild every shader
  }
  add(w) { this.worlds[w.loc] = w; w.group.matrixAutoUpdate = false; w.group.visible = false; if (this.world) this.setWorld(this.world, true); }
  drop(w) { delete this.worlds[w.loc]; this.scene.remove(w.group); w.group.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); }); this.setWorld(this.world, true); }
  // Hand geometry to the graphics card and build shaders bit by bit, so that nothing stalls when a temple first comes into view.
  * warm(w) {
    const r = this.renderer, s = this.warmer ||= Object.assign(new THREE.Scene(), { overrideMaterial: new THREE.MeshBasicMaterial() }), t = this.warmTo ||= new THREE.WebGLRenderTarget(1, 1), list = []; s.matrixWorldAutoUpdate = false;
    w.group.traverse((o) => { if (o.geometry) list.push(o); }); let n = 0;
    for (const o of list) { const v = o.visible, c = o.frustumCulled; o.visible = true; o.frustumCulled = false; s.children = [o]; r.setRenderTarget(t); r.render(s, this.camera); r.setRenderTarget(null); s.children = []; o.visible = v; o.frustumCulled = c; if ((n += o.geometry.attributes.position.count) > 30000) { n = 0; yield; } }
  }
  async compile(w) { const r = this.renderer; r.setRenderTarget(this.comp.renderTarget2); const p = r.compileAsync(w.group, this.camera, this.scene); r.setRenderTarget(null); await Promise.race([p, new Promise((ok) => setTimeout(ok, 15000))]); }
  setWorld(b, same) {
    this.world = b; const loc = b.loc, other = this.other = Object.values(this.worlds).find((w) => w !== b); this.turn = FRAMES[loc].a; for (const w of [b, other]) if (w && w.group.parent !== this.scene) this.scene.add(w.group);
    b.group.matrix.identity(); b.group.visible = true; if (other) other.group.matrix.copy(between(other.loc, loc)); this.river.group.matrix.copy(FRAMES[loc].inv);
    for (const g of [b.group, other?.group, this.river.group]) g?.updateMatrixWorld(true); this.hidden = loc === 'arun' ? 'kaew' : 'arun'; if (same) return;
    this.shadowCenter = b.shadowCenter; this.shadowRadius = b.shadowRadius;
    this.lamps.forEach((l, i) => { const s = b.lights[i]; if (s) { l.position.copy(s.p); l.color.set(s.color); l.intensity = s.power; l.distance = s.range; } else l.intensity = 0; });
    if (this.L) this.setLight(this.lightName);
  }
  // Which parts are worth drawing from here: the full second temple only when the drone gets near it.
  follow(cam) {
    const o = this.other, v = this._v ||= new THREE.Vector3(), near = !!o && !this.lite && v.setFromMatrixPosition(o.group.matrix).distanceTo(cam) < (o.group.visible ? 620 : 560);
    if (o) o.group.visible = near; this.river.far[this.hidden].group.visible = !near; this.river.far[this.world.loc].group.visible = false;
    if (near) o.updateLods(v.copy(cam).applyMatrix4(between(this.world.loc, o.loc))); toMap(this.world.loc, cam, v); this.river.updateLods(v);
    const near0 = cam.y > 14 && this.high ? 0.6 : 0.2; if (this.camera.near !== near0) { this.camera.near = near0; this.camera.updateProjectionMatrix(); }
  }
  water(w, d, x, y, z, color = '#5a5a44') {
    this.wn ||= T.waterNormal(); const n = this.wn; n.repeat.set(1, 1);
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.16, metalness: 0, normalMap: n, normalScale: new THREE.Vector2(0.3, 0.3) }); this.mirror = { rt: new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), cam: new THREE.PerspectiveCamera(), y, on: { value: 0 }, m: { value: new THREE.Matrix4() } };
    m.onBeforeCompile = (s) => { // drifting ripples at three scales over a planar reflection
      s.uniforms.wt = this.waterTime; s.uniforms.tMir = { value: this.mirror.rt.texture }; s.uniforms.mOn = this.mirror.on; s.uniforms.mMat = this.mirror.m;
      s.vertexShader = 'uniform mat4 mMat; varying vec4 mUv; varying vec2 wP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vec4 ww = modelMatrix * vec4(transformed, 1.); mUv = mMat * ww; wP = position.xy;');
      s.fragmentShader = 'uniform float wt, mOn; uniform sampler2D tMir; varying vec4 mUv; varying vec2 wP;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>',
        `float far = clamp(length(vViewPosition) / 520., 0., 1.);
         vec3 mapN = texture2D(normalMap, wP / 9. + vec2(wt*.02, wt*.035)).xyz * mix(.75, .1, far) + texture2D(normalMap, wP / 31. + vec2(-wt*.012, wt*.016)).xyz * .85 + texture2D(normalMap, wP / 140. + vec2(wt*.003, -wt*.004)).xyz * .6; mapN = mapN * 2. - vec3(mix(.75, .1, far) + 1.45); 
         mapN.xy *= normalScale * mix(1., .42, far); mapN.z = 1.; normal = normalize(tbn * mapN);`).replace('#include <opaque_fragment>',
        `vec3 vd = normalize(vViewPosition); float fr = .03 + .97 * pow(1. - clamp(dot(normal, vd), 0., 1.), 4.); vec2 ru = mUv.xy / mUv.w + mapN.xy * vec2(.05, .11) * (1. - .6 * far); vec3 rc = vec3(0.); for (int i = -2; i <= 2; i++) rc += texture2D(tMir, clamp(ru + vec2(0., float(i) * .006 * (1. - .7 * far)), .002, .998)).rgb; rc = min(rc / 5., vec3(4.));
         outgoingLight = mix(outgoingLight, outgoingLight * (1. - fr) * .55 + totalDiffuse * .35 + rc * fr * .9, mOn);
         #include <opaque_fragment>`);
    };
    const p = this.river_ = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); p.receiveShadow = true; p.name = 'water'; return p;
  }
  reflect(cam) { // draw the scene upside down for the river, at reduced size, only when the river can be seen clearly
    const M = this.mirror; if (!M) return; const on = !this.lite && this.ambient > 0.9 && cam.position.y > M.y && (this.high || this.nearRiver); M.on.value = on ? 1 : 0; if (!on) return;
    const r = this.renderer, c = M.cam, k = this.mirrorScale || 0.45, w = Math.max(64, Math.round(this.cw * k)), h = Math.max(64, Math.round(this.ch * k)); if (M.rt.width !== w || M.rt.height !== h) M.rt.setSize(w, h);
    const e = cam.matrixWorld.elements, p = new THREE.Vector3(e[12], 2 * M.y - e[13], e[14]), f = new THREE.Vector3(-e[8], e[9], -e[10]), up = new THREE.Vector3(e[4], -e[5], e[6]);
    c.position.copy(p); c.up.copy(up); c.lookAt(p.clone().add(f)); c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix); c.far = cam.far;
    M.m.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -M.y + 0.05).applyMatrix4(c.matrixWorldInverse), q = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), pe = c.projectionMatrix.elements; // clip everything below the water
    const v = new THREE.Vector4((Math.sign(q.x) + pe[8]) / pe[0], (Math.sign(q.y) + pe[9]) / pe[5], -1, (1 + pe[10]) / pe[14]); q.multiplyScalar(2 / q.dot(v)); pe[2] = q.x; pe[6] = q.y; pe[10] = q.z + 1; pe[14] = q.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    this.river_.visible = false; r.setRenderTarget(M.rt); r.clear(); r.render(this.scene, c); r.setRenderTarget(null); this.river_.visible = true;
  }
  // Phones: add the contact shade after four smooth seconds, and take effects away one at a time when frames get long. What was taken away stays away.
  pace(dt) {
    if (this.busy || document.hidden || !this.world) return; const limit = this.fx > 1 ? 0.03 : 0.042;
    if (dt > limit) { this.good = 0; this.slow = (this.slow || 0) + dt; } else { this.slow = Math.max(0, (this.slow || 0) - dt); this.good = dt < 0.0195 ? (this.good || 0) + dt : Math.max(0, (this.good || 0) - dt * 2); }
    if (this.slow > 3) { this.slow = this.good = 0; if (this.fx) { this.top = this.fx - 1; this.effects(this.top); } else if (this.ratio > 0.75) { this.ratio = Math.max(0.75, this.ratio * 0.8); this.resize(); } }
    else if (this.good > 4 && this.fx < this.top) { this.good = 0; this.effects(this.fx + 1); }
  }
  update(dt) {
    if (Q.lite) this.pace(dt); else if (!this.busy && dt > 0.045 && dt < 0.1) { if ((this.slow = (this.slow || 0) + dt) > 5) { this.slow = 0; if (this.lite) this.ratio = Math.max(0.75, this.ratio * 0.8); else { this.lite = true; this.ratio = 1; this.effects(0); } this.resize(); } } else this.slow = Math.max(0, (this.slow || 0) - dt); // weak graphics card: drop the glow, then the extra pixels
    this.waterTime.value += dt; this.sky.material.uniforms.time.value += dt; this.scene.environmentIntensity = this.L.env * this.ambient; this.hemi.intensity = this.L.hemi * this.ambient; this.bloom.strength = this.L.bloom * (0.1 + 0.9 * Math.max(0, this.ambient - 0.38) / 0.62); } // indoors the lamps already light the gold
  render(cam = this.camera) {
    const s = this.renderer.getDrawingBufferSize(this.size ||= new THREE.Vector2());
    if (s.x !== this.cw || s.y !== this.ch) { this.cw = s.x; this.ch = s.y; this.comp.setPixelRatio(1); this.comp.setSize(s.x, s.y); const d = this.comp.renderTarget2; if (d.depthTexture || this.fx > 1) { d.depthTexture?.dispose(); d.dispose(); d.depthTexture = this.shade.depth = this.fx > 1 ? new THREE.DepthTexture(s.x, s.y, THREE.UnsignedIntType) : null; } }
    this.shade.u.P.value.copy(cam.projectionMatrix); this.shade.u.I.value.copy(cam.projectionMatrixInverse);
    this.comp.readBuffer = this.comp.renderTarget2; this.comp.writeBuffer = this.comp.renderTarget1; // an odd number of passes would swap the buffers every frame and leave the contact shade reading last frame's depth: flicker
    this.view.camera = cam; this.reflect(cam); this.comp.render(0);
  }
}
