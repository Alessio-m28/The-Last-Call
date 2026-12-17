/**
 * Public entry point of the 3D renderer. The implementation lives in
 * `engine3d.ts` (scene passes) and `engine-post.ts` (post-processing chain);
 * this module keeps the historical import path used by the rest of the game.
 */
export { Renderer3D, MAX_LIGHTS, LIGHT_SCALE } from './engine3d';
export type { CameraParams, FrameParams, RenderLight, SkinnedDraw } from './engine3d';
export type { GradeSettings } from './engine-post';
export type { Mat4 } from './glmath';
export { mat4Perspective, mat4LookAt, mat4Multiply, mat4Invert } from './glmath';
