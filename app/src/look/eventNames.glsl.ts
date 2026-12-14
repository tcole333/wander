// Explore's inscriptions share the globe's draw, depth and lettering atlas. A thin shaded lip
// around each stroke and a soft falloff in the reflected lamp keep the brass legible over snow.
import { EVENT_ROWS } from './seaNames';

export const EVENT_NAMES_PARS = /* glsl */ `
uniform int lookEventCount;
uniform vec4 lookEventBox[2];
uniform vec4 lookEventInk[2];
`;

export const EVENT_NAMES_LIGHT = /* glsl */ `
  for (int i = 0; i < lookEventCount; ++i) {
    vec4 box = lookEventBox[i];
    vec4 ink = lookEventInk[i];
    vec2 p = (gl_FragCoord.xy - box.xy) * ink.y;
    vec2 halfSize = box.zw * ink.y;
    float d = length(max(abs(p) - halfSize * vec2(0.90, 0.25), 0.0));
    if (d > 42.0) continue;
    float quiet = 1.0 - smoothstep(4.0, 42.0, d);
    float stroke = 0.0;
    float lip = 0.0;
    if (all(lessThan(abs(p), halfSize))) {
      vec2 atlas = vec2(textureSize(lookSeaAtlas, 0));
      vec2 uv = (vec2(ink.x, atlas.y - ${EVENT_ROWS / 2}.0) + vec2(p.x, -p.y)) / atlas;
      float lod = max(0.0, log2(ink.y) - 0.28);
      stroke = textureLod(lookSeaAtlas, uv, lod).r;
      lip = textureLod(lookSeaAtlas, uv - vec2(1.4, 2.2) / atlas, lod).r;
    }
    float opacity = ink.z * (1.0 - lookS.marks.cover);
    float remain = 1.0 - opacity * max(max(stroke, lip), 0.89 * quiet);
    reflectedLight.directDiffuse *= remain;
    reflectedLight.indirectDiffuse *= remain;
    reflectedLight.directSpecular *= remain;
    reflectedLight.indirectSpecular *= remain;
    reflectedLight.indirectDiffuse += vec3(0.84, 0.61, 0.32) * stroke * opacity * ink.w;
  }
`;
