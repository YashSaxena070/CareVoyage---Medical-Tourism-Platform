/** Reads the packed 3D models. They are written by `tools/organs/build.mjs`; `pack` in `tools/organs/mesh.mjs` describes the format. */

export type Point = readonly [number, number, number];

export interface Model {
  positions: Int16Array<ArrayBuffer>;
  normals: Int16Array<ArrayBuffer>;
  /** Red, green, blue, light that reaches the point. */
  colors: Uint8Array<ArrayBuffer>;
  /** Thinness, weight, gloss, metal. */
  extras: Uint8Array<ArrayBuffer>;
  faces: Uint32Array<ArrayBuffer>;
  /** How many numbers in `faces` belong to the opaque part; the glass follows. */
  solid: number;
  /** The largest distance from the middle, which stands for `POSITION_STEPS` in the positions. */
  size: number;
}

export const POSITION_STEPS = 1023;
/** The number stands in the shader, too. */
export const NORMAL_STEPS = 255;

export function unpack(buffer: ArrayBuffer): Model {
  const bytes = new Uint8Array(buffer);
  const end = bytes.indexOf(10);
  const { corners, solid, glass, size } = JSON.parse(new TextDecoder().decode(bytes.subarray(0, end))) as Record<"corners" | "solid" | "glass" | "size", number>;
  let at = end + 1;

  // Each column is stored on its own, as differences between neighbours
  const read = (target: Int16Array | Uint8Array, width: number, wide: boolean) => {
    for (let c = 0; c < width; c++) {
      for (let i = 0, last = 0; i < corners; i++) {
        const code = (bytes[at + i] ?? 0) | (wide ? (bytes[at + corners + i] ?? 0) << 8 : 0);
        last += (code >>> 1) ^ -(code & 1);
        target[i * width + c] = last;
      }
      at += corners * (wide ? 2 : 1);
    }
  };
  const positions = new Int16Array(corners * 3);
  const normals = new Int16Array(corners * 2);
  const looks = new Uint8Array(corners * 8);
  read(positions, 3, true);
  read(normals, 2, true);
  read(looks, 8, false);

  const colors = new Uint8Array(corners * 4);
  const extras = new Uint8Array(corners * 4);
  for (let i = 0; i < corners; i++) {
    colors.set(looks.subarray(i * 8, i * 8 + 4), i * 4);
    extras.set(looks.subarray(i * 8 + 4, i * 8 + 8), i * 4);
  }

  // Four corners per face, which make two triangles
  const count = solid + glass;
  const quads = new Uint32Array(count * 4);
  for (let c = 0; c < 4; c++) {
    for (let i = 0, last = 0; i < count; i++) {
      let code = 0;
      for (let shift = 0; ; shift += 7) {
        const byte = bytes[at++] ?? 0;
        code |= (byte & 127) << shift;
        if (byte < 128) break;
      }
      last += (code >>> 1) ^ -(code & 1);
      quads[i * 4 + c] = c ? (quads[i * 4] ?? 0) + last : last;
    }
  }
  const faces = new Uint32Array(count * 6);
  for (let i = 0; i < count; i++) {
    for (const [to, from] of [0, 1, 2, 0, 2, 3].entries()) faces[i * 6 + to] = quads[i * 4 + from] ?? 0;
  }
  return { positions, normals, colors, extras, faces, solid: solid * 6, size };
}

export async function load(url: string, signal?: AbortSignal): Promise<Model> {
  const response = await fetch(url, { signal });
  if (!response.ok || !response.body) throw new Error(`Model could not be loaded (${response.status})`);
  return unpack(await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
