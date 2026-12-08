import * as THREE from 'three';
import { createGlyphStrip, fieldColumns, fieldHeight, fieldParameters, fieldRows, glyphs, sampleSpark, sparks } from './field.js';

const fieldVertex = `
  varying vec2 vCell;

  void main() {
    vCell = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fieldFragment = `
  uniform sampler2D uGlyphs;
  uniform float uCount, uTime, uAlpha, uAdvance, uFlatten, uDissolve;
  uniform vec2 uGridSize;
  varying vec2 vCell;

  float noise(vec2 point) {
    vec3 p = fract(vec3(point.xyx) * vec3(.1031, .11369, .13787));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    float u = vCell.x * 2.0 - 1.0;
    float depth = vCell.y;
    vec2 grid = (vCell - vec2(.5, 0.0)) * uGridSize;
    grid.y -= uTime * (8.0 + uAdvance * 3.0);
    vec2 id = floor(grid);
    vec2 cell = fract(grid);
    float random = noise(id);
    float gap = smoothstep(0.0, 1.0, uDissolve) * 0.9 + .04;
    float mask = step(gap, random) * step(abs(u), 1.16 - uDissolve * .76 + random * .14);
    float letter = floor(noise(id + vec2(floor(uTime * (3.0 + uDissolve * 17.0)), 0.0)) * uCount);
    float glyph = texture2D(uGlyphs, vec2((letter + cell.x) / uCount, 1.0 - cell.y)).a;
    float glow = texture2D(uGlyphs, vec2((letter + cell.x) / uCount, 1.0 - cell.y + .035)).a * .20
      + texture2D(uGlyphs, vec2((letter + cell.x) / uCount, 1.0 - cell.y - .035)).a * .20;
    float crest = pow(max(0.0, 1.0 - abs(u + .47 - depth * .6)), 3.0);
    float veils = sin(u * 25.0 + depth * 6.0) * .14 + cos(u * 52.0 - depth * 8.0) * .09;
    float band = sin(depth * 28.0 + u * 1.7 - uTime * 1.6);
    float grain = .93 + noise(gl_FragCoord.xy) * .14;
    float light = clamp(.32 + crest * .55 + random * .32 + veils + (band * .12 + (1.0 - depth) * .17)
      * (1.0 - uFlatten) - depth * .29, 0.0, 1.0);
    vec3 ember = mix(vec3(.46, .21, .066), vec3(1.0, .72, .34), light);
    vec3 color = ember * (glyph + glow) * (.38 + light * .95) * mask;
    color += vec3(.22, .091, .025) * (light + crest * .37) * (1.0 - smoothstep(.08, .75, uDissolve));
    gl_FragColor = vec4(color * grain * uAlpha, 1.0);
  }
`;

const sparkVertex = `
  attribute float aRadius, aLight, aPhase;
  uniform float uHeight;
  varying float vLight, vPhase;

  void main() {
    vec4 cameraPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * cameraPosition;
    gl_PointSize = aRadius * uHeight * 7.4 * (-position.z / -cameraPosition.z);
    vLight = aLight;
    vPhase = aPhase;
  }
`;

const sparkFragment = `
  varying float vLight, vPhase;

  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float angle = vPhase;
    p = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * p;
    float radius = length(p * vec2(1.2, 0.9));
    float core = 1.0 - smoothstep(.065, .111, radius);
    float glow = exp(-radius * 11.0) * (1.0 - smoothstep(.34, .5, radius));
    vec3 color = core * vec3(.57, .88, 1.0) + glow * vec3(.18, .63, 1.0);
    gl_FragColor = vec4(color, vLight);
  }
`;

export function createWebGLRenderer(container, onContextLost) {
  const signalGeometry = new THREE.BufferGeometry();
  const fieldGeometry = new THREE.PlaneGeometry(2, 1, 72, 42);
  const vertices = fieldGeometry.getAttribute('position').setUsage(THREE.DynamicDrawUsage);
  const uv = fieldGeometry.getAttribute('uv');
  const texture = new THREE.CanvasTexture(createGlyphStrip());
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;

  const scene = new THREE.Scene();
  const viewAngle = 44;
  const camera = new THREE.PerspectiveCamera(viewAngle, 1, 0.1, 30);
  const viewSlope = Math.tan(THREE.MathUtils.degToRad(viewAngle / 2));
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  } catch (error) {
    texture.dispose();
    signalGeometry.dispose();
    fieldGeometry.dispose();
    throw error;
  }
  renderer.setClearColor('#040608');
  container.append(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  const fieldUniforms = {
    uGlyphs: { value: texture },
    uCount: { value: glyphs.length },
    uGridSize: { value: new THREE.Vector2() },
    uTime: { value: 0 },
    uAlpha: { value: 0 },
    uAdvance: { value: 0 },
    uFlatten: { value: 0 },
    uDissolve: { value: 0 },
  };
  const fieldMaterial = new THREE.ShaderMaterial({
    vertexShader: fieldVertex,
    fragmentShader: fieldFragment,
    uniforms: fieldUniforms,
    side: THREE.DoubleSide,
  });
  const field = new THREE.Mesh(fieldGeometry, fieldMaterial);
  field.frustumCulled = false;
  field.renderOrder = 1;
  scene.add(field);

  const positions = new THREE.BufferAttribute(new Float32Array(sparks.length * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const lights = new THREE.BufferAttribute(new Float32Array(sparks.length), 1).setUsage(THREE.DynamicDrawUsage);
  signalGeometry.setAttribute('position', positions);
  signalGeometry.setAttribute('aLight', lights);
  signalGeometry.setAttribute('aRadius', new THREE.Float32BufferAttribute(sparks.map(({ radius }) => radius), 1));
  signalGeometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(sparks.map(({ phase }) => phase), 1));
  const signalMaterial = new THREE.ShaderMaterial({
    vertexShader: sparkVertex,
    fragmentShader: sparkFragment,
    uniforms: { uHeight: { value: 1 } },
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const signal = new THREE.Points(signalGeometry, signalMaterial);
  signal.frustumCulled = false;
  const signalScene = new THREE.Scene();
  signalScene.add(signal);
  const point = {};
  let meshTime;

  function updateMesh(frame) {
    if (frame.time === meshTime) return;
    meshTime = frame.time;
    const parameters = fieldParameters(frame);
    for (let index = 0; index < vertices.count; index++) {
      const depth = uv.getY(index);
      const u = (uv.getX(index) * 2 - 1) * (1.16 + depth * (0.3 - frame.flatten * 0.22));
      const distance = 15 - depth * 10.6;
      const halfHeight = distance * viewSlope;
      const height = fieldHeight(u, depth, frame, parameters);
      vertices.setXYZ(index, u * halfHeight * camera.aspect, (1 - height * 2) * halfHeight, -distance);
    }
    vertices.needsUpdate = true;
  }

  return {
    resize(width, height, ratio) {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      meshTime = undefined;
      signalMaterial.uniforms.uHeight.value = height * ratio;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
    },
    render(frame, pointer) {
      camera.position.set(pointer.x * 0.46, -pointer.y * 0.35, 0);
      camera.lookAt(pointer.x * 0.14, pointer.y * 0.08, -9);

      renderer.autoClear = true;
      for (let index = 0; index < sparks.length; index++) {
        const spark = sparks[index];
        const distance = 9.8 + spark.depth * 11;
        const halfHeight = distance * viewSlope;
        sampleSpark(spark, frame.time, point);
        positions.setXYZ(index, point.x * halfHeight * 3.1, (1 - point.y * 2) * halfHeight, -distance);
        lights.setX(index, point.light * frame.signal);
      }
      positions.needsUpdate = true;
      lights.needsUpdate = true;
      signal.visible = frame.signal > 0;
      renderer.render(signalScene, camera);

      if (frame.field <= 0) return;
      updateMesh(frame);
      fieldUniforms.uTime.value = frame.time;
      fieldUniforms.uGridSize.value.set(fieldColumns(camera.aspect, frame.advance) * 1.19, fieldRows(frame.advance));
      fieldUniforms.uAlpha.value = frame.field;
      fieldUniforms.uAdvance.value = frame.advance;
      fieldUniforms.uFlatten.value = frame.flatten;
      fieldUniforms.uDissolve.value = frame.dissolve;
      renderer.autoClear = false;
      renderer.render(scene, camera);
    },
    dispose() {
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.remove();
      texture.dispose();
      fieldGeometry.dispose();
      fieldMaterial.dispose();
      signalGeometry.dispose();
      signalMaterial.dispose();
      renderer.dispose();
    },
  };
}
