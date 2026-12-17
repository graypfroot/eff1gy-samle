const WAVE = `
uniform float t;
uniform float lift;
float bend(float x, float l) {
  float s = t * (0.8 + l * 0.17);
  return 0.17 * sin(x * 1.55 + s * 0.5 + l * 2.1) + 0.085 * sin(x * 2.9 - s * 0.41 + l * 1.3) + 0.035 * sin(x * 5.1 + s * 0.63 + l * 4.0);
}
// how far one edge of the sheet sits from the other. it goes through zero on purpose, thats the fold
float spread(float x, float z, float l) {
  float s = t * (0.7 + l * 0.2);
  float a = 0.2 * sin(x * 1.25 + s * 0.33 + l * 1.9) + 0.11 * sin(x * 2.35 - s * 0.27 + l * 3.7) + 0.05;
  return a * z + 0.055 * sin(z * 3.1 + x * 2.0 + s * 0.45 + l) * (0.4 + z);
}
float sheet(float x, float z, float l) {
  return lift - 0.16 - l * 0.05 + bend(x, l) + spread(x, z, l);
}
`;

const MESH_V = `#version 300 es
precision highp float;
in vec2 p;
uniform float layer;
out float lit;
out vec2 at;
${WAVE}
void main() {
  float x = p.x * 1.15;
  float y = sheet(x, p.y, layer);
  float steep = abs(sheet(x, p.y + 0.02, layer) - sheet(x, p.y - 0.02, layer)) / 0.04;
  lit = 0.028 / (steep + 0.045);
  at = vec2(p.x, p.y);
  gl_Position = vec4(x, y, 0.0, 1.0);
}`;

const MESH_F = `#version 300 es
precision highp float;
in float lit;
in vec2 at;
uniform vec3 glow;
uniform float power;
out vec4 color;
void main() {
  float edge = smoothstep(0.0, 0.1, at.y) * smoothstep(1.0, 0.75, at.y);
  float rim = exp(-at.y * 90.0) * 0.16;
  float side = smoothstep(-1.02, -0.45, at.x) * 0.75 + 0.25;
  color = vec4(glow * (lit * edge + rim) * side * power, 1.0);
}`;

const DUST_V = `#version 300 es
precision highp float;
in vec4 s;
in vec2 r;
uniform float t;
uniform float dpr;
out float bright;
out float big;
void main() {
  vec2 home = vec2(s.x + t * 0.004 * (s.w - 0.3), s.z + t * 0.0016 * (r.y - 0.5));
  home += 0.012 * vec2(sin(t * 0.23 + s.y * 50.0), cos(t * 0.19 + s.w * 50.0));
  vec2 at = fract(home) * 2.3 - 1.15;
  float blink = pow(0.5 + 0.5 * sin(t * (0.7 + r.x * 1.9) + s.y * 80.0), 7.0);
  float band = 0.22 + 0.78 * exp(-pow((at.y + 0.12) * 1.75, 2.0));
  vec2 edge = smoothstep(vec2(1.15), vec2(0.98), abs(at));
  big = step(0.94, fract(s.y * 17.3));
  bright = (0.07 + blink) * (0.5 + 0.5 * r.x) * band * edge.x * edge.y;
  gl_PointSize = dpr * (big > 0.5 ? 9.0 + 16.0 * blink : 1.6 + 2.6 * r.x + blink * 1.6);
  gl_Position = vec4(at, 0.0, 1.0);
}`;

const DUST_F = `#version 300 es
precision highp float;
in float bright;
in float big;
uniform vec3 glow;
out vec4 color;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = length(q);
  float a = big > 0.5
    ? exp(-d * d * 42.0) + (exp(-abs(q.x) * 34.0) * exp(-abs(q.y) * 4.2) + exp(-abs(q.y) * 34.0) * exp(-abs(q.x) * 4.2)) * 0.75 * smoothstep(1.0, 0.5, d)
    : smoothstep(1.0, 0.15, d);
  color = vec4(mix(glow, vec3(1.0), 0.75) * a * bright, 1.0);
}`;

const SKY_V = `#version 300 es
in vec2 p;
out vec2 at;
void main() { at = p; gl_Position = vec4(p, 0.0, 1.0); }`;

const SKY_F = `#version 300 es
precision highp float;
in vec2 at;
uniform vec3 tint;
out vec4 color;
float noise(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float down = 0.5 - at.y * 0.5;
  float slant = clamp(down * 0.78 + (at.x * 0.5 + 0.5) * 0.3, 0.0, 1.0);
  vec3 c = mix(tint * 0.14, tint * 1.02, smoothstep(0.05, 1.05, slant));
  c += tint * 0.22 * exp(-pow((at.y + 0.16) * 2.4, 2.0));
  color = vec4(c + (noise(gl_FragCoord.xy) - 0.5) / 160.0, 1.0);
}`;

const LAYERS = 3;
const COLS = 220;
const ROWS = 26;

export function deep(hex: string): [number, number, number] {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lum = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
  const k = Math.min(1, 0.4 / lum);
  return c.map((v) => v * k) as [number, number, number];
}

export function ribbon(canvas: HTMLCanvasElement, opts: { dust?: number; still?: boolean; lift?: number } = {}) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "low-power" });
  if (!gl) return null;
  const dust = opts.dust ?? 900;
  const program = (v: string, f: string) => {
    const p = gl.createProgram()!;
    for (const [kind, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
      const s = gl.createShader(kind)!;
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    return p;
  };
  const uniforms = (p: WebGLProgram, names: string[]) => Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)]));
  const sky = program(SKY_V, SKY_F), mesh = program(MESH_V, MESH_F), specks = program(DUST_V, DUST_F);
  const uSky = uniforms(sky, ["tint"]), uMesh = uniforms(mesh, ["t", "lift", "layer", "glow", "power"]), uDust = uniforms(specks, ["t", "dpr", "glow"]);

  const fill = (p: WebGLProgram, name: string, size: number, data: Float32Array) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const at = gl.getAttribLocation(p, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0);
  };
  const skyVao = gl.createVertexArray();
  gl.bindVertexArray(skyVao);
  fill(sky, "p", 2, new Float32Array([-1, -1, 3, -1, -1, 3]));

  const points = new Float32Array((COLS + 1) * (ROWS + 1) * 2);
  const index = new Uint16Array(COLS * ROWS * 6);
  for (let r = 0, i = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) { points[i++] = (c / COLS) * 2 - 1; points[i++] = r / ROWS; }
  for (let r = 0, i = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const a = r * (COLS + 1) + c, b = a + COLS + 1;
    index.set([a, a + 1, b, b, a + 1, b + 1], i);
    i += 6;
  }
  const meshVao = gl.createVertexArray();
  gl.bindVertexArray(meshVao);
  fill(mesh, "p", 2, points);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);

  const dustVao = gl.createVertexArray();
  gl.bindVertexArray(dustVao);
  fill(specks, "s", 4, Float32Array.from({ length: dust * 4 }, Math.random));
  fill(specks, "r", 2, Float32Array.from({ length: dust * 2 }, Math.random));
  gl.bindVertexArray(null);

  const now = deep("#3a5fb0"), want = [...now];
  let raf = 0, still = !!opts.still, clock = 40, last = 0, crisp = 1, slow = 0;

  const draw = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5) * crisp;
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    const glow = now.map((v) => v * 0.75 + 0.42);
    gl.disable(gl.BLEND);
    gl.useProgram(sky);
    gl.uniform3fv(uSky.tint, now);
    gl.bindVertexArray(skyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(mesh);
    gl.uniform1f(uMesh.t, clock);
    gl.uniform1f(uMesh.lift, opts.lift ?? 0);
    gl.uniform3fv(uMesh.glow, glow);
    gl.bindVertexArray(meshVao);
    for (let l = 0; l < LAYERS; l++) {
      gl.uniform1f(uMesh.layer, l);
      gl.uniform1f(uMesh.power, [1, 0.62, 0.4][l]);
      gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
    }
    gl.useProgram(specks);
    gl.uniform1f(uDust.t, clock);
    gl.uniform1f(uDust.dpr, dpr);
    gl.uniform3fv(uDust.glow, glow);
    gl.bindVertexArray(dustVao);
    gl.drawArrays(gl.POINTS, 0, dust);
  };
  const step = (ms: number) => {
    raf = still ? 0 : requestAnimationFrame(step);
    if (!still && ms - last < 15) return;
    const dt = Math.min(0.05, (ms - last) / 1000 || 0);
    slow = Math.max(0, slow + (ms - last > 30 && ms - last < 500 ? 1 : -0.5));
    if (slow > 60 && crisp > 0.5) { crisp -= 0.25; slow = 0; }
    last = ms;
    if (!still) clock += dt;
    for (let i = 0; i < 3; i++) now[i] += (want[i] - now[i]) * (still ? 1 : Math.min(1, dt * 2.6));
    draw();
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(step); };
  const size = new ResizeObserver(() => still && kick());
  size.observe(canvas);
  kick();
  return {
    tint(hex: string) { deep(hex).forEach((v, i) => (want[i] = v)); kick(); },
    setStill(on: boolean) { still = on; kick(); },
    stop() { cancelAnimationFrame(raf); size.disconnect(); },
  };
}
