/** Post-processing chain driver: SSAO, SSR, volumetric light, bloom, grade, FXAA. */
import type { Mat4 } from './glmath';
import type { Prog, SceneTarget, Target } from './glkit';

export interface GradeSettings {
  shadowTint: [number, number, number];
  highTint: [number, number, number];
  lift: [number, number, number];
  saturation: number;
  contrast: number;
}

export function computeGrade(night: number, stress: number): GradeSettings {
  const nightK = night >= 5 ? 1 : 0;
  const s = Math.min(1, Math.max(0, stress));
  const mix3 = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
  const shadowBase: [number, number, number] = nightK ? [0.84, 0.94, 1.14] : [0.94, 0.985, 1.07];
  const highBase: [number, number, number] = nightK ? [1.07, 1.0, 0.92] : [1.06, 1.0, 0.92];
  const liftBase: [number, number, number] = nightK ? [0.003, 0.007, 0.014] : [0.005, 0.006, 0.01];
  return {
    shadowTint: mix3(shadowBase, [1.1, 0.82, 0.8], s * 0.45),
    highTint: mix3(highBase, [1.08, 0.9, 0.86], s * 0.25),
    lift: mix3(liftBase, [0.016, 0.002, 0.003], s * 0.4),
    saturation: 1.05 - s * 0.28,
    contrast: 1.08 + s * 0.06,
  };
}

export interface PostProgs {
  ssao: Prog;
  ssaoBlur: Prog;
  ssr: Prog;
  vol: Prog;
  volBlur: Prog;
  bright: Prog;
  down: Prog;
  up: Prog;
  final: Prog;
  fxaa: Prog;
}

export interface PostInput {
  fsVao: WebGLVertexArrayObject;
  width: number;
  height: number;
  near: number;
  far: number;
  hq: boolean;
  hdr: boolean;
  low: boolean;
  aoComputed: boolean;
  ssrComputed: boolean;
  volComputed: boolean;
  time: number;
  progs: PostProgs;
  scene: SceneTarget;
  ssaoA: Target;
  ssaoB: Target;
  ssrT: Target;
  volA: Target;
  volB: Target;
  bloom: Target[];
  ldr: Target;
  detailTex: WebGLTexture;
  shadowTex: WebGLTexture;
  lensDirt: WebGLTexture;
  proj: Mat4;
  invProj: Mat4;
  shadowVP: Mat4;
  camWorld: Mat4;
  camPos: [number, number, number];
  flashOn: boolean;
  flashPos: [number, number, number];
  flashDir: [number, number, number];
  flashColor: [number, number, number];
  flashRange: number;
  cone: [number, number];
  exposure: number;
  bloomStrength: number;
  grade: GradeSettings;
  stress: number;
  flashCol: [number, number, number];
}

export function runPost(gl: WebGL2RenderingContext, p: PostInput): void {
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.BLEND);
  gl.bindVertexArray(p.fsVao);
  const fsq = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  const bind = (t: Target) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.viewport(0, 0, t.w, t.h);
  };
  const clearTarget = (t: Target) => {
    bind(t);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };

  // 1. SSAO + blur (half resolution).
  if (p.aoComputed) {
    bind(p.ssaoA);
    const pr = p.progs.ssao.use();
    pr.tex('uDepth', 0, gl.TEXTURE_2D, p.scene.depthTex);
    pr.m4('uProj', p.proj);
    pr.m4('uInvProj', p.invProj);
    pr.f('uTime', p.time);
    fsq();
    bind(p.ssaoB);
    const b = p.progs.ssaoBlur.use();
    b.tex('uTex', 0, gl.TEXTURE_2D, p.ssaoA.tex);
    b.v2('uTexel', 1 / p.ssaoA.w, 1 / p.ssaoA.h);
    fsq();
  } else {
    clearTarget(p.ssaoB);
  }

  // 2. Screen-space reflections (half resolution).
  if (p.ssrComputed) {
    bind(p.ssrT);
    const pr = p.progs.ssr.use();
    pr.tex('uScene', 0, gl.TEXTURE_2D, p.scene.tex0);
    pr.tex('uNR', 1, gl.TEXTURE_2D, p.scene.tex1);
    pr.tex('uDepth', 2, gl.TEXTURE_2D, p.scene.depthTex);
    pr.m4('uProj', p.proj);
    pr.m4('uInvProj', p.invProj);
    fsq();
  } else {
    clearTarget(p.ssrT);
  }

  // 3. Flashlight volumetric in-scattering raymarch + blur (half resolution).
  if (p.volComputed) {
    bind(p.volA);
    const pr = p.progs.vol.use();
    pr.tex('uDepth', 0, gl.TEXTURE_2D, p.scene.depthTex);
    pr.tex('uDetail', 1, gl.TEXTURE_2D, p.detailTex);
    pr.tex('uShadowMap', 2, gl.TEXTURE_2D, p.shadowTex);
    pr.m4('uInvProj', p.invProj);
    pr.m4('uCamWorld', p.camWorld);
    pr.m4('uShadowVP', p.shadowVP);
    pr.v3('uCamPos', p.camPos[0], p.camPos[1], p.camPos[2]);
    pr.v3('uFlashPos', p.flashPos[0], p.flashPos[1], p.flashPos[2]);
    pr.v3('uFlashDir', p.flashDir[0], p.flashDir[1], p.flashDir[2]);
    pr.v3('uFlashColor', p.flashColor[0], p.flashColor[1], p.flashColor[2]);
    pr.f('uFlashRange', p.flashRange);
    pr.v2('uFlashCone', p.cone[0], p.cone[1]);
    pr.f('uTime', p.time);
    fsq();
    bind(p.volB);
    const b = p.progs.volBlur.use();
    b.tex('uTex', 0, gl.TEXTURE_2D, p.volA.tex);
    b.v2('uTexel', 1 / p.volA.w, 1 / p.volA.h);
    fsq();
  } else {
    clearTarget(p.volB);
  }

  // 4. Bloom: prefilter, progressive downsample, additive tent upsample.
  const L = p.bloom.length;
  const bloomOn = p.bloomStrength > 0.001 && L > 0;
  if (bloomOn) {
    bind(p.bloom[0]);
    const br = p.progs.bright.use();
    br.tex('uScene', 0, gl.TEXTURE_2D, p.scene.tex0);
    br.tex('uSSR', 1, gl.TEXTURE_2D, p.ssrT.tex);
    br.tex('uVol', 2, gl.TEXTURE_2D, p.volB.tex);
    br.v2('uTexel', 1 / p.width, 1 / p.height);
    br.f('uThreshold', p.hdr ? 0.95 : 0.55);
    br.f('uKnee', p.hdr ? 0.45 : 0.3);
    br.f('uSSROn', p.ssrComputed ? 1 : 0);
    br.f('uVolOn', p.volComputed ? 1 : 0);
    fsq();
    const dn = p.progs.down.use();
    dn.i('uTex', 0);
    for (let i = 1; i < L; i++) {
      bind(p.bloom[i]);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, p.bloom[i - 1].tex);
      dn.v2('uTexel', 1 / p.bloom[i - 1].w, 1 / p.bloom[i - 1].h);
      fsq();
    }
    const up = p.progs.up.use();
    up.i('uTex', 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = L - 1; i >= 1; i--) {
      bind(p.bloom[i - 1]);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, p.bloom[i].tex);
      up.v2('uTexel', 1 / p.bloom[i].w, 1 / p.bloom[i].h);
      fsq();
    }
    gl.disable(gl.BLEND);
  }

  // 5. Final composite: textures + AO + bloom + tonemap + grade -> LDR target.
  bind(p.ldr);
  const fn = p.progs.final.use();
  fn.tex('uScene', 0, gl.TEXTURE_2D, p.scene.tex0);
  fn.tex('uSSR', 1, gl.TEXTURE_2D, p.ssrT.tex);
  fn.tex('uVol', 2, gl.TEXTURE_2D, p.volB.tex);
  fn.tex('uBloom', 3, gl.TEXTURE_2D, p.bloom[0].tex);
  fn.tex('uSSAO', 4, gl.TEXTURE_2D, p.ssaoB.tex);
  fn.tex('uDepth', 5, gl.TEXTURE_2D, p.scene.depthTex);
  fn.tex('uLensDirt', 6, gl.TEXTURE_2D, p.lensDirt);
  fn.v2('uRes', p.ldr.w, p.ldr.h);
  fn.f('uNear', p.near);
  fn.f('uFar', p.far);
  fn.f('uTime', p.time);
  fn.f('uExposure', p.exposure);
  fn.f('uBloomStrength', bloomOn ? p.bloomStrength : 0);
  fn.f('uGrain', p.low ? 0.02 : 0.036);
  fn.f('uVignette', 1.0);
  fn.f('uCA', p.low ? 0.012 : 0.02);
  fn.f('uSaturation', p.grade.saturation);
  fn.f('uContrast', p.grade.contrast);
  fn.f('uAOStr', p.aoComputed ? (p.low ? 0.6 : 0.84) : 0);
  fn.f('uTonemap', p.hdr ? 1 : 0);
  fn.f('uStress', p.stress);
  fn.v3('uShadowTint', p.grade.shadowTint[0], p.grade.shadowTint[1], p.grade.shadowTint[2]);
  fn.v3('uHighTint', p.grade.highTint[0], p.grade.highTint[1], p.grade.highTint[2]);
  fn.v3('uLift', p.grade.lift[0], p.grade.lift[1], p.grade.lift[2]);
  fn.v3('uFlashCol', p.flashCol[0], p.flashCol[1], p.flashCol[2]);
  fsq();

  // 6. FXAA to the canvas.
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, p.width, p.height);
  const fx = p.progs.fxaa.use();
  fx.tex('uTex', 0, gl.TEXTURE_2D, p.ldr.tex);
  fx.v2('uRcp', 1 / p.ldr.w, 1 / p.ldr.h);
  fsq();
  gl.bindVertexArray(null);
  gl.activeTexture(gl.TEXTURE0);
}
