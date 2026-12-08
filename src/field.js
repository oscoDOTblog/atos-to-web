import { blend } from './sequence.js';

export const glyphs = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
export const glyphWidth = 20;
export const glyphHeight = 32;
export const fieldColumns = (aspect, advance) => 104 * aspect / 2.42 / (1 + advance * 1.36);
export const fieldRows = (advance) => 71 - advance * 37;

export function hash(x, y = 0) {
  let value = Math.imul(x ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(y, 0xc2b2ae35);
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  return ((value ^ (value >>> 15)) >>> 0) / 4294967296;
}

export function createGlyphStrip(color = '#fff', glow = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = glyphs.length * glyphWidth;
  canvas.height = glyphHeight;

  const context = canvas.getContext('2d');
  context.font = 'bold 28px monospace';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = color;
  context.shadowColor = color;
  context.shadowBlur = glow;
  for (let index = 0; index < glyphs.length; index++) {
    context.fillText(glyphs[index], (index + 0.5) * glyphWidth, glyphHeight * 0.53, glyphWidth * 0.72);
  }
  return canvas;
}

export function fieldParameters(frame) {
  return {
    horizon: 1.32 - frame.rise * 1.57,
    amplitude: 0.20 * (1 - frame.flatten),
    spread: 0.78 + frame.advance * 0.7,
  };
}

// u is horizontal position (−1 to +1); depth runs from the lip to the foreground.
export function fieldHeight(u, depth, frame, field) {
  const roll = Math.cos((u - 0.20) * 2.85 + depth * 1.6) * 0.78
    - Math.sin(u * 5.1 - depth * 2.4 + frame.time * 0.35) * 0.21;
  const curvedDepth = (Math.exp(depth * 2.1) - 1) / Math.expm1(2.1);
  const elevation = curvedDepth + (depth - curvedDepth) * frame.flatten * 0.82;
  return field.horizon + elevation * field.spread
    + roll * field.amplitude * (1 - elevation * 0.68);
}

export const sparks = Array.from({ length: 105 }, (_, index) => {
  const large = index < 14;
  return {
    start: 0.92 + hash(index, 12) * (large ? 1.95 : 2.38),
    offset: (hash(index, 9) - 0.5) * (large ? 0.22 : 0.60),
    depth: hash(index, 2) - 0.5,
    drift: (hash(index, 5) - 0.5) * 0.13,
    speed: 0.49 + hash(index, 3) * 0.48,
    radius: (large ? 0.007 + hash(index, 4) * 0.018 : 0.0011 + hash(index, 4) * 0.004),
    phase: hash(index, 8) * 16,
    light: hash(index, 7) * 0.55 + 0.45,
    large,
  };
});

export function sampleSpark(spark, time, output) {
  const age = time - spark.start;
  output.x = spark.offset + spark.drift * age + Math.sin(age * 3 + spark.phase) * 0.024;
  output.y = 1.05 - age * spark.speed;
  output.light = spark.light * blend(0, 0.09, age)
    * (1 - blend(-0.13, 0.08, -output.y)) * (0.82 + 0.18 * Math.sin(age * 12 + spark.phase));
}
