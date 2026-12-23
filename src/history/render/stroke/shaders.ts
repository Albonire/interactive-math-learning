/**
 * Physical five-tool stroke shaders (WAX, PEN, GEL, PENCIL, LINER) with
 * 32-bone GPU skinning, root-anchored wind sway, 6fps per-stroke arc-length boil,
 * sub-linear zoom width law (uPenLaw), sub-pixel alpha AA (v_thin), tangent-dragged
 * cellulose paper tooth, and tip-progressive arc-length reveal.
 */

export const STROKE_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec2 a_pos;
layout(location = 1) in vec2 a_nrm;
layout(location = 2) in vec2 a_arc;
layout(location = 3) in vec4 a_shape; // hw, seed, born, sway
layout(location = 4) in vec4 a_color; // r, g, b, a
layout(location = 5) in uvec4 a_bind; // flags, press, b0, b1
layout(location = 6) in vec4 a_anim;  // wt, boil, swayPhase, body

uniform vec3 uAff;
uniform vec2 uScreen;
uniform vec4 uAnim; // pivot.xy, angle, bend
uniform vec2 uMove;
uniform float uTime;
uniform float uBoilK;
uniform float uBoil;
uniform float uUnitsPerPx;
uniform float uWind;
uniform vec3 uExtend; // on, pad, apron
uniform float uPenLaw;
uniform float uHasRig;
uniform vec3 uBones[64]; // 32 bones x 2 vec3 rows (affine 2x3)

out vec2 v_p;
out vec2 v_tan;
out vec2 v_uv;      // x: across (-1..1), y: arc s
out vec4 v_meta;    // x: L, y: hw, z: seed, w: born
out vec4 v_color;
out vec4 v_mat;     // x: press, y: thin, z: body, w: capDist
flat out uint v_tool;
flat out uint v_flat;

float h1(float n, float s) {
  return fract(sin(n * 127.1 + s * 311.7) * 43758.5453123);
}

float n1(float x, float s) {
  float i = floor(x);
  float f = fract(x);
  float u = f * f * (3.0 - 2.0 * f);
  return mix(h1(i, s), h1(i + 1.0, s), u) * 2.0 - 1.0;
}

vec2 applyBonePos(uint id, vec2 p) {
  uint k = id * 2u;
  vec3 r0 = uBones[k];
  vec3 r1 = uBones[k + 1u];
  return vec2(dot(r0.xy, p) + r0.z, dot(r1.xy, p) + r1.z);
}

vec2 applyBoneDir(uint id, vec2 d) {
  uint k = id * 2u;
  vec3 r0 = uBones[k];
  vec3 r1 = uBones[k + 1u];
  return vec2(dot(r0.xy, d), dot(r1.xy, d));
}

float toolBoil(uint tool) {
  if (tool == 0u) return 0.18;
  if (tool == 1u) return 0.30;
  if (tool == 2u) return 0.22;
  if (tool == 3u) return 0.24;
  return 0.20;
}

void main() {
  uint flags = a_bind.x;
  float side = (flags & 1u) != 0u ? 1.0 : -1.0;
  uint cap = (flags >> 1u) & 3u;
  uint tool = (flags >> 3u) & 7u;

  vec2 pos = a_pos;
  vec2 nrm = a_nrm;
  float nLen = length(nrm);
  uint isFlat = nLen < 0.01 ? 1u : 0u;

  // 1. 2-bone GPU skinning
  if (uHasRig > 0.5) {
    uint b0 = a_bind.z;
    uint b1 = a_bind.w;
    float wt = a_anim.x;
    vec2 p0 = applyBonePos(b0, pos);
    vec2 p1 = applyBonePos(b1, pos);
    pos = mix(p1, p0, wt);
    if (isFlat == 0u) {
      vec2 n0 = applyBoneDir(b0, nrm);
      vec2 n1v = applyBoneDir(b1, nrm);
      vec2 nb = mix(n1v, n0, wt);
      float nl = length(nb);
      nrm = nl > 1e-5 ? nb / nl : nrm;
    }
  }

  // 2. The grounds run on past the sheet, out to the portal's apron
  if (uExtend.x > 0.5) {
    float pad = uExtend.y;
    float apron = uExtend.z;
    if ((a_bind.x & 64u) != 0u && abs(pos.x) > pad - 24.0) pos.x = sign(pos.x) * apron;
    if ((a_bind.x & 128u) != 0u && abs(pos.y) > pad - 24.0) pos.y = sign(pos.y) * apron;
  }

  // 3. Layer-level rigid or bend animation
  if (abs(uAnim.z) > 1e-5) {
    vec2 d = pos - uAnim.xy;
    float ang = uAnim.z;
    if (uAnim.w > 0.5) ang *= clamp(length(d) / uAnim.w, 0.0, 1.4);
    float c = cos(ang);
    float s = sin(ang);
    pos = vec2(c * d.x - s * d.y, s * d.x + c * d.y) + uAnim.xy;
    if (isFlat == 0u) {
      nrm = vec2(c * nrm.x - s * nrm.y, s * nrm.x + c * nrm.y);
    }
  }
  pos += uMove;

  // 4. Root-anchored wind sway (roots with a_shape.w == 0 never slide)
  float sw = a_shape.w * uWind;
  if (sw > 1e-4) {
    float ph = a_anim.z * 6.2831853;
    float wt = uTime * 0.85;
    float dx = sin(wt * 0.9 + ph) + 0.42 * sin(wt * 2.1 + ph * 1.7);
    float dy = 0.25 * cos(wt * 1.15 + ph * 0.8);
    pos += vec2(dx, dy) * sw;
  }

  // 5. Per-stroke 6fps arc-length boil
  float sArc = a_arc.x;
  float L = max(0.01, a_arc.y);
  float seed = a_shape.y;
  float boilMul = a_anim.y * 2.0;
  vec2 tanDir = isFlat == 0u ? vec2(nrm.y, -nrm.x) : vec2(1.0, 0.0);
  if (uBoil > 1e-4 && boilMul > 1e-3) {
    float bn = n1(sArc / 17.0, seed + uBoilK * 7.13) + 0.45 * n1(sArc / 6.5, seed * 1.7 + uBoilK * 5.77);
    float bAmp = toolBoil(tool) * boilMul * uBoil * uUnitsPerPx;
    if (isFlat == 0u) {
      pos += nrm * (bn * bAmp);
    } else {
      float bn2 = n1(pos.y / 14.0, seed + 13.1 + uBoilK * 5.77);
      pos += vec2(bn, bn2) * (bAmp * 0.55);
    }
  }

  // 6. Sub-linear zoom width scaling (uPenLaw) & sub-pixel AA (v_thin)
  float hw = max(0.15, a_shape.x);
  float scaleLaw = tool == 0u ? mix(uPenLaw, 1.0, clamp((hw - 2.2) / 4.5, 0.0, 1.0)) : uPenLaw;
  float effHw = hw * scaleLaw;
  float minHw = 0.55 * uUnitsPerPx;
  float thin = clamp(effHw / max(1e-5, minHw), 0.0, 1.0);
  float geomHw = max(effHw, minHw);

  float capDist = 0.0;
  if (isFlat == 0u) {
    pos += nrm * (side * geomHw);
    if (cap == 1u) {
      pos -= tanDir * geomHw;
      capDist = -1.0;
    } else if (cap == 2u) {
      pos += tanDir * geomHw;
      capDist = 1.0;
    }
  }

  v_p = pos;
  v_tan = tanDir;
  v_uv = vec2(isFlat == 0u ? side : 0.0, sArc);
  v_meta = vec4(L, geomHw, seed, a_shape.z);
  v_color = a_color;
  v_mat = vec4((float(a_bind.y) / 255.0) * 1.25, thin, a_anim.w, capDist);
  v_tool = tool;
  v_flat = isFlat;

  vec2 sp = uAff.x * pos + uAff.yz;
  gl_Position = vec4(sp.x / uScreen.x * 2.0 - 1.0, 1.0 - sp.y / uScreen.y * 2.0, 0.0, 1.0);
}
`;

export const STROKE_FS = `#version 300 es
precision highp float;

in vec2 v_p;
in vec2 v_tan;
in vec2 v_uv;
in vec4 v_meta;
in vec4 v_color;
in vec4 v_mat;
flat in uint v_tool;
flat in uint v_flat;

uniform sampler2D uTooth;
uniform float uUnitsPerPx;
uniform float uGrainPx;
uniform float uReveal;
uniform float uFade;
uniform float uFlick;
uniform vec3 uLightDir;
uniform vec4 uHaze;
uniform float uSoft;
uniform vec4 uVeil;
uniform vec3 uVeilTo;
uniform vec4 uFocus;
uniform vec3 uWarm;
uniform vec3 uCool;

out vec4 frag;

float h1(float n) {
  return fract(sin(n * 127.1 + 311.7) * 43758.5453123);
}

float n1(float x, float s) {
  float i = floor(x);
  float f = fract(x);
  float u = f * f * (3.0 - 2.0 * f);
  return mix(h1(i + s * 19.1), h1(i + 1.0 + s * 19.1), u);
}

// Zoom-invariant 2-octave cellulose paper tooth dragged subtly along stroke tangent
vec3 sampleTooth(vec2 p, vec2 tanDir, float drag, vec2 shift) {
  float lod = log2(max(1e-6, uUnitsPerPx * uGrainPx));
  float o = floor(lod);
  float fr = smoothstep(0.0, 1.0, lod - o);
  float s0 = exp2(o) * 512.0;
  vec2 q = p - tanDir * (dot(p, tanDir) * drag);
  vec3 a = texture(uTooth, q / s0 + vec2(0.17, 0.43) + shift).rgb;
  vec3 b = texture(uTooth, q / (s0 * 2.0) + vec2(0.61, 0.19) + shift).rgb;
  return mix(a, b, fr);
}

// Multiplier for a point of the drawing: warm near the focus, cool toward the frame.
vec3 lightPool(vec2 p, float sideLight) {
  if (uFocus.w <= 0.001) {
    float shade = smoothstep(0.2, 1.6, dot(clamp(p / 820.0, vec2(-1.0), vec2(1.0)), clamp(p / 820.0, vec2(-1.0), vec2(1.0))) - sideLight * 0.36);
    return mix(vec3(1.0), vec3(0.71, 0.70, 0.82), shade);
  }
  float fr = length((p - uFocus.xy) / max(1.0, uFocus.z));
  float away = smoothstep(0.3, 1.2, fr - sideLight * 0.22) * uFocus.w;
  float near = (1.0 - smoothstep(0.05, 0.62, fr)) * uFocus.w;
  return mix(vec3(1.0), uCool, away) * mix(vec3(1.0), uWarm, near);
}

void main() {
  if (uFade <= 0.004 || uReveal <= 0.001) discard;

  float L = v_meta.x;
  float hw = v_meta.y;
  float seed = v_meta.z;
  float born = v_meta.w;
  float s = v_uv.y;
  float q = v_uv.x;
  float press = v_mat.x;
  float thin = v_mat.y;
  float body = v_mat.z;
  float capDist = v_mat.w;

  // 1. Tip-progressive arc-length reveal
  float revealFade = 1.0;
  if (uReveal < 0.999 && uVeil.w < 0.5) {
    float span = 0.075;
    float rv = clamp((uReveal * (1.0 + span) - born) / span, 0.0, 1.0);
    if (rv <= 0.001) discard;
    if (v_flat == 0u) {
      float tip = rv * L;
      float feather = max(hw * 2.2, uUnitsPerPx * 2.0);
      if (s > tip + feather) discard;
      revealFade = 1.0 - smoothstep(tip - feather * 0.4, tip + feather * 0.8, s);
    } else {
      revealFade = smoothstep(0.0, 0.5, rv);
    }
  }

  // 2. Round cap distance check on ribbon endpoints
  float capMask = 1.0;
  if (v_flat == 0u && abs(capDist) > 0.001) {
    float r = length(vec2(q, capDist));
    float fw = max(fwidth(r), 0.04);
    capMask = 1.0 - smoothstep(1.0 - fw, 1.0 + fw, r);
    if (capMask <= 0.005) discard;
  }

  vec3 col = v_color.rgb;
  float alpha = v_color.a;
  float aq = abs(q);
  float aa = max(fwidth(aq), uUnitsPerPx / max(0.35, hw));
  // Each flat coat meets the paper a little differently: if they all skipped the same
  // pits, a glow of ten thin coats would come out spotted with bare paper.
  vec2 shift = v_flat == 1u ? vec2(h1(seed * 0.37 + 2.1), h1(seed * 0.53 + 9.7)) : vec2(0.0);
  vec3 tooth = sampleTooth(v_p, v_tan, v_tool == 0u ? 0.14 : 0.05, shift);

  float cov = 1.0;

  if (v_tool == 0u) {
    // WAX CRAYON: asymmetric ragged edges, wax crumbs, tip lanes, and cellulose tooth pits
    float eL = 0.78 + 0.22 * n1(s / (hw * 1.45), seed + 3.1);
    float eR = 0.78 + 0.22 * n1(s / (hw * 1.35), seed + 17.9);
    float edge = q < 0.0 ? eL : eR;
    // occasional wax crumbs along stroke edge
    float crumb = step(0.84, h1(floor(s / 34.0) + seed * 11.3)) * 0.14 * n1(s / 5.0, seed + 41.0);
    float lim = clamp(edge + crumb, 0.45, 1.0);
    float softEdge = max(aa * 1.6, 0.08 + uSoft * 0.25);
    float shape = v_flat == 1u ? 1.0 : 1.0 - smoothstep(lim - softEdge, lim + softEdge * 0.6, aq);
    if (shape <= 0.005) discard;

    // worn wax tip grooves (lanes)
    float laneFreq = clamp(hw * 0.42, 1.5, 5.5);
    float lane = 0.5 + 0.5 * sin((q * laneFreq + n1(s / 40.0, seed + 5.7) * 0.6) * 3.14159);
    float groove = mix(1.0, 0.74 + 0.26 * lane, clamp((hw - 1.5) / 6.0, 0.0, 0.65));

    float th = mix(0.62, 0.16, clamp(press, 0.0, 1.15));
    float grain = smoothstep(th - 0.18, th + 0.18, tooth.r * groove);
    float valley = smoothstep(0.18, 0.72, tooth.g + press * 0.35);
    cov = shape * mix(grain, max(grain, valley * 0.78), clamp(press - 0.45, 0.0, 0.65));
    // pale dry drag streaks on wide wax strokes
    float dragNoise = n1(s / 24.0, seed + q * 3.1);
    col = mix(col, col * 1.08 + vec3(0.03), (1.0 - grain) * 0.22 * dragNoise);
    // Pressed hard, wax is burnished into the pits as well: the tooth then shows as a
    // darker grain of the same colour, not as specks of whatever lies beneath.
    // A coat cut to an outline is the ground the rows are laid on, so it covers sooner.
    float burnish = v_flat == 1u ? smoothstep(0.78, 0.92, press) : smoothstep(0.92, 1.12, press);
    cov = max(cov, shape * burnish * 0.86);
    col *= mix(mix(0.94, 0.86, burnish), 1.04, smoothstep(0.1, 0.75, tooth.r));
  } else if (v_tool == 1u) {
    // BALLPOINT PEN: start/end ink pooling blobs, micro roller skips, 5-tier density & violet-copper sheen
    float blobS = step(0.60, h1(seed * 7.3)) * (1.0 - smoothstep(0.0, hw * 4.2, s)) * 0.28;
    float blobE = step(0.86, h1(seed * 13.7 + 4.1)) * smoothstep(L - hw * 3.6, L, s) * 0.22;
    float pool = clamp(blobS + blobE, 0.0, 0.36);

    float lim = clamp(0.86 + pool * 0.38 + 0.08 * (n1(s / 9.0, seed) - 0.5), 0.6, 1.0);
    float shape = v_flat == 1u ? 1.0 : 1.0 - smoothstep(lim - aa * 1.5, lim + aa * 0.9, aq);
    if (shape <= 0.005) discard;

    // rare roller micro-starvation gaps
    float gi = floor(s / 200.0);
    float skip = step(0.93, h1(gi + seed * 31.7)) * smoothstep(0.3, 0.7, fract(s / 200.0)) * (1.0 - smoothstep(0.7, 0.85, fract(s / 200.0)));
    float dens = clamp(press * (0.86 + 0.22 * tooth.r) + pool * 0.55 - skip * 0.48, 0.12, 1.25);

    // 5-tier ink density ramp + subtle metallic ballpoint sheen where ink pools
    vec3 lightInk = mix(col, vec3(0.88, 0.90, 0.96), 0.32);
    vec3 deepInk = col * 0.66;
    col = dens < 0.65 ? mix(lightInk, col, dens / 0.65) : mix(col, deepInk, clamp((dens - 0.65) / 0.6, 0.0, 1.0));
    float sheen = smoothstep(0.88, 1.2, dens) * (1.0 - aq * 0.7) * 0.14;
    col += vec3(0.28, 0.18, 0.42) * sheen;
    cov = shape * smoothstep(0.14, 0.58, tooth.r + dens * 0.42);
  } else if (v_tool == 2u) {
    // GEL PEN: opaque smooth pigment sitting brightly over dark wax or chalkboards
    float lim = 0.92 + 0.06 * (n1(s / 11.0, seed) - 0.5);
    float shape = v_flat == 1u ? 1.0 : 1.0 - smoothstep(lim - aa * 1.4, lim + aa * 0.8, aq);
    if (shape <= 0.005) discard;
    cov = shape * mix(0.86, 0.99, smoothstep(0.1, 0.6, tooth.r + press * 0.45));
    col *= mix(0.97, 1.03, tooth.r);
  } else if (v_tool == 3u) {
    // PENCIL: parabolic radial pressure falloff with crisp paper tooth pickup
    float radial = v_flat == 1u ? 1.0 : clamp(1.0 - aq * aq, 0.0, 1.0);
    float shape = v_flat == 1u ? 1.0 : 1.0 - smoothstep(0.9 - aa * 1.8, 1.0, aq);
    if (shape <= 0.005) discard;
    float pEff = clamp(press * (0.45 + 0.7 * radial), 0.0, 1.15);
    float toothHit = smoothstep(0.58 - pEff * 0.44, 0.82 - pEff * 0.36, tooth.r);
    cov = shape * toothHit * mix(0.55, 0.96, radial);
    col *= mix(0.92, 1.05, tooth.r);
  } else {
    // LINER: technical drafting pen with even edge and delicate fiber absorption
    float lim = 0.90 + 0.04 * (n1(s / 13.0, seed) - 0.5);
    float shape = v_flat == 1u ? 1.0 : 1.0 - smoothstep(lim - aa * 1.3, lim + aa * 0.8, aq);
    if (shape <= 0.005) discard;
    cov = shape * smoothstep(0.12, 0.48, tooth.r + press * 0.48);
  }

  // The light of each drawing gathers on its subject, the portal, warms what is
  // near it and falls away, cooler, toward the frame; raking light catches the ridges.
  vec2 paper = clamp(v_p / 820.0, vec2(-1.0), vec2(1.0));
  float sideLight = dot(paper, uLightDir.xy);
  col *= lightPool(v_p, sideLight);
  col *= 1.0 + 0.085 * sideLight;
  if (v_tool == 0u) {
    float ridge = dot(vec2(-v_tan.y, v_tan.x), uLightDir.xy) * q;
    col *= 1.0 + ridge * 0.14;
  }

  // Atmospheric haze and veil dissolve toward the child scene's air
  if (uHaze.a > 0.001) {
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(col, vec3(luma), uHaze.a * 0.35);
    col = mix(col, uHaze.rgb, uHaze.a);
  }
  if (uVeil.w > 0.5 && uReveal < 0.999) {
    // The veil is lifted stroke by stroke rather than rubbed into a pale smudge:
    // every stroke leaves at its own moment as the opening widens, so the edge
    // stays crisp and reads as crayon taken off the paper.
    vec2 local = (v_p - uVeil.xy) / max(1.0, uVeil.z);
    float radius = mix(-0.17, 1.12, smoothstep(0.0, 1.0, 1.0 - uReveal));
    float stroke = dot(v_p, vec2(0.087, 0.211));
    float streak = 0.008 * sin(stroke) + 0.006 * sin(stroke * 2.36);
    float early = (h1(seed * 3.7 + 1.3) - 0.5) * 0.13;
    float edge = length(local) - radius + early + streak + (tooth.g - 0.5) * 0.045;
    revealFade = smoothstep(-0.006, 0.016, edge);
    float rim = 1.0 - smoothstep(0.0, 0.045, edge);
    col = mix(col * 0.86, col, 1.0 - rim * 0.8);
    col = mix(uVeilTo, col, 0.9 + 0.1 * smoothstep(0.0, 0.03, edge));
  }

  float finalA = clamp(alpha * cov * capMask * thin * revealFade * uFade, 0.0, 1.0);
  if (finalA <= 0.003) discard;
  col = clamp(col * (1.0 + uFlick * 0.18), 0.0, 1.0);
  frag = vec4(col * finalA, finalA);
}
`;
