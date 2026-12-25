// Moving water for the City canal (the Roblox game has real terrain water there since 2026-12-25): small waves that
// catch the sun and reflect the sky. One flat sheet per canal piece; the waves are only in the light, not in the shape.
import * as THREE from 'three';

const time = { value: 0 };
let material = null;
let reflection = null;
export function setWaterReflection(texture) { reflection = texture; if (material) { material.envMap = texture; material.needsUpdate = true; } }

function waterMaterial() {
  if (material) return material;
  material = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(14 / 255, 84 / 255, 104 / 255, THREE.SRGBColorSpace), roughness: 0.12, metalness: 0.05, envMap: reflection, envMapIntensity: 0.95 });
  material.onBeforeCompile = sh => {
    sh.uniforms.waterTime = time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWater;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vWater = (modelMatrix * vec4(transformed, 1.)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vWater; uniform float waterTime;
      float wHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      float wNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(wHash(i), wHash(i + vec2(1, 0)), f.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1, 1)), f.x), f.y); }
      float wHeight(vec2 p){ float t = waterTime;
        return wNoise(p * .22 + vec2(t * .35, t * .12)) * 1. + wNoise(p * .55 - vec2(t * .3, t * .42)) * .5 + wNoise(p * 1.3 + vec2(-t * .7, t * .5)) * .22; }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        float wFar = 1. / (1. + length(vViewPosition) * .012), wH = wHeight(vWater);
        vec3 wN = normalize(vec3((wH - wHeight(vWater + vec2(.35, 0.))) * 1.5 * wFar, 1., (wH - wHeight(vWater + vec2(0., .35))) * 1.5 * wFar));
        normal = normalize((viewMatrix * vec4(wN, 0.)).xyz);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wCrest = wHeight(vWater) / 1.72;
        diffuseColor.rgb = mix(diffuseColor.rgb * .72, diffuseColor.rgb * 1.2 + vec3(.0, .03, .03), smoothstep(.3, .75, wCrest));`);
  };
  material.customProgramCacheKey = () => 'canal-water';
  return material;
}

// x, z: centre; w, d: size; y: height of the surface (studs)
export function waterSheet(x, y, z, w, d) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), waterMaterial());
  mesh.position.set(x, y, z);
  mesh.name = 'CanalWater';
  mesh.receiveShadow = true;
  mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
  mesh.onBeforeRender = () => { time.value = (performance.now() / 1000) % 10000; };
  return mesh;
}
