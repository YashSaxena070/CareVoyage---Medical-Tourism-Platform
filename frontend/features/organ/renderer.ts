import { type Model, type Point, POSITION_STEPS } from "./model";
import { DUST_FRAGMENT, DUST_VERTEX, MESH_FRAGMENT, MESH_VERTEX } from "./shaders";

type Color = readonly [number, number, number];

export interface Mood {
  /** Two lights from behind, as "#rrggbb". */
  warm: string;
  cool: string;
  /** Strength of the soap bubble colours. */
  film?: number;
  /** Fine structure of the surface: size in x, y and z, then strength. */
  grain?: readonly [number, number, number, number];
  /** How the model stands at rest, in degrees. */
  turn?: number;
  tilt?: number;
  /** Size on the screen. 1 fills the picture. */
  scale?: number;
  /** Beats per minute, for parts that have a weight, and the point that they move towards. */
  beat?: number;
  core?: Point;
}

export interface Placed {
  x: number;
  y: number;
  /** 1: looks at the visitor, -1: is behind the model. */
  front: number;
}

export interface Options {
  /** No movement of its own: draws only when something changes. */
  still?: boolean;
  /** Runs after every picture, to move labels along with the model. */
  onFrame?: () => void;
  onLost?: () => void;
  /** Also draws when the processor has to do the work of a graphics card. That is too slow for visitors, but fine for one picture. */
  slowly?: boolean;
  /** Number of grains when one model turns into another. */
  grains?: number;
}

interface Mesh {
  model: Model;
  mood: Mood;
  array: WebGLVertexArrayObject;
  buffers: WebGLBuffer[];
}

export const LENS = 5.4;
export const DISTANCE = 6.6;
/** A chosen place comes a little closer. */
export const CLOSER = 1.05;
const CHANGE_SECONDS = 1.9;

const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const smooth = (low: number, high: number, value: number) => {
  const t = clamp((value - low) / (high - low));
  return t * t * (3 - 2 * t);
};
const linear = (hex: string): Color => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2) as unknown as Color;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** The movement of one heart beat: a strong push, then a short second one. */
export function pulse(seconds: number, perMinute: number) {
  const t = (seconds * perMinute) / 60 % 1;
  return smooth(0, 0.08, t) * (1 - smooth(0.1, 0.36, t)) + 0.35 * smooth(0.36, 0.44, t) * (1 - smooth(0.46, 0.68, t));
}

/** Draws one model into a canvas and lets it turn, beat and change into another one. */
export class OrganRenderer {
  readonly canvas: HTMLCanvasElement;
  private readonly options: Options;
  private readonly gl: WebGL2RenderingContext;
  private readonly mesh: WebGLProgram;
  private readonly dust: WebGLProgram;
  private readonly places = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  private readonly cleanup: (() => void)[] = [];
  private now: Mesh | null = null;
  private before: Mesh | null = null;
  private grains: { array: WebGLVertexArrayObject; buffers: WebGLBuffer[]; count: number } | null = null;
  /** Runs from 0 to 1 while a model appears. */
  private flow = 1;
  private time = 0;
  private last = 0;
  private request = 0;
  private visible = true;
  private paused = false;
  private slow = 0;
  private quality = 1;

  private yaw = 0;
  private pitch = 0;
  private zoom = 1;
  /** Both as a share of the largest square in the picture: how much the page allows, and how large the model is at the moment. */
  private room = 1;
  private size = 1;
  private readonly lean = { x: 0, y: 0, toX: 0, toY: 0 };
  private readonly by = { yaw: 0, pitch: 0, speed: 0, held: false, idle: 0 };
  private goal: { yaw: number; pitch: number } | null = null;
  private spot = { at: [0, 0, 0] as Point, power: 0, to: 0, color: [1, 1, 1] as Color };
  private matrix = new Float32Array(9);
  private width = 1;
  private height = 1;
  private settle: ReturnType<typeof setTimeout> | undefined;

  constructor(canvas: HTMLCanvasElement, options: Options = {}) {
    this.canvas = canvas;
    this.options = options;
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power", failIfMajorPerformanceCaveat: !options.slowly });
    if (!gl) throw new Error("There is no graphics card for WebGL 2");
    this.gl = gl;
    this.mesh = this.program(MESH_VERTEX, MESH_FRAGMENT);
    this.dust = this.program(DUST_VERTEX, DUST_FRAGMENT);
    this.listen(canvas, "webglcontextlost", (event) => {
      event.preventDefault();
      cancelAnimationFrame(this.request);
      options.onLost?.();
    });
    this.control();
  }

  // --- What the page can do ---------------------------------------------------

  /** Waits until the graphics card has prepared the shaders. Drawing earlier would hold up the whole page. */
  async prepared() {
    const { gl } = this;
    const background = gl.getExtension("KHR_parallel_shader_compile");
    for (const program of [this.mesh, this.dust]) {
      while (background && !gl.isContextLost() && !gl.getProgramParameter(program, background.COMPLETION_STATUS_KHR)) await new Promise((next) => setTimeout(next, 20));
      if (gl.isContextLost()) throw new Error("The graphics card has stopped");
      if (gl.getProgramParameter(program, gl.LINK_STATUS)) continue;
      throw new Error([gl.getProgramInfoLog(program), ...(gl.getAttachedShaders(program) ?? []).map((shader) => gl.getShaderInfoLog(shader))].join(" "));
    }
  }

  /** Shows a model. The one before dissolves into grains, which then form the new one. `quiet` shows it at once, in its resting position. */
  show(model: Model, mood: Mood, quiet = false) {
    const from = this.now;
    this.drop(this.before);
    this.before = null;
    this.now = this.upload(model, mood);
    this.goal = null;
    this.spot.to = 0;
    this.by.yaw = 0;
    this.by.pitch = 0;
    if (quiet || this.options.still) {
      this.drop(from);
      this.flow = 1;
      this.size = this.room;
      this.spot.power = 0;
      this.yaw = radians(mood.turn ?? 0);
      this.pitch = radians(mood.tilt ?? 0);
    } else {
      this.before = from;
      this.flow = 0;
      this.scatter(from?.model ?? null, from?.mood ?? null);
    }
    this.wake();
  }

  /** Turns the model so that a place on its surface looks at the visitor, and lights it up. `null` returns to the whole view. */
  focus(place: { at: Point; normal: Point; color: string } | null) {
    if (place) {
      const [x, y, z] = place.normal;
      this.goal = { yaw: clamp(-Math.atan2(x, z), -2.6, 2.6) * 0.8, pitch: clamp(Math.atan2(y, Math.hypot(x, z)), -0.9, 0.9) * 0.6 };
      this.spot = { ...this.spot, at: place.at, color: linear(place.color), to: 1 };
    } else {
      this.goal = null;
      this.spot.to = 0;
    }
    this.by.yaw = 0;
    this.by.pitch = 0;
    this.wake();
  }

  /** How much of its picture the model may fill, from 0 to 1. The page needs the rest for text. */
  fit(share: number) {
    if (share === this.room) return;
    this.room = share;
    this.wake();
  }

  /** Turns by a fixed step, for buttons and keys. */
  nudge(yaw: number, pitch = 0) {
    this.by.yaw += yaw;
    this.by.pitch = clamp(this.by.pitch + pitch, -0.9, 0.9);
    this.by.idle = 0;
    this.wake();
  }

  pause(paused: boolean) {
    this.paused = paused;
    this.wake();
  }

  /** Off-screen models rest. */
  setVisible(visible: boolean) {
    this.visible = visible;
    if (visible) this.wake();
    else cancelAnimationFrame(this.request);
  }

  /**
   * The picture follows a new size at once: the page stretches it, and the lens makes up for that. New memory for its
   * pixels is only taken when the size has stayed the same for a moment, because dragging a window changes it all the time.
   */
  resize(width: number, height: number, density = Math.min(window.devicePixelRatio || 1, 2)) {
    if (width < 1 || height < 1) return;
    const first = this.width === 1;
    this.width = width;
    this.height = height;
    const factor = Math.min(density * this.quality, 1800 / Math.max(width, height));
    const fit = () => {
      this.canvas.width = Math.round(width * factor);
      this.canvas.height = Math.round(height * factor);
      this.draw();
    };
    clearTimeout(this.settle);
    if (first) return fit();
    this.draw();
    this.settle = setTimeout(fit, 150);
  }

  /** Where a point of the model is in the picture, in CSS pixels. */
  place(at: Point, normal: Point): Placed {
    const m = this.matrix;
    const s = this.scale();
    const turned = (p: Point) => [0, 1, 2].map((row) => (m[row] ?? 0) * p[0] + (m[row + 3] ?? 0) * p[1] + (m[row + 6] ?? 0) * p[2]) as unknown as Point;
    const [x, y, z] = turned([at[0] * s, at[1] * s, at[2] * s]);
    const [lens, tall] = this.lens();
    const depth = DISTANCE - z;
    return { x: (((x * lens) / depth) * 0.5 + 0.5) * this.width, y: (0.5 - ((y * tall) / depth) * 0.5) * this.height, front: turned(normal)[2] };
  }

  /** The beat of the heart at this moment, from 0 to 1. */
  beat() {
    return this.now?.mood.beat ? pulse(this.time, this.now.mood.beat) : 0;
  }

  /** Draws one picture without any movement, for the still images. */
  still(turn = 0, tilt = 0) {
    this.flow = 1;
    this.yaw = radians((this.now?.mood.turn ?? 0) + turn);
    this.pitch = radians((this.now?.mood.tilt ?? 0) + tilt);
    this.zoom = 1;
    this.draw();
  }

  destroy() {
    clearTimeout(this.settle);
    cancelAnimationFrame(this.request);
    for (const undo of this.cleanup) undo();
    this.drop(this.now);
    this.drop(this.before);
    this.drop(this.grains);
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  // --- Movement ----------------------------------------------------------------

  private control() {
    const { canvas, by, lean } = this;
    let at = { x: 0, y: 0, time: 0 };
    this.listen(canvas, "pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      at = { x: event.clientX, y: event.clientY, time: event.timeStamp };
      by.held = true;
      by.speed = 0;
    });
    this.listen(canvas, "pointermove", (event) => {
      if (!by.held) return;
      const x = (event.clientX - at.x) * 0.0085, y = (event.clientY - at.y) * 0.006;
      by.yaw += x;
      by.pitch = clamp(by.pitch + (event.pointerType === "touch" ? 0 : y), -0.9, 0.9);
      by.speed = by.speed * 0.6 + (x / Math.max(0.008, (event.timeStamp - at.time) / 1000)) * 0.4;
      by.idle = 0;
      at = { x: event.clientX, y: event.clientY, time: event.timeStamp };
      this.wake();
    });
    const release = () => {
      by.held = false;
      if (this.options.still) by.speed = 0;
    };
    this.listen(canvas, "pointerup", release);
    this.listen(canvas, "pointercancel", release);
    if (!this.options.still) {
      this.listen(window, "pointermove", (event) => {
        if (event.pointerType !== "mouse" || !this.visible) return;
        lean.toX = clamp((event.clientX / window.innerWidth) * 2 - 1, -1, 1);
        lean.toY = clamp((event.clientY / window.innerHeight) * 2 - 1, -1, 1);
      });
    }
  }

  private wake() {
    cancelAnimationFrame(this.request);
    if (!this.visible) return;
    this.last = performance.now();
    this.request = requestAnimationFrame(this.step);
  }

  private readonly step = (at: number) => {
    const passed = Math.min(0.05, Math.max(0, (at - this.last) / 1000));
    this.watchSpeed(at - this.last);
    this.last = at;
    const { still } = this.options;
    if (!still && !this.paused) this.time += passed;
    this.move(still ? 1 : passed);
    this.draw();
    if (!still || this.by.held) this.request = requestAnimationFrame(this.step);
  };

  private move(passed: number) {
    const { by, lean, spot } = this;
    const mood = this.now?.mood ?? { turn: 0, tilt: 0 };
    const quick = this.options.still === true;
    const ease = (speed: number) => (quick ? 1 : 1 - Math.exp(-passed * speed));
    if (this.flow < 1) {
      this.flow = Math.min(1, this.flow + passed / CHANGE_SECONDS);
      if (this.flow > 0.55 && this.before) {
        this.drop(this.before);
        this.before = null;
      }
    }
    if (!by.held) {
      by.idle += passed;
      by.yaw += by.speed * passed;
      by.speed *= Math.exp(-passed * 2.6);
      // After a while the model turns back to its best side
      if (!quick && by.idle > 4) {
        const back = Math.exp(-passed * 0.9);
        by.yaw = (((by.yaw + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
        by.yaw *= back;
        by.pitch *= back;
      }
    }
    lean.x += (lean.toX - lean.x) * ease(2.2);
    lean.y += (lean.toY - lean.y) * ease(2.2);
    const calm = this.paused || quick ? 0 : 1;
    const sway = Math.sin(this.time * 0.42) * (this.goal ? 0.09 : 0.3) * (quick ? 0 : 1);
    const rest = this.goal ?? { yaw: radians(mood.turn ?? 0), pitch: radians(mood.tilt ?? 0) };
    const spin = (1 - smooth(0, 1, this.flow)) * -1.5;
    const speed = by.held ? 30 : this.goal ? 3.4 : 5;
    this.yaw += (rest.yaw + by.yaw + sway + lean.x * 0.13 * calm + spin - this.yaw) * ease(speed);
    this.pitch += (rest.pitch + by.pitch + lean.y * 0.08 * calm - this.pitch) * ease(speed);
    this.zoom += ((this.goal ? CLOSER : 1) - this.zoom) * ease(3);
    // The next model may be allowed to be larger. It grows when the one before has gone.
    this.size += ((this.before ? Math.min(this.room, this.size) : this.room) - this.size) * ease(3);
    spot.power += (spot.to - spot.power) * ease(4);
  }

  /** Draws with fewer pixels when the device cannot keep up. */
  private watchSpeed(milliseconds: number) {
    if (this.quality <= 0.5 || milliseconds > 400) return;
    this.slow = this.slow * 0.96 + (milliseconds > 30 ? 0.04 : 0);
    if (this.slow > 0.6) {
      this.slow = 0;
      this.quality *= 0.75;
      this.resize(this.width, this.height);
    }
  }

  // --- Drawing -----------------------------------------------------------------

  private scale() {
    return (this.now?.mood.scale ?? 1) * this.zoom;
  }

  /** The picture shows at least a circle with the radius 1.25 around the model. */
  private lens(): [number, number] {
    const wide = this.width / this.height, lens = LENS * this.size;
    return wide >= 1 ? [lens / wide, lens] : [lens, lens * wide];
  }

  private draw() {
    const { gl, now, before, flow } = this;
    if (!now || gl.isContextLost()) return;
    const [cy, sy, cp, sp] = [Math.cos(this.yaw), Math.sin(this.yaw), Math.cos(this.pitch), Math.sin(this.pitch)];
    this.matrix.set([cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    if (before && flow < 0.55) this.drawMesh(before, smooth(0, 0.5, flow));
    this.drawMesh(now, 1 - smooth(0.48, 0.96, flow));
    if (this.grains && flow < 1) this.drawGrains();
    this.options.onFrame?.();
  }

  private drawMesh({ model, mood, array }: Mesh, gone: number) {
    if (gone >= 1) return;
    const { gl, mesh, spot } = this;
    gl.useProgram(mesh);
    this.camera(mesh);
    const grain = mood.grain ?? [1, 1, 1, 0];
    gl.uniform1f(this.at(mesh, "uUnit"), model.size / POSITION_STEPS);
    gl.uniform1f(this.at(mesh, "uScale"), (mood.scale ?? 1) * this.zoom);
    gl.uniform1f(this.at(mesh, "uBeat"), mood.beat && !this.options.still ? pulse(this.time, mood.beat) * 0.1 : 0);
    gl.uniform3f(this.at(mesh, "uCore"), ...(mood.core ?? [0, 0, 0]));
    gl.uniform1f(this.at(mesh, "uGone"), gone);
    gl.uniform1f(this.at(mesh, "uFilm"), mood.film ?? 0.3);
    gl.uniform4f(this.at(mesh, "uGrain"), ...(grain as [number, number, number, number]));
    gl.uniform3f(this.at(mesh, "uWarm"), ...linear(mood.warm));
    gl.uniform3f(this.at(mesh, "uCool"), ...linear(mood.cool));
    const glow = this.options.still ? 1 : 0.75 + 0.25 * Math.sin(this.time * 3);
    gl.uniform4f(this.at(mesh, "uSpot"), ...spot.at, spot.power * glow);
    gl.uniform3f(this.at(mesh, "uSpotColor"), ...(spot.to > 0 || spot.power > 0.02 ? spot.color : linear(mood.warm)));
    gl.bindVertexArray(array);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
    gl.uniform1f(this.at(mesh, "uGlass"), 0);
    gl.drawElements(gl.TRIANGLES, model.solid, gl.UNSIGNED_INT, 0);
    const glass = model.faces.length - model.solid;
    if (glass > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.uniform1f(this.at(mesh, "uGlass"), 1);
      for (const side of [gl.FRONT, gl.BACK]) {
        gl.cullFace(side);
        gl.drawElements(gl.TRIANGLES, glass, gl.UNSIGNED_INT, model.solid * 4);
      }
      gl.depthMask(true);
    }
    gl.bindVertexArray(null);
  }

  private drawGrains() {
    const { gl, dust, grains } = this;
    if (!grains) return;
    gl.useProgram(dust);
    this.camera(dust);
    gl.uniform1f(this.at(dust, "uFlow"), this.flow);
    gl.uniform1f(this.at(dust, "uTime"), this.time);
    gl.uniform1f(this.at(dust, "uPixel"), (Math.min(this.canvas.width, this.canvas.height) / 100) * 1.5 * this.size);
    gl.uniform1f(this.at(dust, "uDark"), 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.bindVertexArray(grains.array);
    gl.drawArrays(gl.POINTS, 0, grains.count);
    gl.bindVertexArray(null);
    gl.depthMask(true);
  }

  private camera(program: WebGLProgram) {
    const { gl } = this;
    const [lens, tall] = this.lens();
    const near = 1, far = 20;
    gl.uniformMatrix3fv(this.at(program, "uTurn"), false, this.matrix);
    gl.uniform3f(this.at(program, "uShift"), 0, 0, DISTANCE);
    gl.uniform4f(this.at(program, "uLens"), lens, tall, (near + far) / (near - far), (2 * near * far) / (near - far));
  }

  // --- Memory ------------------------------------------------------------------

  private upload(model: Model, mood: Mood): Mesh {
    const { gl } = this;
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    const buffers = [
      this.attribute(0, model.positions, 3, gl.SHORT),
      this.attribute(1, model.normals, 2, gl.SHORT),
      this.attribute(2, model.colors, 4, gl.UNSIGNED_BYTE, true),
      this.attribute(3, model.extras, 4, gl.UNSIGNED_BYTE, true),
    ];
    const faces = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.faces, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { model, mood, array, buffers: [...buffers, faces] };
  }

  private attribute(index: number, data: Int16Array<ArrayBuffer> | Uint8Array<ArrayBuffer> | Float32Array<ArrayBuffer>, size: number, type: number, share = false) {
    const { gl } = this;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, size, type, share, 0, 0);
    return buffer;
  }

  /** Spreads grains over the old model and gives each a place on the new one. Without an old model they come from all around. */
  private scatter(from: Model | null, mood: Mood | null) {
    const { gl, now } = this;
    this.drop(this.grains);
    if (!now) return;
    const count = this.options.grains ?? 6000;
    const pick = (model: Model, scale: number) => {
      const total = model.positions.length / 3;
      const unit = (model.size / POSITION_STEPS) * scale;
      return Array.from({ length: count }, () => {
        const i = Math.floor(Math.random() * total);
        return {
          at: [0, 1, 2].map((k) => (model.positions[i * 3 + k] ?? 0) * unit),
          color: [0, 1, 2].map((k) => 0.25 + ((model.colors[i * 4 + k] ?? 0) / 255) * 0.75),
        };
      }).sort((a, b) => (a.at[1] ?? 0) - (b.at[1] ?? 0));
    };
    const to = pick(now.model, now.mood.scale ?? 1);
    const start = from
      ? pick(from, mood?.scale ?? 1)
      : to.map(({ color }) => {
          const angle = Math.random() * Math.PI * 2, far = 1.5 + Math.random() * 1.6;
          return { at: [Math.cos(angle) * far, (Math.random() - 0.5) * 3, Math.sin(angle) * far * 0.8], color };
        });
    const seeds = Array.from({ length: count * 4 }, () => Math.random());
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    const buffers = [start.flatMap((g) => g.at), to.flatMap((g) => g.at), start.flatMap((g) => g.color), to.flatMap((g) => g.color), seeds].map((data, i) =>
      this.attribute(i, new Float32Array(data), i === 4 ? 4 : 3, gl.FLOAT),
    );
    gl.bindVertexArray(null);
    this.grains = { array, buffers, count };
  }

  private drop(thing: { array: WebGLVertexArrayObject; buffers: WebGLBuffer[] } | null) {
    if (!thing) return;
    for (const buffer of thing.buffers) this.gl.deleteBuffer(buffer);
    this.gl.deleteVertexArray(thing.array);
  }

  private program(vertex: string, fragment: string) {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("The graphics card gives no shader");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    return program;
  }

  private at(program: WebGLProgram, name: string) {
    let known = this.places.get(program);
    if (!known) this.places.set(program, (known = new Map()));
    if (!known.has(name)) known.set(name, this.gl.getUniformLocation(program, name));
    return known.get(name) ?? null;
  }

  private listen<T extends HTMLElement | Window, K extends keyof HTMLElementEventMap>(target: T, type: K | "webglcontextlost", run: (event: HTMLElementEventMap[K]) => void) {
    const handler = run as unknown as EventListener;
    target.addEventListener(type, handler);
    this.cleanup.push(() => target.removeEventListener(type, handler));
  }
}
