import * as THREE from 'three';
import { waterNormal } from '../world/textures.js';
import { NIGHT } from './night.js';

export const LIGHTS = {
  dawn: { th: 'รุ่งอรุณ', el: 9, az: 78, sun: '#ffc08a', power: 3.0, zen: '#5b7fb4', hor: '#f6c9a4', env: 0.75, fog: '#d9bfae', fd: 0.0024, exp: 0.95 },
  day: { th: 'กลางวัน', el: 52, az: 140, sun: '#fff3df', power: 3.6, zen: '#4a80bd', hor: '#c9dfee', env: 0.72, fog: '#c4d8e6', fd: 0.0020, exp: 0.86 },
  golden: { th: 'แสงทองยามเย็น', el: 16, az: 246, sun: '#ffb060', power: 3.9, zen: '#4e6fa6', hor: '#f8c98a', env: 0.75, fog: '#dcbd98', fd: 0.0022, exp: 0.95 },
  night: { th: 'ค่ำคืนเปิดไฟวัด', el: 34, az: 118, sun: '#8fa6d8', power: 0.42, zen: '#101b38', hor: '#5b4a5c', env: 0.55, fog: '#3b3446', fd: 0.0021, exp: 1.05, night: 1 },
};

export class Engine {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(65, 1, 0.08, 1800);
    this.sun = new THREE.DirectionalLight(); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06;
    this.scene.add(this.sun, this.sun.target);
    this.sky = this.makeSky(); this.scene.add(this.sky);
    this.pmrem = new THREE.PMREMGenerator(r);
    this.waterTime = { value: 0 };
    this.ambient = 1;
    addEventListener('resize', () => this.resize()); this.resize();
  }
  resize() {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
  }
  makeSky() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { sunDir: { value: new THREE.Vector3() }, zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, time: { value: 0 }, night: NIGHT.night },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 sunDir, zen, hor, sun; uniform float time, night;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.; a*=.5; } return s; }
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); float s=max(dot(v,sunDir),0.);
          vec3 c=mix(hor,zen,pow(y,.48)); c+=sun*(pow(s,9.)*.22+pow(s,180.)*.7);
          if(v.y>.015){ vec2 q=v.xz/(v.y+.12)*1.5+time*.004; float k=smoothstep(.48,.82,fbm(q)); float lit=fbm(q+sunDir.xz*.25);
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
    const el = THREE.MathUtils.degToRad(L.el), az = THREE.MathUtils.degToRad(L.az); // azimuth from north, +x east, -z north
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const u = this.sky.material.uniforms;
    u.sunDir.value.copy(dir); u.zen.value.set(L.zen); u.hor.value.set(L.hor); u.sun.value.set(L.sun);
    NIGHT.night.value = L.night || 0; const sc = this.shadowCenter; if (sc) NIGHT.flood.value.set(sc.x, sc.y, sc.z, this.shadowRadius);
    this.sun.color.set(L.sun); this.sun.intensity = L.power; this.dir = dir;
    this.scene.fog = new THREE.FogExp2(L.fog, L.fd);
    this.renderer.toneMappingExposure = L.exp;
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
  setWorld(b) {
    if (this.world) { this.scene.remove(this.world.group); this.world.group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.name) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
    this.world = b; if (!b) return;
    this.scene.add(b.group); this.shadowCenter = b.shadowCenter; this.shadowRadius = b.shadowRadius;
  }
  water(w, d, x, y, z, color = '#4b4d38') {
    this.wn ||= waterNormal();
    const n = this.wn; n.repeat.set(w / 14, d / 14);
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.1, metalness: 0.15, normalMap: n, normalScale: new THREE.Vector2(0.35, 0.35) });
    m.onBeforeCompile = (s) => { // two drifting wave layers
      s.uniforms.wt = this.waterTime;
      s.fragmentShader = 'uniform float wt;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>',
        `vec3 mapN = texture2D(normalMap, vNormalMapUv + vec2(wt*.012, wt*.02)).xyz + texture2D(normalMap, vNormalMapUv*.37 + vec2(-wt*.009, wt*.011)).xyz - 1.;
         mapN.xy *= normalScale; normal = normalize(tbn * mapN);`);
    };
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); p.receiveShadow = true; p.name = 'water';
    return p;
  }
  update(dt) { this.waterTime.value += dt; this.sky.material.uniforms.time.value += dt; this.scene.environmentIntensity = this.L.env * this.ambient; }
  render(cam = this.camera) { this.renderer.render(this.scene, cam); }
}
