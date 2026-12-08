import '@fontsource-variable/space-grotesk';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './style.css';
import { createCanvasRenderer } from './render2d.js';
import { chapters, duration, formatTime, getChapter, getFrame, posterTime, titleText } from './sequence.js';
import { glyphs, hash } from './field.js';

const byId = (id) => document.getElementById(id);
const player = byId('player');
const viewport = byId('viewport');
const canvas = byId('canvas-2d');
const webglLayer = byId('webgl-layer');
const scrubber = byId('scrubber');
const playButton = byId('play');
const posterButton = byId('poster-play');
const loopButton = byId('loop');
const fullscreenButton = byId('fullscreen');
const canvasButton = byId('mode-2d');
const webglButton = byId('mode-3d');
const notice = byId('player-notice');
const decodeTitle = byId('decode-title');
const lockup = byId('lockup');
const flash = byId('title-flash');
const currentTime = byId('current-time');
const hudScene = byId('hud-scene');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const canvasRenderer = createCanvasRenderer(canvas);
const pointer = { x: 0, y: 0 };

let webglRenderer;
let mode = '2d';
let modeRequest = 0;
let time = posterTime;
let playing = false;
let loop = false;
let onPoster = true;
let lastTick;
let frameId;
let activeChapter = -1;
let fallbackFullscreen = false;

scrubber.max = duration;
byId('duration').textContent = formatTime(duration);

const chapterButtons = chapters.map((chapter, index) => {
  const number = String(index + 1).padStart(2, '0');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chapter';
  button.innerHTML = `
    <span class="chapter-thumb" data-chapter="${chapter.id}" aria-hidden="true">
      <canvas></canvas>${chapter.id === 'title' ? '<span lang="ja">ソードアート・オンライン</span>' : ''}
    </span>
    <span class="chapter-meta">
      <span class="chapter-time"><b>${number}</b><span></span>${formatTime(chapter.start)}</span>
      <strong>${chapter.name}</strong>
    </span>
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 12.5 12 4m-6.5 0H12v6.5"/></svg>
  `;
  const thumb = createCanvasRenderer(button.querySelector('canvas'));
  thumb.resize(170, 98, 1);
  thumb.render(getFrame(chapter.preview));
  button.addEventListener('click', () => seek(chapter.start));
  byId('chapter-grid').append(button);

  if (index > 0) {
    const marker = document.createElement('i');
    marker.style.left = `${chapter.start / duration * 100}%`;
    byId('scrubber-markers').append(marker);
  }
  return button;
});

function updateControls() {
  posterButton.hidden = !onPoster;
  byId('play-icon').hidden = playing;
  byId('pause-icon').hidden = !playing;
  const label = playing ? 'Pause' : 'Play';
  playButton.setAttribute('aria-label', label);
  playButton.title = label;
}

function updateTimeline() {
  const formatted = formatTime(time);
  scrubber.value = time;
  scrubber.style.setProperty('--played', `${time / duration * 100}%`);
  scrubber.setAttribute('aria-valuetext', `${formatted} of ${formatTime(duration)}`);
  if (currentTime.textContent !== formatted) currentTime.textContent = formatted;

  const chapter = getChapter(time);
  if (chapter !== activeChapter) {
    chapterButtons[activeChapter]?.removeAttribute('aria-current');
    chapterButtons[chapter].setAttribute('aria-current', 'step');
    hudScene.textContent = `0${chapter + 1} / ${chapters[chapter].name.toUpperCase()}`;
    activeChapter = chapter;
  }
}

function renderTitle(frame) {
  if (frame.decode > 0) {
    const tick = Math.floor(time * 22);
    decodeTitle.textContent = [...titleText].map((letter, index) => {
      if (letter === ' ' || hash(index, 516) < frame.resolved) return letter;
      return glyphs[Math.floor(hash(index, tick) * glyphs.length)];
    }).join('');
  }
  decodeTitle.style.opacity = frame.decode;
  lockup.style.opacity = frame.title;
  lockup.style.setProperty('--cool', frame.titleCool * 100 + '%');
  flash.style.opacity = reducedMotion.matches ? 0 : frame.flash * 0.32;
}

function render(now) {
  frameId = undefined;
  if (playing) {
    time += lastTick === undefined ? 0 : (now - lastTick) / 1000;
    lastTick = now;
    if (time >= duration) {
      time = loop ? time % duration : duration;
      if (!loop) setPlayback(false);
    }
  }

  const frame = getFrame(time);
  if (mode === '3d') {
    webglRenderer.render(frame, pointer);
  } else {
    canvasRenderer.render(frame);
  }
  renderTitle(frame);
  updateTimeline();
  if (playing) requestRender();
}

function requestRender() {
  frameId ??= requestAnimationFrame(render);
}

function setPlayback(value) {
  playing = value;
  lastTick = undefined;
  updateControls();
  requestRender();
}

function seek(seconds) {
  onPoster = false;
  time = Math.min(duration, Math.max(0, seconds));
  lastTick = undefined;
  updateControls();
  requestRender();
}

function togglePlayback() {
  if (!playing && (onPoster || time >= duration)) seek(0);
  setPlayback(!playing);
}

function resize() {
  const { width, height } = viewport.getBoundingClientRect();
  if (!width || !height) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvasRenderer.resize(width, height, ratio);
  webglRenderer?.resize(width, height, ratio);
  requestRender();
}

function showMode(next) {
  mode = next;
  canvas.hidden = next !== '2d';
  webglLayer.hidden = next !== '3d';
  canvasButton.setAttribute('aria-pressed', String(next === '2d'));
  webglButton.setAttribute('aria-pressed', String(next === '3d'));
  byId('hud-mode').textContent = next === '2d' ? 'CANVAS / 2D' : 'WEBGL / 3D';
  requestRender();
}

function fallbackToCanvas() {
  showMode('2d');
  webglRenderer?.dispose();
  webglRenderer = undefined;
  notice.textContent = '3D WebGL is unavailable on this device. The sequence will continue in 2D.';
  notice.hidden = false;
}

async function selectMode(next) {
  const request = ++modeRequest;
  notice.hidden = true;
  webglButton.removeAttribute('aria-busy');

  if (next === '2d' || webglRenderer) {
    showMode(next);
    return;
  }

  webglButton.setAttribute('aria-busy', 'true');
  try {
    const { createWebGLRenderer } = await import('./render3d.js');
    if (request !== modeRequest) return;
    webglRenderer = createWebGLRenderer(webglLayer, fallbackToCanvas);
    showMode('3d');
    resize();
  } catch {
    if (request === modeRequest) fallbackToCanvas();
  } finally {
    if (request === modeRequest) webglButton.removeAttribute('aria-busy');
  }
}

function updateFullscreen() {
  const expanded = fallbackFullscreen || document.fullscreenElement === player;
  const label = expanded ? 'Exit fullscreen' : 'Fullscreen';
  fullscreenButton.setAttribute('aria-label', label);
  fullscreenButton.title = label;
  fullscreenButton.setAttribute('aria-pressed', String(expanded));
}

function setFallbackFullscreen(expanded) {
  fallbackFullscreen = expanded;
  player.classList.toggle('is-expanded', expanded);
  document.body.classList.toggle('fullscreen-fallback', expanded);
  for (const element of document.querySelectorAll('.site-header, .intro, .chapters, .site-footer')) {
    element.inert = expanded;
  }
  updateFullscreen();
}

async function toggleFullscreen() {
  if (fallbackFullscreen) {
    setFallbackFullscreen(false);
  } else if (document.fullscreenElement === player) {
    await document.exitFullscreen();
  } else {
    try {
      await player.requestFullscreen();
    } catch {
      setFallbackFullscreen(true);
    }
  }
}

playButton.addEventListener('click', togglePlayback);
posterButton.addEventListener('click', () => {
  togglePlayback();
  playButton.focus({ preventScroll: true });
});
byId('replay').addEventListener('click', () => {
  seek(0);
  setPlayback(true);
});
loopButton.addEventListener('click', () => {
  loop = !loop;
  loopButton.setAttribute('aria-pressed', String(loop));
});
scrubber.addEventListener('input', () => seek(scrubber.valueAsNumber));
canvasButton.addEventListener('click', () => selectMode('2d'));
webglButton.addEventListener('click', () => selectMode('3d'));
fullscreenButton.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', updateFullscreen);
document.addEventListener('visibilitychange', () => { lastTick = undefined; });
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && fallbackFullscreen) setFallbackFullscreen(false);
  const onControl = event.target.closest?.('button, input, textarea, select, a, [contenteditable]');
  if (event.code === 'Space' && !event.repeat && !onControl && !event.altKey && !event.metaKey && !event.ctrlKey) {
    event.preventDefault();
    togglePlayback();
  }
});
viewport.addEventListener('pointermove', (event) => {
  if (mode !== '3d' || reducedMotion.matches || event.pointerType !== 'mouse') return;
  const bounds = viewport.getBoundingClientRect();
  pointer.x = (event.clientX - bounds.left) / bounds.width * 2 - 1;
  pointer.y = (event.clientY - bounds.top) / bounds.height * 2 - 1;
  requestRender();
});
function resetPointer() {
  pointer.x = 0;
  pointer.y = 0;
  requestRender();
}
viewport.addEventListener('pointerleave', resetPointer);
reducedMotion.addEventListener('change', resetPointer);

new ResizeObserver(resize).observe(viewport);
window.addEventListener('resize', resize);
updateControls();
updateFullscreen();
resize();
