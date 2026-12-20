/** GLSL ES 3.00: geometry passes (PBR forward, MRT, shadows). */

export const MAIN_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
layout(location=3) in vec4 aMisc;
layout(location=4) in vec2 aAnim;
layout(location=5) in float aLayer;
layout(location=6) in float aBone;
uniform mat4 uViewProj;
uniform mat4 uBones[24];
uniform float uSkinned;
uniform float uTime;
out vec3 vPos;
out vec3 vNormal;
out vec2 vUV;
out vec4 vMisc;
out float vLayer;
void main() {
  vec3 p = aPos;
  vec3 nrm = aNormal;
  if (aAnim.x > 0.0) {
    float w = aAnim.x;
    float ph = aAnim.y;
    p.x += sin(uTime * 1.05 + ph) * 0.014 * w;
    p.z += cos(uTime * 0.8 + ph * 1.37) * 0.010 * w;
    p.y += sin(uTime * 1.55 + ph) * 0.0035 * w;
  }
  if (uSkinned > 0.5) {
    mat4 B = uBones[int(clamp(aBone + 0.5, 0.0, 23.0))];
    p = (B * vec4(p, 1.0)).xyz;
    nrm = mat3(B) * nrm;
  }
  vPos = p;
  vNormal = nrm;
  vUV = aUV;
  vMisc = aMisc;
  vLayer = aLayer;
  gl_Position = uViewProj * vec4(p, 1.0);
}`;

export const MAIN_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
precision highp sampler2DShadow;
precision highp samplerCubeShadow;
#define MAXL 24
#define PI 3.14159265359
in vec3 vPos;
in vec3 vNormal;
in vec2 vUV;
in vec4 vMisc;
in float vLayer;
uniform highp sampler2DArray uAlbedo;
uniform highp sampler2DArray uNormalMap;
uniform highp sampler2DArray uORM;
uniform sampler2D uDetail;
uniform sampler2DShadow uShadowMap;
uniform samplerCubeShadow uCube0;
uniform samplerCubeShadow uCube1;
uniform mat4 uShadowVP;
uniform mat4 uView;
uniform vec3 uCamPos;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uAmbSky;
uniform vec3 uAmbGround;
uniform float uTime;
uniform float uGlassLayer;
uniform vec3 uWeather;
uniform float uAlphaMode;
uniform float uShadowEnable;
uniform float uFlashOn;
uniform vec3 uFlashPos;
uniform vec3 uFlashDir;
uniform vec3 uFlashColor;
uniform float uFlashRange;
uniform vec2 uFlashCone;
uniform int uLightCount;
uniform vec3 uLightPos[MAXL];
uniform vec3 uLightCol[MAXL];
uniform vec3 uLightEmit[MAXL];
uniform float uLightRange[MAXL];
uniform float uLightShadow[MAXL];
layout(location=0) out vec4 outColor;
layout(location=1) out vec4 outNR;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float distGGX(float NoH, float a) {
  float a2 = a * a;
  float d = NoH * NoH * (a2 - 1.0) + 1.0;
  return a2 / (PI * d * d + 1e-7);
}
float geomSchlick(float x, float k) {
  return x / (x * (1.0 - k) + k + 1e-6);
}
vec3 fresnelSchlick(float c, vec3 F0) {
  float f = pow(clamp(1.0 - c, 0.0, 1.0), 5.0);
  return F0 + (vec3(1.0) - F0) * f;
}
vec2 envBRDFApprox(float rough, float NoV) {
  const vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022);
  const vec4 c1 = vec4(1.0, 0.0425, 1.04, -0.04);
  vec4 r = rough * c0 + c1;
  float a004 = min(r.x * r.x, exp2(-9.28 * NoV)) * r.x + r.y;
  return vec2(-1.04, 1.04) * a004 + r.zw;
}
float cubeDepth(float dist) {
  float n = 0.08, f = 26.0;
  float z = (-(f + n) / (f - n) + 2.0 * f * n / ((f - n) * dist)) * 0.5 + 0.5;
  return clamp(z, 0.0, 1.0);
}
float pointShadowCube(samplerCubeShadow smp, vec3 Lv, float d, vec3 N) {
  vec3 L = Lv / d;
  float bias = 0.0016 + 0.0032 * (1.0 - abs(dot(N, L)));
  float ref = cubeDepth(d) - bias;
  vec3 up = abs(L.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  vec3 T = normalize(cross(up, L));
  vec3 B = cross(L, T);
  float ang = 0.0085 * (1.0 + d * 0.06);
  float j = hash12(gl_FragCoord.xy) * 6.2831853;
  float sum = 0.0;
  for (int k = 0; k < 9; k++) {
    float a = j + float(k) * 2.3999632;
    float rr = k == 0 ? 0.0 : ang * (0.35 + 0.65 * fract(float(k) * 0.5));
    vec3 Ld = normalize(L + (T * cos(a) + B * sin(a)) * rr);
    sum += texture(smp, vec4(Ld, ref));
  }
  return sum / 9.0;
}
float flashShadow(vec3 P, vec3 N) {
  if (uShadowEnable < 0.5) return 1.0;
  vec4 sp = uShadowVP * vec4(P + N * 0.026, 1.0);
  if (sp.w <= 0.0) return 1.0;
  vec3 proj = sp.xyz / sp.w * 0.5 + 0.5;
  if (proj.x < 0.002 || proj.x > 0.998 || proj.y < 0.002 || proj.y > 0.998 || proj.z > 1.0) return 1.0;
  float d = length(P - uFlashPos);
  float slope = 1.0 - abs(dot(N, (P - uFlashPos) / max(d, 1e-4)));
  float bias = 0.0007 + 0.0016 * slope;
  float radius = mix(1.0, 3.6, clamp(d / 15.0, 0.0, 1.0));
  vec2 texel = 1.0 / vec2(textureSize(uShadowMap, 0));
  float ang = hash12(gl_FragCoord.xy) * 6.2831853;
  float ca = cos(ang), sa = sin(ang);
  float sum = 0.0;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.3999632;
    float rr = sqrt((float(i) + 0.5) / 12.0) * radius;
    vec2 o = vec2(cos(a), sin(a)) * rr;
    vec2 ro = vec2(o.x * ca - o.y * sa, o.x * sa + o.y * ca);
    sum += texture(uShadowMap, vec3(proj.xy + ro * texel, proj.z - bias));
  }
  return sum / 12.0;
}
void main() {
  float layer = floor(vLayer + 0.5);
  vec4 albTex = texture(uAlbedo, vec3(vUV, layer));
  if (uAlphaMode > 0.5 && albTex.a < 0.03) discard;
  vec3 albedo = pow(albTex.rgb, vec3(2.2));
  vec3 nm = texture(uNormalMap, vec3(vUV, layer)).xyz * 2.0 - 1.0;
  vec4 orm = texture(uORM, vec3(vUV, layer));
  float aoTex = orm.r;
  float rough = vMisc.y < 0.0 ? orm.g : vMisc.y;
  float metal = orm.b;
  float flags = vMisc.w;

  vec3 N = normalize(vNormal);
  vec3 dp1 = dFdx(vPos);
  vec3 dp2 = dFdy(vPos);
  vec2 duv1 = dFdx(vUV);
  vec2 duv2 = dFdy(vUV);
  vec3 dp2perp = cross(dp2, N);
  vec3 dp1perp = cross(N, dp1);
  vec3 T = dp2perp * duv1.x + dp1perp * duv2.x;
  vec3 B = dp2perp * duv1.y + dp1perp * duv2.y;
  float invmax = inversesqrt(max(dot(T, T), dot(B, B)) + 1e-12);
  // v5.6 — finition : grain normal fin, poussière aux angles rasants, micro-rayures et poli.
  vec3 an = abs(N);
  vec2 wuv = an.y > max(an.x, an.z) ? vPos.xz : (an.x > an.z ? vPos.zy : vPos.xy);
  vec4 dA = texture(uDetail, wuv * 0.62);
  vec4 dB = texture(uDetail, wuv * 0.115 + 0.37);
  float nonSkin = mod(flags, 8.0) >= 4.0 ? 0.0 : 1.0;
  nm.xy += ((dA.rg - 0.5) * 0.16 + (dB.rg - 0.5) * 0.09) * nonSkin;
  vec3 Nm = normalize(mat3(T * invmax, B * invmax, N) * vec3(nm.x, nm.y, max(nm.z, 0.2)));
  if (!gl_FrontFacing) Nm = -Nm;
  albedo *= 1.0 + ((dA.r - 0.5) * 0.1 + (dB.g - 0.5) * 0.18) * 0.6;
  albedo *= 0.9 + 0.2 * dB.a;
  float wear = smoothstep(0.45, 0.95, 1.0 - abs(Nm.y)) * (0.55 + 0.45 * dA.g);
  float pits = smoothstep(0.58, 0.92, dA.b) * nonSkin;
  albedo *= 1.0 - wear * 0.07 * (1.0 - metal);
  rough = clamp(rough + (dA.b - 0.5) * 0.11 - wear * 0.045 + pits * 0.06 + (dB.a - 0.5) * 0.07, 0.04, 1.0);
  aoTex *= 0.86 + 0.14 * dA.g;

  float ao = clamp(vMisc.x * aoTex, 0.0, 1.0);
  float skin = mod(flags, 8.0) >= 4.0 ? 1.0 : 0.0;
  float leaf = mod(flags, 4.0) >= 2.0 ? 1.0 : 0.0;
  vec3 V = normalize(uCamPos - vPos);
  vec3 F0 = mix(vec3(0.04), albedo, metal);
  vec3 diffCol = albedo * (1.0 - metal);
  float NoV = max(dot(Nm, V), 0.001);
  float kG = (rough + 1.0) * (rough + 1.0) / 8.0;
  vec3 color = vec3(0.0);

  // Ambient hemisphere + analytic environment specular.
  vec3 irr = mix(uAmbGround, uAmbSky, Nm.y * 0.5 + 0.5) * ao;
  vec3 R = reflect(-V, Nm);
  float Rup = smoothstep(-0.15, 0.85, R.y);
  vec3 envRefl = mix(uAmbGround * 1.9, uAmbSky * 2.3, Rup);
  vec2 AB = envBRDFApprox(rough, NoV);
  vec3 Fenv = F0 * AB.x + vec3(AB.y * (1.0 - rough * 0.55));
  color += diffCol * irr + envRefl * Fenv * ao;

  for (int i = 0; i < MAXL; i++) {
    if (i >= uLightCount) break;
    vec3 Lv = uLightPos[i] - vPos;
    float d2 = dot(Lv, Lv);
    float rng = uLightRange[i];
    if (d2 > rng * rng) continue;
    float d = sqrt(d2);
    vec3 L = Lv / d;
    float ndlRaw = dot(Nm, L);
    float NdotL = max(ndlRaw, 0.0);
    if (NdotL <= 0.0 && leaf < 0.5) continue;
    float win = clamp(1.0 - d / rng, 0.0, 1.0);
    float att = win * win / (d2 + 0.35);
    vec3 radiance = uLightCol[i] * att;
    float sh = 1.0;
    if (uLightShadow[i] > 0.5 && NdotL > 0.0) {
      if (uLightShadow[i] > 1.5) sh = pointShadowCube(uCube1, Lv, d, Nm);
      else sh = pointShadowCube(uCube0, Lv, d, Nm);
    }
    vec3 H = normalize(V + L);
    float NoH = max(dot(Nm, H), 0.0);
    float VoH = max(dot(V, H), 0.0);
    vec3 F = fresnelSchlick(VoH, F0);
    float D = distGGX(NoH, rough);
    float G = geomSchlick(NoV, kG) * geomSchlick(max(NdotL, 0.001), kG);
    vec3 spec = D * G * F / max(4.0 * NoV * NdotL, 0.001);
    vec3 kD = (1.0 - F) * (1.0 - metal);
    float diffL = skin > 0.5 ? clamp((ndlRaw + 0.4) / 1.4, 0.0, 1.0) * 0.85 : NdotL;
    color += radiance * sh * mix(ao, 1.0, 0.45) * (kD * diffCol * (diffL / PI) + spec * NdotL);
    if (leaf > 0.5) {
      float back = max(dot(-Nm, L), 0.0);
      color += radiance * sh * diffCol * back * 0.22 * ao;
    }
  }

  if (uFlashOn > 0.5) {
    vec3 Lv = uFlashPos - vPos;
    float d = length(Lv);
    if (d < uFlashRange && d > 0.001) {
      vec3 L = Lv / d;
      float cosA = dot(-L, uFlashDir);
      float cone = smoothstep(uFlashCone.y, uFlashCone.x, cosA);
      cone *= 0.68 + 0.45 * smoothstep(uFlashCone.x - 0.05, 0.985, cosA);
      if (cone > 0.0015) {
        float win = pow(clamp(1.0 - d / uFlashRange, 0.0, 1.0), 1.2);
        float att = win / (d * d * 0.35 + 1.9);
        float ndlRaw = dot(Nm, L);
        float NdotL = max(ndlRaw, 0.0);
        float sh = flashShadow(vPos, Nm);
        vec3 H = normalize(V + L);
        float NoH = max(dot(Nm, H), 0.0);
        vec3 F = fresnelSchlick(max(dot(V, H), 0.0), F0);
        float D = distGGX(NoH, rough);
        float G = geomSchlick(NoV, kG) * geomSchlick(max(NdotL, 0.001), kG);
        vec3 spec = D * G * F / max(4.0 * NoV * NdotL, 0.001);
        vec3 kD = (1.0 - F) * (1.0 - metal);
        float diffL = skin > 0.5 ? clamp((ndlRaw + 0.4) / 1.4, 0.0, 1.0) * 0.85 : NdotL;
        color += uFlashColor * (cone * att * sh) * (kD * diffCol * (diffL / PI) + spec * NdotL) * mix(ao, 1.0, 0.4);
        if (leaf > 0.5) color += uFlashColor * (cone * att * sh) * diffCol * max(dot(-Nm, L), 0.0) * 0.22 * ao;
      }
    }
  }

  if (vMisc.z > 0.001) {
    float pulse = 0.94 + 0.06 * sin(uTime * 2.1 + vPos.x * 3.0 + vPos.z * 2.0);
    color += albedo * vMisc.z * 2.4 * pulse;
  } else if (vMisc.z < -0.5) {
    int li = int(-vMisc.z - 0.5);
    if (li >= 0 && li < uLightCount) color += albedo * uLightEmit[li];
  }

  // v5.1 / v5.6 — pluie, neige, givre et éclairs procéduraux sur les vitres.
  if (abs(vLayer - uGlassLayer) < 0.5) {
    vec2 guv = clamp(vUV, vec2(0.0), vec2(1.0));
    vec3 skyRef = uAmbSky * 3.0 + vec3(0.02, 0.028, 0.042);
    float sheen = pow(1.0 - clamp(abs(dot(normalize(Nm), normalize(V))), 0.0, 1.0), 2.0);
    float corner = max(smoothstep(0.16, 0.0, guv.x), smoothstep(0.84, 1.0, guv.x));
    float sill = smoothstep(0.14, 0.0, guv.y);
    color = mix(color, skyRef * (0.75 + sheen * 0.8) + color * 0.35, 0.62);
    float rainK = uWeather.x;
    float snowK = uWeather.y;
    float skyFlash = uWeather.z;
    if (rainK > 0.01) {
      float drops = 0.0;
      float beads = 0.0;
      for (int layer = 0; layer < 2; layer++) {
        float fl = float(layer);
        float cols = layer == 0 ? 20.0 : 34.0;
        float spd = layer == 0 ? 0.85 : 1.45;
        float gx = guv.x * cols + fl * 0.37;
        float ci = floor(gx);
        float rnd = hash12(vec2(ci, 5.3 + fl));
        float gy = guv.y * 2.4 - uTime * spd * (0.65 + rnd * 0.55) + rnd * 7.0;
        float fy = fract(gy) - 0.5;
        float fx = fract(gx) - 0.5 - (rnd - 0.5) * 0.35;
        float head = smoothstep(0.14, 0.03, abs(fx)) * smoothstep(0.26, 0.02, abs(fy + 0.12));
        float tail = smoothstep(0.055, 0.0, abs(fx)) * smoothstep(0.0, 0.12, fy) * smoothstep(0.46, 0.1, fy);
        drops += (head + tail * 0.55) * step(0.32, rnd);
        vec2 bst = guv * vec2(26.0 + fl * 12.0, 15.0 + fl * 7.0) + vec2(fl * 3.7, fl * 5.1);
        vec2 bid = floor(bst);
        vec2 bf = fract(bst) - 0.5;
        float brnd = hash12(bid + 9.4);
        vec2 boff = vec2(hash12(bid + 1.7), hash12(bid + 7.3)) - 0.5;
        beads += smoothstep(0.16, 0.05, length(bf - boff * 0.7)) * step(0.58, brnd);
      }
      float mist = (hash12(floor(guv * vec2(90.0, 55.0))) - 0.5) * 0.05 + smoothstep(0.22, 0.0, guv.y) * 0.12 + corner * 0.1 + sill * 0.16;
      color += rainK * drops * (vec3(0.36, 0.52, 0.74) * (0.7 + skyFlash * 4.0) + uAmbSky * 2.2);
      color += rainK * beads * vec3(0.45, 0.6, 0.82) * (0.35 + skyFlash * 2.2) * (0.5 + sheen);
      color += rainK * mist * vec3(0.35, 0.45, 0.58) * (0.5 + skyFlash);
    }
    if (snowK > 0.01) {
      float flakes = 0.0;
      for (int layer = 0; layer < 2; layer++) {
        float fl = float(layer);
        vec2 st = vec2(guv.x * (14.0 + fl * 10.0) + uTime * 0.05 * (1.0 + fl), guv.y * (9.0 + fl * 6.0) + uTime * (0.16 + fl * 0.12));
        vec2 id = floor(st);
        vec2 f = fract(st) - 0.5;
        float rnd = hash12(id + 3.1 + fl * 7.0);
        vec2 off = vec2(hash12(id + 11.2) - 0.5, hash12(id + 23.7) - 0.5) * 0.55;
        float d = length(f - off);
        flakes += smoothstep(0.14, 0.04, d) * step(0.36, rnd);
        flakes += smoothstep(0.3, 0.16, d) * step(0.62, rnd) * 0.25;
      }
      float drift = smoothstep(0.26, 0.0, guv.y) * (0.55 + 0.25 * hash12(floor(guv * vec2(42.0, 22.0))));
      float frost = (corner * 0.55 + sill * 0.75) * (0.6 + 0.4 * hash12(floor(guv * vec2(70.0, 42.0))));
      color += snowK * flakes * vec3(0.62, 0.72, 0.88) * 0.8;
      color += snowK * drift * vec3(0.42, 0.5, 0.62);
      color += snowK * frost * vec3(0.42, 0.52, 0.68) * 0.55;
    }
    color += vec3(0.34, 0.42, 0.56) * skyFlash * (0.45 + 0.55 * guv.y);
    color += skyRef * sheen * sheen * 0.22;
  }

  // v5.6 — profondeur : brume de sol, voile de distance et halo des sources.
  vec3 toCam = uCamPos - vPos;
  float dist = length(toCam);
  vec3 Vn = toCam / max(dist, 1e-4);
  float hf = exp(-max(vPos.y, 0.0) * 0.3);
  float fogHaze = clamp(1.0 - exp(-uFogDensity * dist * 0.35), 0.0, 1.0);
  float fogAmt = clamp(1.0 - exp(-uFogDensity * dist * (0.42 + 0.58 * hf)), 0.0, 1.0);
  vec3 scatter = vec3(0.0);
  for (int i = 0; i < MAXL; i++) {
    if (i >= uLightCount) break;
    vec3 Lv = uLightPos[i] - vPos;
    float d2 = dot(Lv, Lv);
    float rng = uLightRange[i] * 1.25;
    if (d2 > rng * rng) continue;
    float d = sqrt(d2);
    float win = clamp(1.0 - d / rng, 0.0, 1.0);
    float cosT = dot(-Lv / d, Vn);
    float g = 0.4;
    float phase = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cosT, 1.5);
    scatter += uLightCol[i] * (win * win / (d2 + 2.2)) * (0.08 + phase * 0.04);
  }
  if (uFlashOn > 0.5) {
    vec3 Lv = uFlashPos - vPos;
    float d = length(Lv);
    float cosA = dot(-Lv / max(d, 1e-4), uFlashDir);
    float cone = smoothstep(uFlashCone.y * 0.85, uFlashCone.x, cosA);
    float win = clamp(1.0 - d / uFlashRange, 0.0, 1.0);
    scatter += uFlashColor * (cone * win * 0.0009 / (1.0 + d * 0.35));
  }
  color = mix(color, uFogColor * (1.0 + 0.18 * fogHaze) + scatter * 1.25, fogAmt);

  vec3 nv = mat3(uView) * Nm;
  outNR = vec4(nv * 0.5 + 0.5, clamp(rough, 0.03, 1.0));
  outColor = vec4(color, uAlphaMode > 0.5 ? albTex.a : 1.0);
}`;

export const DEPTH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=4) in vec2 aAnim;
layout(location=6) in float aBone;
uniform mat4 uViewProj;
uniform mat4 uBones[24];
uniform float uSkinned;
uniform float uTime;
void main() {
  vec3 p = aPos;
  if (aAnim.x > 0.0) {
    float w = aAnim.x;
    float ph = aAnim.y;
    p.x += sin(uTime * 1.05 + ph) * 0.014 * w;
    p.z += cos(uTime * 0.8 + ph * 1.37) * 0.010 * w;
    p.y += sin(uTime * 1.55 + ph) * 0.0035 * w;
  }
  if (uSkinned > 0.5) {
    mat4 B = uBones[int(clamp(aBone + 0.5, 0.0, 23.0))];
    p = (B * vec4(p, 1.0)).xyz;
  }
  gl_Position = uViewProj * vec4(p, 1.0);
}`;

export const DEPTH_FS = `#version 300 es
precision highp float;
void main() {}
`;
