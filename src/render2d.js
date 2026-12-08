import { blend } from './sequence.js';
import { createGlyphStrip, fieldColumns, fieldHeight, fieldParameters, fieldRows, glyphs, glyphWidth, glyphHeight, hash, sampleSpark, sparks } from './field.js';

const palette = ['#5e3512', '#ab641f', '#e79536', '#ffb652', '#ffd17b', '#ffe7aa'];
let strips;

function drawSignal(context, width, height, frame) {
  if (frame.signal <= 0) return;

  const center = width * 0.51;
  const halo = context.createRadialGradient(center, height * 0.5, 0, center, height * 0.5, height * 0.56);
  halo.addColorStop(0, 'rgba(47, 135, 192, .17)');
  halo.addColorStop(0.45, 'rgba(19, 58, 83, .10)');
  halo.addColorStop(1, 'rgba(0, 7, 13, 0)');
  context.globalAlpha = frame.signal;
  context.fillStyle = halo;
  context.fillRect(0, 0, width, height);

  context.globalCompositeOperation = 'lighter';
  const point = {};
  for (const spark of sparks) {
    sampleSpark(spark, frame.time, point);
    if (point.light <= 0 || point.y > 1.08) continue;

    const x = center + point.x * height * 1.55;
    const y = point.y * height;
    const radius = Math.max(0.65, spark.radius * height);
    context.globalAlpha = point.light * frame.signal;
    const bloom = context.createRadialGradient(x, y, 0, x, y, radius * 3.7);
    bloom.addColorStop(0, 'rgba(225, 253, 255, 1)');
    bloom.addColorStop(0.21, 'rgba(167, 239, 255, .76)');
    bloom.addColorStop(0.41, 'rgba(97, 206, 255, .30)');
    bloom.addColorStop(1, 'rgba(40, 139, 217, 0)');
    context.fillStyle = bloom;
    context.fillRect(x - radius * 3.7, y - radius * 3.7, radius * 7.4, radius * 7.4);

    context.fillStyle = spark.large ? '#b2f1ff' : '#daf9ff';
    context.beginPath();
    context.ellipse(x, y, radius * 0.64, radius * (spark.large ? 0.85 : 0.62), spark.phase, 0, Math.PI * 2);
    context.fill();
  }
  context.globalCompositeOperation = 'source-over';
  context.globalAlpha = 1;
}

function drawField(context, width, height, frame) {
  if (frame.field <= 0) return;
  const field = fieldParameters(frame);
  const aspect = width / height;
  const xRadius = width * 0.5;
  const columns = fieldColumns(aspect, frame.advance);
  const rows = fieldRows(frame.advance);
  const scroll = frame.time * (8 + frame.advance * 3);
  const fringe = blend(0.01, 0.45, frame.rise) * (1 - blend(0.5, 0.93, frame.rise));
  const edgePoints = Array.from({ length: 81 }, (_, index) => {
    const u = index / 40 - 1;
    return fieldHeight(u, 0, frame, field) * height;
  });

  if (frame.dissolve < 0.75) {
    context.beginPath();
    context.moveTo(0, edgePoints[0]);
    for (let index = 1; index < edgePoints.length; index++) {
      context.lineTo(index / 80 * width, edgePoints[index]);
    }
    context.lineTo(width, height + 2);
    context.lineTo(0, height + 2);
    context.closePath();
    const amber = context.createLinearGradient(width * 0.22, Math.max(0, (field.horizon - 0.1) * height), width * 0.79, height);
    amber.addColorStop(0, '#1c0c03');
    amber.addColorStop(0.36, '#54300d');
    amber.addColorStop(0.67, '#160b04');
    amber.addColorStop(1, '#0e0704');
    context.globalAlpha = frame.field * (1 - blend(0.08, 0.75, frame.dissolve));
    context.fillStyle = amber;
    context.fill();
  }

  strips ??= palette.map((color, index) => createGlyphStrip(color, index > 2 ? 4 + index : 0));
  for (let row = 0; row < rows; row++) {
    const depth = (row + (scroll % 1)) / rows;
    const nextDepth = depth + 1 / rows;
    const rowId = row - Math.floor(scroll);
    const fan = 1 + depth * (0.28 - frame.flatten * 0.22);
    const spacing = width / columns * fan;
    const first = Math.floor(-columns / (2 * fan)) - 1;
    const last = Math.ceil(columns / (2 * fan)) + 1;
    for (let column = first; column < last; column++) {
      const u = 2 * column / columns * fan;
      const x = xRadius + u * xRadius;
      const y = fieldHeight(u, depth, frame, field) * height;
      if (y < -height * 0.06 || y > height + 1) continue;

      const random = hash(column, rowId);
      const gap = blend(0.04, 0.94, frame.dissolve);
      if (random < gap || (frame.dissolve > 0.1 && Math.abs(u) > 1.16 - frame.dissolve * 0.76 + random * 0.14)) continue;

      const cellHeight = (fieldHeight(u, nextDepth, frame, field) * height - y);
      const veils = Math.sin(u * 25 + depth * 6) * 0.14 + Math.cos(u * 52 - depth * 8) * 0.09;
      const crest = Math.pow(Math.max(0, 1 - Math.abs(u + 0.47 - depth * 0.6)), 3);
      const band = Math.sin(depth * 28 + u * 1.7 - frame.time * 1.6);
      const intensity = 0.40 + crest * 0.50 + random * 0.29 + veils
        + (band * 0.12 + (1 - depth) * 0.15) * (1 - frame.flatten) - depth * 0.26;
      const shade = Math.max(0, Math.min(palette.length - 1, Math.floor(intensity * palette.length)));
      const character = Math.floor(hash(column + Math.floor(frame.time * (3 + frame.dissolve * 17)), rowId) * glyphs.length);
      const slope = (fieldHeight(u + 2 / columns * fan, depth, frame, field) * height - y) / spacing;

      context.globalAlpha = frame.field * (0.41 + random * 0.57) * (1 - gap * 0.19);
      context.save();
      context.translate(x, y);
      context.transform(1, slope, -slope * 0.36, 1, 0, 0);
      context.drawImage(strips[shade], character * glyphWidth, 0, glyphWidth, glyphHeight, 0, 0, spacing * 1.02, cellHeight * 1.08);
      context.restore();

      if (shade > 2 && (random > 0.996 || (random > 0.94 && depth < 0.1))) {
        context.globalAlpha = random * frame.field * 0.46;
        context.fillStyle = palette[4];
        context.fillRect(x, y, spacing * (random > 0.996 ? 1.65 : 0.51), Math.max(0.4, cellHeight * 0.12));
      }
    }
  }
  context.globalAlpha = 1;

  if (fringe > 0) {
    context.globalCompositeOperation = 'lighter';
    for (let index = 0; index < 85; index++) {
      const x = hash(index, 81) * width;
      const y = edgePoints[Math.round(x / width * 80)] - hash(index, 84) ** 3 * height * 0.22;
      context.globalAlpha = fringe * hash(index, 87) * 0.72;
      context.fillStyle = palette[index % palette.length];
      const size = (0.5 + hash(index, 91) * 1.1) * height / 440;
      context.fillRect(x, y, size * (index % 6 === 0 ? 3 : 1), size);
    }
    context.globalCompositeOperation = 'source-over';
    context.globalAlpha = 1;
  }
}

export function createCanvasRenderer(canvas) {
  const context = canvas.getContext('2d', { alpha: false });
  let width = 1;
  let height = 1;
  let pixelRatio = 1;

  return {
    resize(nextWidth, nextHeight, ratio = 1) {
      width = nextWidth;
      height = nextHeight;
      pixelRatio = ratio;
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
    },
    render(frame) {
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      context.fillStyle = '#040608';
      context.fillRect(0, 0, width, height);
      drawSignal(context, width, height, frame);
      drawField(context, width, height, frame);
    },
  };
}
