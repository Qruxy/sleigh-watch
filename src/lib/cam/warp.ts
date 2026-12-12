/**
 * Perspective maths for the North Pole Cam: a homography between the unit
 * square and any four-cornered shape (Heckbert's closed form), plus an
 * inverse-mapped warp with bilinear sampling. Pure functions, no DOM.
 */
export type Pt = [number, number];
/** Row-major 3x3. */
export type Mat = number[];

/** Maps (u,v) in the unit square to the quad tl, tr, br, bl. */
export function squareToQuad([p0, p1, p2, p3]: Pt[]): Mat {
  const [x0, y0] = p0, [x1, y1] = p1, [x2, y2] = p2, [x3, y3] = p3;
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  if (Math.abs(sx) < 1e-9 && Math.abs(sy) < 1e-9) {
    return [x1 - x0, x2 - x1, x0, y1 - y0, y2 - y1, y0, 0, 0, 1];
  }
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den;
  const h = (dx1 * sy - sx * dy1) / den;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
}

export function invert(m: Mat): Mat {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
}

export function apply(m: Mat, x: number, y: number): Pt {
  const w = m[6] * x + m[7] * y + m[8];
  return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w];
}

/** Bilinear sample of an RGBA buffer at (x, y), clamped to the edges. */
export function sample(src: Uint8ClampedArray, w: number, h: number, x: number, y: number, out: number[]) {
  x = Math.max(0, Math.min(w - 1.001, x));
  y = Math.max(0, Math.min(h - 1.001, y));
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
  const i00 = (y0 * w + x0) * 4, i10 = i00 + 4, i01 = i00 + w * 4, i11 = i01 + 4;
  for (let k = 0; k < 3; k++) {
    const top = src[i00 + k] + (src[i10 + k] - src[i00 + k]) * fx;
    const bot = src[i01 + k] + (src[i11 + k] - src[i01 + k]) * fx;
    out[k] = top + (bot - top) * fy;
  }
}

/**
 * Unwarp a photographed page: the region inside `quad` of `src` becomes a
 * flat `outW` x `outH` image (the corner picker's "scan").
 */
export function unwarp(src: ImageData, quad: Pt[], outW: number, outH: number): ImageData {
  const m = squareToQuad(quad);
  const out = new ImageData(outW, outH);
  const px = [0, 0, 0];
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const [sx, sy] = apply(m, (x + 0.5) / outW, (y + 0.5) / outH);
      sample(src.data, src.width, src.height, sx, sy, px);
      const o = (y * outW + x) * 4;
      out.data[o] = px[0]; out.data[o + 1] = px[1]; out.data[o + 2] = px[2]; out.data[o + 3] = 255;
    }
  }
  return out;
}
