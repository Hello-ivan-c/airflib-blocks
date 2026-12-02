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

/**
 * Compiles and links a vertex and a fragment shader; undefined if the browser refuses either.
 * The shaders are let go once linked (the program keeps what it needs), and a refused program
 * is let go too, so nothing is left behind on the graphics card either way.
 */
export function compileProgram(
  gl: WebGLRenderingContext,
  vertex: string,
  fragment: string,
): WebGLProgram | undefined {
  const program = gl.createProgram();
  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertex);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragment);
  let linked = false;
  if (vertexShader && fragmentShader) {
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    linked = Boolean(gl.getProgramParameter(program, gl.LINK_STATUS));
  }
  if (vertexShader) gl.deleteShader(vertexShader);
  if (fragmentShader) gl.deleteShader(fragmentShader);
  if (linked) return program;
  gl.deleteProgram(program);
  return undefined;
}

/** One shader, compiled; undefined (and let go) if the browser refuses it. */
function compileShader(
  gl: WebGLRenderingContext,
  kind: GLenum,
  code: string,
): WebGLShader | undefined {
  const shader = gl.createShader(kind);
  if (!shader) return undefined;
  gl.shaderSource(shader, code);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return undefined;
}
