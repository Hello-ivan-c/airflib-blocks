/**
 * glProgram: what every WebGL drawing in airflib shares: a quad that covers the canvas (its
 * vertex shader hands the fragment shader `vUv`, 0–1 across and down), and compiling a program.
 * Docs: https://airflib.com/docs/lib#gl-program
 */

/** Draws a quad over the whole canvas from four corners (0–1); `vUv` runs across and down. */
export const VERTEX = `
attribute vec2 aCorner;
varying vec2 vUv;
void main() {
  vUv = aCorner;
  gl_Position = vec4(aCorner.x * 2.0 - 1.0, 1.0 - aCorner.y * 2.0, 0.0, 1.0);
}`;

/** Compiles and links a vertex and a fragment shader; undefined if the browser refuses either. */
export function compileProgram(
  gl: WebGLRenderingContext,
  vertex: string,
  fragment: string,
): WebGLProgram | undefined {
  const program = gl.createProgram();
  const parts = [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const;
  for (const [kind, code] of parts) {
    const shader = gl.createShader(kind);
    if (!shader) return undefined;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return undefined;
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : undefined;
}
