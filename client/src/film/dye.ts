/** Dyes the real product photo. The fabric is lit once and tinted; skin, hair and shoes are never touched. WebGL when there is one, plain canvas when there isn't. */
export type RGB = [number, number, number];
export const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
export const SET_W = 762, SET_H = 2094;
/** The layers themselves are larger, so she stays crisp on high-density screens. */
const FULL_W = 1016, FULL_H = 2792;
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

const FS = `precision mediump float; uniform sampler2D b,m; uniform vec3 x,y; uniform float f; varying vec2 v;
vec3 dye(vec3 t,float s){ float l=dot(t,vec3(.21,.72,.07)); return t*(.42+.78*s)+pow(max(s-.55,0.),1.3)*(.10+.22*(1.-l))*(.5+.5*t)+s*.045*(1.-l); }
void main(){ vec4 p=texture2D(b,v); float k=texture2D(m,v).r, s=dot(p.rgb,vec3(.3333)); float e=(v.y-.165)/.77+sin(v.x*7.)*.008, line=f*1.12-.08;
 vec3 c=mix(dye(x,s),dye(y,s),1.-smoothstep(line-.004,line+.004,e)); float g=(f>.001&&f<.999)?exp(-pow((e-line)*150.,2.)):0.; c=mix(c,vec3(.94,.82,.47),g*.95);
 vec3 o=mix(p.rgb,c,k); gl_FragColor=vec4(o*p.a,p.a); }`;

export async function dyer(canvas: HTMLCanvasElement, noGL = false, full = false) {
  const W = full ? FULL_W : SET_W, H = full ? FULL_H : SET_H;
  const [base, mask] = await Promise.all([load("/film/set/base.webp?v=4"), load("/film/set/mask.webp?v=4")]);
  canvas.width = FULL_W; canvas.height = FULL_H;
  const gl = noGL ? null : canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (gl) {
    const sh = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 a; varying vec2 v; void main(){ v=vec2(a.x*.5+.5,.5-a.y*.5); gl_Position=vec4(a,0.,1.); }")); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (gl.getProgramParameter(pr, gl.LINK_STATUS)) {
      gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      [base, mask].forEach((im, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); });
      const U = (n: string) => gl.getUniformLocation(pr, n), ux = U("x"), uy = U("y"), uf = U("f"); gl.uniform1i(U("b"), 0); gl.uniform1i(U("m"), 1);
      let was = ""; return { paint(x: RGB, y: RGB = x, f = 0) { const k = `${x}|${y}|${f.toFixed(3)}`; if (k === was) return; was = k; gl.viewport(0, 0, FULL_W, FULL_H); gl.uniform3fv(ux, x); gl.uniform3fv(uy, y); gl.uniform1f(uf, f); gl.drawArrays(gl.TRIANGLES, 0, 3); }, gl: true };
    }
  }
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d")!, read = (im: HTMLImageElement) => { const t = document.createElement("canvas"); t.width = W; t.height = H; const q = t.getContext("2d", { willReadFrequently: true })!; q.drawImage(im, 0, 0, W, H); return q.getImageData(0, 0, W, H); };
  const B = read(base).data, M = read(mask).data, out = c.createImageData(W, H); let last = "", then = 0, tail = 0;
  const paint = (x: RGB, y: RGB = x, f = 0) => {
    clearTimeout(tail); const t = f > .5 ? y : x, key = t.join(); if (key === last) return; if (last && performance.now() - then < 170) { tail = window.setTimeout(() => paint(x, y, f), 180); return; } last = key; then = performance.now();
    const l = t[0] * .21 + t[1] * .72 + t[2] * .07, L = t.map((v) => Uint8ClampedArray.from({ length: 256 }, (_, i) => { const s = i / 255; return 255 * (v * (.42 + .78 * s) + Math.pow(Math.max(s - .55, 0), 1.3) * (.1 + .22 * (1 - l)) * (.5 + .5 * v) + s * .045 * (1 - l)); }));
    for (let i = 0; i < B.length; i += 4) { const k = M[i] / 255, s = ((B[i] + B[i + 1] + B[i + 2]) / 3) | 0; for (let j = 0; j < 3; j++) out.data[i + j] = B[i + j] * (1 - k) + L[j][s] * k; out.data[i + 3] = B[i + 3]; }
    c.putImageData(out, 0, 0);
  };
  return { paint, gl: false };
}
