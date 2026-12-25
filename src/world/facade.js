// Glass tower walls: window panes, floor bands and thin frames, each pane reflecting the sky a little differently,
// like a real curtain wall. Worked out in the shader from the world position, so it costs no extra shapes or pictures.
// Far away the pattern fades out before it could flicker.
export function addFacade(material) {
  material.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWall; varying vec3 vWallNormal;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wWorld = vec4(transformed, 1.0); vec3 wNormal = objectNormal;
        #ifdef USE_INSTANCING
          wWorld = instanceMatrix * wWorld; wNormal = mat3(instanceMatrix) * wNormal;
        #endif
        vWall = (modelMatrix * wWorld).xyz; vWallNormal = normalize(mat3(modelMatrix) * wNormal);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWall; varying vec3 vWallNormal;
        float wallHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
        float wallFrame, wallPane, wallFade;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 wn = abs(normalize(vWallNormal));
          vec2 cell = vec2((wn.x > wn.z ? vWall.z : vWall.x) / 5.0, vWall.y / 7.0), px = fwidth(cell) + 1e-4, f = fract(cell);
          float side = step(wn.y, 0.5);
          wallFade = side * (1.0 - smoothstep(0.12, 0.42, max(px.x, px.y)));
          vec2 near = min(f, 1.0 - f);
          vec2 line = 1.0 - smoothstep(vec2(0.022, 0.018), vec2(0.022, 0.018) + px, near);
          wallFrame = max(line.x, line.y) * wallFade;
          wallPane = wallHash(floor(cell));
          float band = smoothstep(0.80 - px.y, 0.80 + px.y, f.y);                   // the floor between two storeys
          float grey = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
          vec3 glassColor = mix(vec3(grey), diffuseColor.rgb, 0.72) * 0.62;         // tinted glass: deeper and calmer than paint
          glassColor *= mix(1.0, (0.72 + 0.5 * wallPane) * (1.0 - 0.3 * band), wallFade);
          diffuseColor.rgb = mix(glassColor, vec3(grey * 0.35 + 0.1), wallFrame * 0.75);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.55, wallFrame);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + (viewMatrix * vec4(wallPane - 0.5, (fract(wallPane * 7.0) - 0.5) * 1.4, fract(wallPane * 13.0) - 0.5, 0.0)).xyz * 0.07 * wallFade);`);
  };
  material.customProgramCacheKey = () => 'glass-facade';
  return material;
}
