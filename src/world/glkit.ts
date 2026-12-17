/** Low-level WebGL 2 helpers: programs, render targets, mesh upload. */
import type { MeshData } from './geo3d';
import { VERTEX_STRIDE } from './geo3d';

function compile(gl: WebGL2RenderingContext, type: number, src: string, label: string): WebGLShader {
  const s = gl.createShader(type);
  if (!s) throw new Error('Mémoire GPU insuffisante');
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s) || '';
    gl.deleteShader(s);
    throw new Error(`Shader ${label} : ${log}`);
  }
  return s;
}

export function linkProgram(gl: WebGL2RenderingContext, vs: string, fs: string, name: string, defines = ''): WebGLProgram {
  const inj = (s: string) => (defines ? s.replace('#version 300 es', `#version 300 es\n${defines}`) : s);
  const v = compile(gl, gl.VERTEX_SHADER, inj(vs), `${name}/vs`);
  const f = compile(gl, gl.FRAGMENT_SHADER, inj(fs), `${name}/fs`);
  const p = gl.createProgram();
  if (!p) throw new Error('Mémoire GPU insuffisante');
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  gl.deleteShader(v);
  gl.deleteShader(f);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p) || '';
    gl.deleteProgram(p);
    throw new Error(`Programme ${name} : ${log}`);
  }
  return p;
}

/** Thin wrapper over a linked program with cached uniform locations. */
export class Prog {
  readonly program: WebGLProgram;
  private locs = new Map<string, WebGLUniformLocation | null>();

  constructor(private gl: WebGL2RenderingContext, vs: string, fs: string, name: string, defines = '') {
    this.program = linkProgram(gl, vs, fs, name, defines);
  }

  private loc(n: string): WebGLUniformLocation | null {
    let l = this.locs.get(n);
    if (l === undefined) {
      l = this.gl.getUniformLocation(this.program, n);
      this.locs.set(n, l);
    }
    return l;
  }

  use(): this {
    this.gl.useProgram(this.program);
    return this;
  }
  f(n: string, v: number): void {
    this.gl.uniform1f(this.loc(n), v);
  }
  i(n: string, v: number): void {
    this.gl.uniform1i(this.loc(n), v);
  }
  v2(n: string, x: number, y: number): void {
    this.gl.uniform2f(this.loc(n), x, y);
  }
  v3(n: string, x: number, y: number, z: number): void {
    this.gl.uniform3f(this.loc(n), x, y, z);
  }
  v3a(n: string, v: Float32Array): void {
    this.gl.uniform3fv(this.loc(n), v);
  }
  fa(n: string, v: Float32Array): void {
    this.gl.uniform1fv(this.loc(n), v);
  }
  m4(n: string, m: Float32Array): void {
    this.gl.uniformMatrix4fv(this.loc(n), false, m);
  }
  /** Uniform array of mat4 (pass the array name without the index). */
  m4a(n: string, v: Float32Array): void {
    this.gl.uniformMatrix4fv(this.loc(`${n}[0]`), false, v);
  }
  tex(n: string, unit: number, target: number, tex: WebGLTexture | null): void {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(target, tex);
    gl.uniform1i(this.loc(n), unit);
  }
  dispose(): void {
    this.gl.deleteProgram(this.program);
  }
}

export interface Target {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  w: number;
  h: number;
}

export interface SceneTarget {
  fbo: WebGLFramebuffer;
  tex0: WebGLTexture;
  tex1: WebGLTexture;
  depthTex: WebGLTexture;
  w: number;
  h: number;
}

function checkFbo(gl: WebGL2RenderingContext): void {
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`Framebuffer incomplet (0x${status.toString(16)})`);
}

function colorTexture(gl: WebGL2RenderingContext, w: number, h: number, hdr: boolean, nearest: boolean): WebGLTexture {
  const t = gl.createTexture();
  if (!t) throw new Error('Mémoire GPU insuffisante');
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, hdr ? gl.RGBA16F : gl.RGBA8, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, nearest ? gl.NEAREST : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, nearest ? gl.NEAREST : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

function depthTexture(gl: WebGL2RenderingContext, w: number, h: number): WebGLTexture {
  const t = gl.createTexture();
  if (!t) throw new Error('Mémoire GPU insuffisante');
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

/** Single-colour render target (no depth). */
export function makeTarget(gl: WebGL2RenderingContext, w: number, h: number, hdr: boolean): Target {
  const fbo = gl.createFramebuffer();
  if (!fbo) throw new Error('Mémoire GPU insuffisante');
  const tex = colorTexture(gl, w, h, hdr, false);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  checkFbo(gl);
  return { fbo, tex, w, h };
}

export function destroyTarget(gl: WebGL2RenderingContext, t: Target | null): void {
  if (!t) return;
  gl.deleteFramebuffer(t.fbo);
  gl.deleteTexture(t.tex);
}

/** Scene MRT target: colour0 (linear HDR), colour1 (view normal + roughness), depth. */
export function makeSceneTarget(gl: WebGL2RenderingContext, w: number, h: number, hdr: boolean): SceneTarget {
  const fbo = gl.createFramebuffer();
  if (!fbo) throw new Error('Mémoire GPU insuffisante');
  const tex0 = colorTexture(gl, w, h, hdr, false);
  const tex1 = colorTexture(gl, w, h, hdr, true);
  const depthTex = depthTexture(gl, w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex0, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, tex1, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depthTex, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  checkFbo(gl);
  return { fbo, tex0, tex1, depthTex, w, h };
}

export function destroySceneTarget(gl: WebGL2RenderingContext, t: SceneTarget | null): void {
  if (!t) return;
  gl.deleteFramebuffer(t.fbo);
  gl.deleteTexture(t.tex0);
  gl.deleteTexture(t.tex1);
  gl.deleteTexture(t.depthTex);
}

export interface GpuMesh {
  vao: WebGLVertexArrayObject;
  vbo: WebGLBuffer;
  count: number;
}

export function uploadMesh(gl: WebGL2RenderingContext, mesh: MeshData): GpuMesh {
  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  if (!vao || !vbo) throw new Error('Mémoire GPU insuffisante');
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
  const stride = VERTEX_STRIDE * 4;
  const attr = (loc: number, size: number, off: number) => {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off * 4);
  };
  attr(0, 3, 0);
  attr(1, 3, 3);
  attr(2, 2, 6);
  attr(3, 4, 8);
  attr(4, 2, 12);
  attr(5, 1, 14);
  attr(6, 1, 15);
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
  return { vao, vbo, count: mesh.count };
}

export function freeMesh(gl: WebGL2RenderingContext, m: GpuMesh | null): void {
  if (!m) return;
  gl.deleteVertexArray(m.vao);
  gl.deleteBuffer(m.vbo);
}
