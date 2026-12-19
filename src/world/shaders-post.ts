/** GLSL ES 3.00: post-processing chain (SSAO, SSR, volumetric, bloom, grade, FXAA) + dust. */

export const FS_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const HASH = `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}`;

const VIEWPOS = `
vec4 viewPosAt(vec2 uv) {
  float d = texture(uDepth, uv).x;
  vec4 c = vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
  vec4 p = uInvProj * c;
  return vec4(p.xyz / p.w, d);
}`;

export const SSAO_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
uniform sampler2D uDepth;
uniform mat4 uProj;
uniform mat4 uInvProj;
uniform float uTime;
out vec4 o;
${HASH}
${VIEWPOS}
void main() {
  vec2 uv = vUv;
  vec2 tx = 1.0 / vec2(textureSize(uDepth, 0));
  vec4 P = viewPosAt(uv);
  if (P.w >= 0.99999) { o = vec4(1.0); return; }
  vec3 p = P.xyz;
  vec3 dx = viewPosAt(uv + vec2(tx.x * 1.5, 0.0)).xyz - p;
  vec3 dy = viewPosAt(uv + vec2(0.0, tx.y * 1.5)).xyz - p;
  if (dot(dx, dx) > 2.25) dx = vec3(0.0);
  if (dot(dy, dy) > 2.25) dy = vec3(0.0);
  vec3 N = cross(dx, dy);
  float nl = length(N);
  if (nl < 1e-8) { o = vec4(1.0); return; }
  N /= nl;
  if (dot(N, -p) < 0.0) N = -N;
  float ang = hash12(gl_FragCoord.xy + vec2(uTime * 13.0, uTime * 7.0)) * 6.2831853;
  float ca = cos(ang), sa = sin(ang);
  vec3 up = abs(N.z) < 0.95 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 T = normalize(cross(up, N));
  vec3 B = cross(N, T);
  float radius = 0.5;
  float bias = 0.03;
  float occ = 0.0;
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    float r = sqrt((fi + 0.5) / 12.0);
    float a = fi * 2.3999632;
    vec2 disc = vec2(cos(a), sin(a)) * r;
    disc = vec2(disc.x * ca - disc.y * sa, disc.x * sa + disc.y * ca);
    vec3 dir = T * disc.x + B * disc.y + N * sqrt(max(0.0, 1.0 - r * r * 0.85));
    float sc = radius * (0.2 + 0.8 * fract(fi * 0.618 + hash12(gl_FragCoord.xy + vec2(fi)) * 0.37));
    vec3 sp = p + dir * sc;
    vec4 clip = uProj * vec4(sp, 1.0);
    if (clip.w <= 0.0) continue;
    vec2 suv = (clip.xy / clip.w) * 0.5 + 0.5;
    if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) continue;
    vec4 sP = viewPosAt(suv);
    float diff = sP.z - sp.z;
    float rangeCheck = smoothstep(radius, radius * 0.2, abs(sP.z - p.z));
    occ += (diff > bias ? 1.0 : 0.0) * rangeCheck;
  }
  float ao = 1.0 - occ / 12.0;
  ao = pow(clamp(ao, 0.0, 1.0), 1.5);
  o = vec4(ao, ao, ao, 1.0);
}`;

export const SSAO_BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
out vec4 o;
void main() {
  vec2 t = uTexel;
  float s = texture(uTex, vUv).r * 0.25;
  s += (texture(uTex, vUv + vec2(t.x, 0.0)).r + texture(uTex, vUv - vec2(t.x, 0.0)).r + texture(uTex, vUv + vec2(0.0, t.y)).r + texture(uTex, vUv - vec2(0.0, t.y)).r) * 0.125;
  s += (texture(uTex, vUv + t).r + texture(uTex, vUv - t).r + texture(uTex, vUv + vec2(t.x, -t.y)).r + texture(uTex, vUv + vec2(-t.x, t.y)).r) * 0.0625;
  o = vec4(s, s, s, 1.0);
}`;

export const SSR_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uNR;
uniform sampler2D uDepth;
uniform mat4 uProj;
uniform mat4 uInvProj;
out vec4 o;
${HASH}
${VIEWPOS}
void main() {
  vec2 uv = vUv;
  vec4 P = viewPosAt(uv);
  if (P.w >= 0.99999) { o = vec4(0.0); return; }
  vec4 nr = texture(uNR, uv);
  vec3 N = normalize(nr.xyz * 2.0 - 1.0);
  float rough = nr.w;
  if (rough > 0.66) { o = vec4(0.0); return; }
  vec3 p = P.xyz;
  vec3 V = normalize(-p);
  float NoV = max(dot(N, V), 0.0);
  if (NoV < 0.02) { o = vec4(0.0); return; }
  float F = 0.04 + 0.96 * pow(1.0 - NoV, 5.0);
  vec3 jit = vec3(hash12(gl_FragCoord.xy + 3.1), hash12(gl_FragCoord.xy + 7.7), 0.0) - 0.5;
  vec3 R = normalize(reflect(-V, N) + (jit.x * N + jit.y * cross(N, V)) * rough * 0.55);
  float jitter = hash12(gl_FragCoord.xy + 11.3);
  float stepLen = 0.14;
  float t = 0.05 + jitter * 0.08;
  vec3 hitColor = vec3(0.0);
  float hitMask = 0.0;
  float maxDist = mix(10.0, 2.2, rough);
  for (int i = 0; i < 26; i++) {
    vec3 q = p + R * t + N * 0.015;
    vec4 clip = uProj * vec4(q, 1.0);
    if (clip.w <= 0.0) break;
    vec2 suv = (clip.xy / clip.w) * 0.5 + 0.5;
    if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) break;
    vec4 sP = viewPosAt(suv);
    if (sP.w >= 0.99999) { stepLen *= 1.18; t += stepLen; if (t > maxDist) break; continue; }
    float diff = sP.z - q.z;
    float thick = 0.18 + t * 0.09 + rough * 0.4;
    if (diff > 0.02 && diff < thick) {
      float sl = stepLen * 0.5;
      for (int k = 0; k < 3; k++) {
        t -= sl;
        sl *= 0.5;
        vec3 q2 = p + R * t + N * 0.015;
        vec4 c2 = uProj * vec4(q2, 1.0);
        suv = (c2.xy / c2.w) * 0.5 + 0.5;
        float sd = texture(uDepth, clamp(suv, vec2(0.0), vec2(1.0))).x;
        vec4 sc4 = vec4(suv * 2.0 - 1.0, sd * 2.0 - 1.0, 1.0);
        vec4 sp = uInvProj * sc4;
        sp /= sp.w;
        q = q2;
      }
      hitColor = texture(uScene, clamp(suv, vec2(0.0), vec2(1.0))).rgb;
      vec2 e = smoothstep(vec2(0.0), vec2(0.09), suv) * smoothstep(vec2(1.0), vec2(0.91), suv);
      hitMask = clamp(e.x * e.y, 0.0, 1.0);
      break;
    }
    stepLen *= 1.16;
    t += stepLen;
    if (t > maxDist) break;
  }
  float roughFade = smoothstep(0.66, 0.06, rough) * 0.85 + 0.15;
  vec3 col = hitColor * F * hitMask * roughFade;
  o = vec4(col, hitMask * F);
}`;

export const VOL_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
precision highp sampler2DShadow;
in vec2 vUv;
uniform sampler2D uDepth;
uniform sampler2D uDetail;
uniform sampler2DShadow uShadowMap;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform mat4 uShadowVP;
uniform vec3 uCamPos;
uniform vec3 uFlashPos;
uniform vec3 uFlashDir;
uniform vec3 uFlashColor;
uniform float uFlashRange;
uniform vec2 uFlashCone;
uniform float uTime;
out vec4 o;
${HASH}
void main() {
  float depth = texture(uDepth, vUv).x;
  vec4 c = vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 vp = uInvProj * c;
  vp /= vp.w;
  float sceneDist = min(length(vp.xyz), 17.0);
  vec3 rayDirW = normalize(mat3(uCamWorld) * normalize(vp.xyz));
  const int STEPS = 22;
  float stepLen = sceneDist / float(STEPS);
  float jitter = hash12(gl_FragCoord.xy + vec2(uTime * 7.0));
  float t = jitter * stepLen;
  vec3 acc = vec3(0.0);
  for (int i = 0; i < STEPS; i++) {
    vec3 wp = uCamPos + rayDirW * t;
    vec3 Lv = uFlashPos - wp;
    float d = length(Lv);
    if (d < uFlashRange) {
      vec3 L = Lv / max(d, 1e-4);
      float cone = smoothstep(uFlashCone.y, uFlashCone.x, dot(-L, uFlashDir));
      if (cone > 0.001) {
        float att = pow(clamp(1.0 - d / uFlashRange, 0.0, 1.0), 1.2) / (d * d + 0.5);
        att *= smoothstep(0.15, 1.5, d);
        vec4 sp = uShadowVP * vec4(wp, 1.0);
        vec3 proj = sp.xyz / max(sp.w, 1e-4) * 0.5 + 0.5;
        float vis = 1.0;
        if (proj.x > 0.002 && proj.x < 0.998 && proj.y > 0.002 && proj.y < 0.998 && proj.z < 1.0) {
          float a = float(i) * 1.7 + jitter * 6.28;
          vec2 off = vec2(cos(a), sin(a)) * 0.0022;
          vis = 0.5 * (texture(uShadowMap, vec3(proj.xy + off, proj.z - 0.0012)) + texture(uShadowMap, vec3(proj.xy - off, proj.z - 0.0012)));
        }
        vec3 np = wp * 0.42 + vec3(uTime * 0.035, -uTime * 0.02, uTime * 0.028);
        float dens = texture(uDetail, np.xz + vec2(np.y * 0.37)).r;
        dens = 0.45 + dens * 1.1;
        acc += uFlashColor * (cone * att * vis * dens) * stepLen;
      }
    }
    t += stepLen;
  }
  acc *= 0.0032;
  o = vec4(acc, 1.0);
}`;

export const VOL_BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
out vec4 o;
void main() {
  vec2 t = uTexel * 1.5;
  vec3 s = texture(uTex, vUv).rgb * 0.2;
  s += (texture(uTex, vUv + vec2(t.x, 0.0)).rgb + texture(uTex, vUv - vec2(t.x, 0.0)).rgb + texture(uTex, vUv + vec2(0.0, t.y)).rgb + texture(uTex, vUv - vec2(0.0, t.y)).rgb) * 0.1;
  s += (texture(uTex, vUv + t).rgb + texture(uTex, vUv - t).rgb + texture(uTex, vUv + vec2(t.x, -t.y)).rgb + texture(uTex, vUv + vec2(-t.x, t.y)).rgb) * 0.05;
  o = vec4(s, 1.0);
}`;

export const BRIGHT_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uSSR;
uniform sampler2D uVol;
uniform vec2 uTexel;
uniform float uThreshold;
uniform float uKnee;
uniform float uSSROn;
uniform float uVolOn;
out vec4 o;
vec3 tap(vec2 uv) {
  vec3 c = texture(uScene, uv).rgb;
  c += texture(uSSR, uv).rgb * uSSROn;
  c += texture(uVol, uv).rgb * uVolOn;
  return c;
}
void main() {
  vec2 h = uTexel * 0.5;
  vec3 c0 = tap(vUv + vec2(-h.x, -h.y));
  vec3 c1 = tap(vUv + vec2(h.x, -h.y));
  vec3 c2 = tap(vUv + vec2(-h.x, h.y));
  vec3 c3 = tap(vUv + vec2(h.x, h.y));
  vec3 lw = vec3(0.2126, 0.7152, 0.0722);
  float w0 = 1.0 / (1.0 + dot(c0, lw));
  float w1 = 1.0 / (1.0 + dot(c1, lw));
  float w2 = 1.0 / (1.0 + dot(c2, lw));
  float w3 = 1.0 / (1.0 + dot(c3, lw));
  vec3 c = (c0 * w0 + c1 * w1 + c2 * w2 + c3 * w3) / (w0 + w1 + w2 + w3);
  float br = max(c.r, max(c.g, c.b));
  float soft = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
  soft = soft * soft / (4.0 * uKnee + 1e-4);
  float w = max(soft, br - uThreshold) / max(br, 1e-4);
  o = vec4(c * w, 1.0);
}`;

export const DOWN_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
out vec4 o;
void main() {
  vec2 t = uTexel;
  vec3 a = texture(uTex, vUv + t * vec2(-2.0, 2.0)).rgb;
  vec3 b = texture(uTex, vUv + t * vec2(0.0, 2.0)).rgb;
  vec3 c = texture(uTex, vUv + t * vec2(2.0, 2.0)).rgb;
  vec3 d = texture(uTex, vUv + t * vec2(-2.0, 0.0)).rgb;
  vec3 e = texture(uTex, vUv).rgb;
  vec3 f = texture(uTex, vUv + t * vec2(2.0, 0.0)).rgb;
  vec3 g = texture(uTex, vUv + t * vec2(-2.0, -2.0)).rgb;
  vec3 h = texture(uTex, vUv + t * vec2(0.0, -2.0)).rgb;
  vec3 i = texture(uTex, vUv + t * vec2(2.0, -2.0)).rgb;
  vec3 j = texture(uTex, vUv + t * vec2(-1.0, 1.0)).rgb;
  vec3 k = texture(uTex, vUv + t * vec2(1.0, 1.0)).rgb;
  vec3 l = texture(uTex, vUv + t * vec2(-1.0, -1.0)).rgb;
  vec3 m = texture(uTex, vUv + t * vec2(1.0, -1.0)).rgb;
  vec3 r = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  o = vec4(r, 1.0);
}`;

export const UP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
out vec4 o;
void main() {
  vec2 t = uTexel;
  vec3 c = texture(uTex, vUv).rgb * 4.0;
  c += (texture(uTex, vUv + vec2(t.x, 0.0)).rgb + texture(uTex, vUv - vec2(t.x, 0.0)).rgb + texture(uTex, vUv + vec2(0.0, t.y)).rgb + texture(uTex, vUv - vec2(0.0, t.y)).rgb) * 2.0;
  c += texture(uTex, vUv + t).rgb + texture(uTex, vUv - t).rgb + texture(uTex, vUv + vec2(t.x, -t.y)).rgb + texture(uTex, vUv + vec2(-t.x, t.y)).rgb;
  o = vec4(c / 16.0, 1.0);
}`;

export const FINAL_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uSSR;
uniform sampler2D uVol;
uniform sampler2D uBloom;
uniform sampler2D uSSAO;
uniform sampler2D uDepth;
uniform sampler2D uLensDirt;
uniform vec2 uRes;
uniform float uNear;
uniform float uFar;
uniform float uTime;
uniform float uExposure;
uniform float uBloomStrength;
uniform float uGrain;
uniform float uVignette;
uniform float uCA;
uniform float uDof;
uniform float uFocus;
uniform float uSaturation;
uniform float uContrast;
uniform float uAOStr;
uniform float uTonemap;
uniform float uStress;
uniform float uFearProx;
uniform vec3 uShadowTint;
uniform vec3 uHighTint;
uniform vec3 uLift;
uniform vec3 uFlashCol;
out vec4 o;
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float linDepth(float d) {
  float z = d * 2.0 - 1.0;
  return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear));
}
vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main() {
  vec2 c = vUv - 0.5;
  float r2 = dot(c, c);
  vec2 uv = clamp(0.5 + c * (1.0 + r2 * 0.014), vec2(0.001), vec2(0.999));
  // v5.1 — la présence proche tord l’image (ondes lentes + pulsation cardiaque).
  float prox = clamp(uFearProx, 0.0, 1.0);
  float pulse = 0.72 + 0.28 * sin(uTime * 6.4);
  vec2 warp = vec2(
    sin(uv.y * 34.0 + uTime * 4.6) + 0.5 * sin(uv.y * 71.0 - uTime * 3.1),
    cos(uv.x * 27.0 - uTime * 4.1) + 0.5 * cos(uv.x * 59.0 + uTime * 2.7)
  ) * (0.0065 * prox * pulse * (0.35 + r2 * 4.0));
  uv = clamp(uv + warp, vec2(0.001), vec2(0.999));
  // v4.0 — chromatic aberration grows with fear and breathes slightly.
  float fear = uStress * (0.75 + 0.25 * sin(uTime * 17.0));
  vec2 ca = c * r2 * (uCA * (1.0 + fear * 5.0 + prox * 2.6) + fear * 0.0007 + prox * 0.0005);
  vec3 col;
  col.r = texture(uScene, clamp(uv + ca, vec2(0.001), vec2(0.999))).r;
  col.g = texture(uScene, uv).g;
  col.b = texture(uScene, clamp(uv - ca, vec2(0.001), vec2(0.999))).b;

  float dCenter = linDepth(texture(uDepth, uv).x);
  // v4.0 — light depth of field: the eye focuses on the desk distance, the far
  // end of a room and very close surfaces soften. Disabled in low quality /
  // reduced motion (uDof = 0).
  if (uDof > 0.001) {
    float farCoc = clamp((dCenter - uFocus) / 15.0, 0.0, 1.0);
    farCoc = farCoc * farCoc * 0.9 * uDof;
    float nearCoc = clamp((1.5 - dCenter) / 1.4, 0.0, 1.0) * 0.3 * uDof;
    float coc = max(farCoc, nearCoc);
    if (coc > 0.004) {
      vec3 acc = col;
      float wsum = 1.0;
      for (int k = 0; k < 8; k++) {
        float a = float(k) * 0.7853982 + 0.3927;
        vec2 off = vec2(cos(a) / uRes.x, sin(a) / uRes.y) * coc * 3.4;
        vec2 suv = clamp(uv + off, vec2(0.001), vec2(0.999));
        float sd = linDepth(texture(uDepth, suv).x);
        float w = sd >= dCenter - 0.35 ? 1.0 : 0.25;
        acc += texture(uScene, suv).rgb * w;
        wsum += w;
      }
      col = acc / wsum;
    }
  }

  col += texture(uSSR, uv).rgb;
  col += texture(uVol, uv).rgb;

  if (uAOStr > 0.001) {
    vec2 hs = vec2(textureSize(uSSAO, 0));
    vec2 ht = 1.0 / hs;
    vec2 hc = uv * hs - 0.5;
    vec2 i0 = floor(hc);
    vec2 f = hc - i0;
    float dC = dCenter;
    float ao = 0.0;
    float ws = 0.0;
    for (int y = 0; y < 2; y++) {
      for (int x = 0; x < 2; x++) {
        vec2 pc = i0 + vec2(float(x), float(y));
        vec2 huv = clamp((pc + 0.5) * ht, vec2(0.001), vec2(0.999));
        float bw = (x == 0 ? 1.0 - f.x : f.x) * (y == 0 ? 1.0 - f.y : f.y);
        float dS = linDepth(texture(uDepth, huv).x);
        float k = bw / (1.0 + abs(dS - dC) / (dC * 0.045 + 0.02));
        ao += texture(uSSAO, huv).r * k;
        ws += k;
      }
    }
    ao /= max(ws, 1e-4);
    col *= mix(1.0, ao, uAOStr);
  }

  vec3 bloom = texture(uBloom, uv).rgb;
  vec3 dirt = texture(uLensDirt, uv * 0.8 + 0.1).rgb;
  col += bloom * uBloomStrength * (0.85 + dirt * 0.5);

  col *= uExposure;
  if (uTonemap > 0.5) {
    col = aces(max(col, 0.0));
    col = pow(col, vec3(1.0 / 2.2));
  } else {
    col = clamp(col, 0.0, 1.0);
  }

  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(col * uShadowTint, col * uHighTint, smoothstep(0.0, 0.6, l));
  col = (col - 0.42) * uContrast + 0.42;
  float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l2), col, uSaturation);
  col += uLift * (1.0 - col);

  float vig = smoothstep(1.12, 0.3, sqrt(r2) * (uVignette + prox * 0.14 * pulse));
  col *= mix(0.26 - prox * 0.1, 1.0, vig);

  float g = hash12(vUv * uRes + fract(uTime) * 137.0) - 0.5;
  col += g * uGrain * (0.42 + 0.58 * (1.0 - clamp(l2, 0.0, 1.0))) * (1.0 + max(uStress, prox) * 0.9);

  float edge = smoothstep(0.1, 0.52, sqrt(r2));
  col = mix(col, vec3(dot(col, vec3(0.3, 0.59, 0.11))) * vec3(1.08, 0.86, 0.84), uStress * 0.42 * edge + prox * 0.18 * edge);
  col = mix(col, vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))) * vec3(0.92, 0.96, 1.04), prox * 0.16);
  col += uFlashCol * edge;

  col += (hash12(gl_FragCoord.xy + 17.0) - 0.5) / 255.0;
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export const FXAA_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uRcp;
out vec4 o;
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
void main() {
  vec3 rgbNW = texture(uTex, vUv + vec2(-1.0, -1.0) * uRcp).rgb;
  vec3 rgbNE = texture(uTex, vUv + vec2(1.0, -1.0) * uRcp).rgb;
  vec3 rgbSW = texture(uTex, vUv + vec2(-1.0, 1.0) * uRcp).rgb;
  vec3 rgbSE = texture(uTex, vUv + vec2(1.0, 1.0) * uRcp).rgb;
  vec3 rgbM = texture(uTex, vUv).rgb;
  float lNW = luma(rgbNW), lNE = luma(rgbNE), lSW = luma(rgbSW), lSE = luma(rgbSE), lM = luma(rgbM);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
  float dirReduce = max((lNW + lNE + lSW + lSE) * 0.25 * (1.0 / 8.0), 1.0 / 128.0);
  float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
  dir = clamp(dir * rcpDirMin, vec2(-8.0), vec2(8.0)) * uRcp;
  vec3 rgbA = 0.5 * (texture(uTex, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture(uTex, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
  vec3 rgbB = rgbA * 0.5 + 0.25 * (texture(uTex, vUv - dir * 0.5).rgb + texture(uTex, vUv + dir * 0.5).rgb);
  float lB = luma(rgbB);
  vec3 outc = (lB < lMin || lB > lMax) ? rgbA : rgbB;
  o = vec4(outc, 1.0);
}`;

export const DUST_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aSeed;
uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform vec3 uFlashDir;
uniform vec3 uFlashCol;
uniform vec2 uCone;
uniform float uFlashOn;
uniform float uTime;
uniform float uPointScale;
out vec3 vColor;
void main() {
  vec3 box = vec3(6.0, 3.0, 6.0);
  vec3 base = aSeed.xyz * box;
  float sd = aSeed.w;
  vec3 drift = vec3(sin(uTime * 0.13 + sd * 40.0) * 0.25 + uTime * 0.012, sin(uTime * 0.21 + sd * 17.0) * 0.18 - uTime * 0.006, cos(uTime * 0.11 + sd * 23.0) * 0.25 + uTime * 0.009);
  vec3 wp = uCamPos + mod(base + drift - uCamPos, box) - box * 0.5;
  wp.y = clamp(wp.y, 0.12, 3.05);
  vec4 clip = uViewProj * vec4(wp, 1.0);
  gl_Position = clip;
  float dist = max(clip.w, 0.12);
  gl_PointSize = clamp(uPointScale * 0.0052 / dist, 1.0, 4.5);
  vec3 fromCam = normalize(wp - uCamPos);
  float cone = smoothstep(uCone.y * 0.92, uCone.x, dot(fromCam, uFlashDir));
  float lit = uFlashOn * cone / (1.0 + dist * dist * 0.11);
  float tw = 0.5 + 0.5 * sin(uTime * (1.4 + sd * 2.2) + sd * 31.0);
  vColor = (uFlashCol * 0.13 * lit + vec3(0.006, 0.008, 0.011)) * tw;
}`;

export const DUST_FS = `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 o;
void main() {
  vec2 pc = gl_PointCoord - 0.5;
  float r = dot(pc, pc) * 4.0;
  float a = smoothstep(1.0, 0.15, r);
  o = vec4(vColor * a, a);
}`;
