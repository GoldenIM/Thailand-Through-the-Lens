import * as THREE from 'three';
// Evening look: warm floodlights on the temple and lit windows in the city, added in the material shaders so no extra lights are needed.
export const NIGHT = { night: { value: 0 }, flood: { value: new THREE.Vector4(0, 0, 0, 100) }, flood2: { value: new THREE.Vector4(1e5, 0, 0, 100) }, flood3: { value: new THREE.Vector4(1e5, 0, 0, 100) } }; // flood = centre xyz, radius
const HASH = `float nh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5); }
  float nz(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(nh(i),nh(i+vec3(1,0,0)),f.x),mix(nh(i+vec3(0,1,0)),nh(i+vec3(1,1,0)),f.x),f.y),mix(mix(nh(i+vec3(0,0,1)),nh(i+vec3(1,0,1)),f.x),mix(nh(i+vec3(0,1,1)),nh(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
// Age: uneven tone, rain streaks under ledges and dust, so no two bays look the same. Positions are in the temple's own space.
const AGE = {
  temple: `float a1 = nz(vPos * .35), a2 = nz(vPos * vec3(2.6, .22, 2.6)), a3 = nz(vPos * 1.7); float wall = 1. - smoothstep(.55, .9, abs(vNo.y)); float run = smoothstep(.5, .92, a2) * wall;
    diffuseColor.rgb *= mix(1.07, .84, a1) * (1. - .34 * run * (.4 + .6 * a3)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.72, .72, .66), smoothstep(.62, .9, a3) * .45);`,
  metal: `float a1 = nz(vPos * .6), a2 = nz(vPos * vec3(4., .5, 4.)); diffuseColor.rgb *= mix(1.06, .8, a1) * (1. - .22 * smoothstep(.55, .95, a2)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.86, .74, .6), smoothstep(.5, .85, nz(vPos * 1.3)) * .5);`,
  ground: `float a1 = nz(vPos * .09), a2 = nz(vPos * .5), a3 = nz(vPos * 2.3); diffuseColor.rgb *= mix(1.1, .8, a1) * mix(1.05, .9, a2) * mix(1.03, .95, a3);`,
  // glass and ceramic scales pressed over the guardians' armour
  painted: `vec3 q = vObj * uChip; q.y *= .86; vec3 e = abs(vObN); vec2 k = e.y > max(e.x, e.z) ? q.xz : e.x > e.z ? q.zy : q.xy; k.x += mod(floor(k.y), 2.) * .5; vec2 f = fract(k) - .5; float cell = nh(vec3(floor(k), 2.)), rim = smoothstep(.5, .36, max(abs(f.x) + abs(f.y) * .45, abs(f.y)));
    float hue = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)); float on = step(vObj.y, 3.95); diffuseColor.rgb *= mix(1., mix(.55, 1.04 + (cell - .5) * .34, rim), on); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .40, .12), step(.84, cell) * rim * .55 * on * step(.16, hue)); diffuseColor.rgb *= mix(1.05, .85, nz(vPos * .8));`,
  figure: `diffuseColor.rgb *= mix(1.06, .8, nz(vPos * 1.1)) * mix(1.03, .9, nz(vPos * 5.));`,
  gilded: `diffuseColor.rgb *= mix(1.06, .74, nz(vPos * 1.8)) * mix(1.04, .8, nz(vObj * 26.));`,
};

export function litAtNight(m, kind = 'temple') {
  const power = { leaf: 0.05, ground: 0.3, temple: 0.68, metal: 1.25, painted: 0.6, gilded: 1.1 }[kind] ?? 0.62;
  m.onBeforeCompile = (s) => {
    s.uniforms.night = NIGHT.night; s.uniforms.flood = NIGHT.flood; s.uniforms.flood2 = NIGHT.flood2; s.uniforms.flood3 = NIGHT.flood3;
    s.uniforms.uChip = m.userData.chip ||= { value: 34 }; s.vertexShader = 'varying vec3 vNW, vPos, vNo, vObj, vObN;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 nw = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        nw = instanceMatrix * nw;
      #endif
      vNW = (modelMatrix * nw).xyz; vPos = nw.xyz; vObj = position; vObN = normal; vNo = normal;`);
    s.fragmentShader = `varying vec3 vNW, vPos, vNo, vObj, vObN; uniform float uChip; uniform float night; uniform vec4 flood, flood2, flood3;\n${HASH}\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ ${AGE[kind] || ''} }`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (night > 0.) { vec3 wn = inverseTransformDirection(normal, viewMatrix);
      ${kind === 'facade' ? `
        vec2 q = vMapUv * 4., c = floor(q) + floor(vPos.xz / 23.), f = fract(q); float on = step(.62, nh(vec3(c, 1.))) * step(.12, f.x) * step(f.x, .88) * step(.18, f.y) * step(f.y, .78);
        totalEmissiveRadiance += night * (on * mix(vec3(1., .56, .22), vec3(.8, .92, 1.), step(.72, nh(vec3(c, 4.)))) * .7 + diffuseColor.rgb * vec3(1., .62, .3) * .06 * exp(-max(vNW.y, 0.) / 5.));` : kind === 'road' ? `
        vec2 l = abs(fract(vPos.xz / 22.) - .5); float lamp = exp(-dot(l, l) * 26.); totalEmissiveRadiance += night * vec3(1., .5, .17) * (.035 + .26 * lamp);` : kind === 'far' ? `
        totalEmissiveRadiance += night * diffuseColor.rgb * vec3(1., .7, .45) * .035;` : kind === 'city' ? `
        float side = 1. - smoothstep(.3, .6, abs(wn.y)); vec3 q = vec3((vNW.x + vNW.z) / 2.6, vNW.y / 3.1, floor(vNW.x / 40.) + floor(vNW.z / 40.)), c = floor(q), f = fract(q);
        float on = step(.70, nh(c)) * step(.2, f.x) * step(f.x, .8) * step(.25, f.y) * step(f.y, .75) * side;
        totalEmissiveRadiance += night * (on * mix(vec3(1., .55, .2), vec3(.85, .9, 1.), step(.8, nh(c + 3.))) * .85 + vec3(.05, .035, .025) * side);` : kind === 'land' ? `
        vec2 r1 = abs(fract(vNW.xz / vec2(24., 72.)) - .5) * vec2(24., 72.); // distance to the mid-line of each block; roads run along the edges
        float e1 = 12. - r1.x, e2 = 36. - r1.y, along = step(e2, e1) > .5 ? vNW.x : vNW.z, e = min(e1 * 1.7, e2);
        float lamp = smoothstep(.5, .0, abs(fract(along / 13.) - .5)); 
        totalEmissiveRadiance += night * vec3(1., .5, .16) * (exp(-e * .75) * (.25 + .8 * lamp) + .012);` : `
        float d = min(min(length(vNW.xz - flood.xz) / flood.w, length(vNW.xz - flood2.xz) / flood2.w), length(vNW.xz - flood3.xz) / flood3.w), zone = 1. - smoothstep(.75, 1.25, d);
        float face = .16 + 1.05 * max(dot(wn, vec3(.62, -.42, .66)), 0.) + .6 * max(dot(wn, vec3(-.78, -.42, -.46)), 0.) + .2 * max(-wn.y, 0.); // two banks of lamps on the ground
        float rise = .4 + .75 * exp(-max(vNW.y, 0.) / 22.);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .60, .27) * (night * zone * face * rise * ${power.toFixed(2)} + night * .02);`}
      }`);
  };
  m.customProgramCacheKey = () => 'night-' + kind; return m;
}
