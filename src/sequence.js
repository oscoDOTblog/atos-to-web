// Timeline positions are in seconds, matching the timing of the reference GIF.
export const duration = 10.2;
export const posterTime = 3.46;
export const titleText = 'sword art online';

export function getReelTime(elapsed) {
  // Ease both ways through the signal/data-field overlap for a seamless hero loop.
  return posterTime + 0.29 * (1 - Math.cos(elapsed / 8 * 2 * Math.PI)) / 2;
}

export const chapters = [
  { id: 'signal', name: 'The Signal', start: 0, preview: 1.95 },
  { id: 'field', name: 'Data Field', start: 2.7, preview: 4.11 },
  { id: 'decode', name: 'Decoding', start: 5.25, preview: 5.86 },
  { id: 'title', name: 'Title Reveal', start: 6.86, preview: 7.85 },
];

export function blend(start, end, time) {
  const value = Math.min(1, Math.max(0, (time - start) / (end - start)));
  return value * value * (3 - 2 * value);
}

export function getFrame(time) {
  return {
    time,
    signal: blend(0.82, 1.45, time) * (1 - blend(3.12, 3.83, time)),
    field: blend(2.25, 2.72, time) * (1 - blend(6.05, 6.58, time)),
    rise: blend(2.38, 4.22, time),
    advance: blend(3.55, 5.1, time),
    flatten: blend(4.64, 5.48, time),
    dissolve: blend(5.12, 6.29, time),
    decode: blend(5.21, 5.62, time) * (1 - blend(6.77, 6.94, time)),
    resolved: blend(5.48, 6.37, time),
    title: blend(6.83, 7.04, time),
    titleCool: blend(7.03, 7.74, time),
    flash: blend(6.74, 6.93, time) * (1 - blend(6.96, 7.37, time)),
  };
}

export function getChapter(time) {
  return chapters.findLastIndex(({ start }) => time >= start);
}

export function formatTime(time) {
  const tenths = Math.round(time * 10);
  const minutes = String(Math.floor(tenths / 600)).padStart(2, '0');
  const seconds = String(Math.floor(tenths / 10) % 60).padStart(2, '0');
  return `${minutes}:${seconds}.${tenths % 10}`;
}
