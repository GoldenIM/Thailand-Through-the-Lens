import * as THREE from 'three';
// Evening look: warm floodlights on the temple and lit windows in the city, added in the material shaders so no extra lights are needed.
export const NIGHT = { night: { value: 0 }, flood: { value: new THREE.Vector4(0, 0, 0, 100) } }; // flood = centre xyz, radius
const HASH = 'float nh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5); }';

export function litAtNight(m, kind = 'temple') {
  const power = { leaf: 0.05, ground: 0.3, temple: 0.68, metal: 1.25 }[kind] ?? 0.62;
  m.onBeforeCompile = (s) => {
    s.uniforms.night = NIGHT.night; s.uniforms.flood = NIGHT.flood;
    s.vertexShader = 'varying vec3 vNW;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 nw = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        nw = instanceMatrix * nw;
      #endif
      vNW = (modelMatrix * nw).xyz;`);
    s.fragmentShader = `varying vec3 vNW; uniform float night; uniform vec4 flood;\n${HASH}\n` + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (night > 0.) { vec3 wn = inverseTransformDirection(normal, viewMatrix);
      ${kind === 'city' ? `
        float side = 1. - smoothstep(.3, .6, abs(wn.y)); vec3 q = vec3((vNW.x + vNW.z) / 2.6, vNW.y / 3.1, floor(vNW.x / 40.) + floor(vNW.z / 40.)), c = floor(q), f = fract(q);
        float on = step(.70, nh(c)) * step(.2, f.x) * step(f.x, .8) * step(.25, f.y) * step(f.y, .75) * side;
        totalEmissiveRadiance += night * (on * mix(vec3(1., .55, .2), vec3(.85, .9, 1.), step(.8, nh(c + 3.))) * .85 + vec3(.05, .035, .025) * side);` : kind === 'land' ? `
        vec2 r1 = abs(fract(vNW.xz / vec2(24., 72.)) - .5) * vec2(24., 72.); // distance to the mid-line of each block; roads run along the edges
        float e1 = 12. - r1.x, e2 = 36. - r1.y, along = step(e2, e1) > .5 ? vNW.x : vNW.z, e = min(e1 * 1.7, e2);
        float lamp = smoothstep(.5, .0, abs(fract(along / 13.) - .5)); 
        totalEmissiveRadiance += night * vec3(1., .5, .16) * (exp(-e * .75) * (.25 + .8 * lamp) + .012);` : `
        float d = length(vNW.xz - flood.xz) / flood.w, zone = 1. - smoothstep(.75, 1.25, d);
        float face = .16 + 1.05 * max(dot(wn, vec3(.62, -.42, .66)), 0.) + .6 * max(dot(wn, vec3(-.78, -.42, -.46)), 0.) + .2 * max(-wn.y, 0.); // two banks of lamps on the ground
        float rise = .4 + .75 * exp(-max(vNW.y, 0.) / 22.);
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .60, .27) * (night * zone * face * rise * ${power.toFixed(2)} + night * .02);`}
      }`);
  };
  m.customProgramCacheKey = () => 'night-' + kind; return m;
}
