import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { makeApartment, rooms } from './model.js';

const icons = {
  brand: '<path d="M3.5 8 12 3l8.5 5v8L12 21l-8.5-5zM3.5 8l8.5 5 8.5-5M12 13v8M7.7 5.5l8.6 5v4l-4.3 2.6"/>',
  cube: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>',
  plan: '<rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M11 4v7H4m7 0h3m2 0h4m-6 9v-5"/>',
  sofa: '<path d="M5 12V9a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M5 17v2m14-2v2M3 13a2 2 0 0 1 4 0v1h10v-1a2 2 0 0 1 4 0v4H3z"/>',
  dining: '<path d="M5 3v6m3-6v6m3-6v6c0 2-1 3-3 3s-3-1-3-3m3 3v9m10-18c-2 2-3 5-3 9h4m0-9v18"/>',
  bed: '<path d="M3 18V6m18 12v-7h-9v5M3 16h18M5 11h5v5m-5-5V9h5v2"/>',
  kitchen: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16m-5-2h2M8 7h.01m3 0h.01"/><rect x="8" y="12" width="8" height="5" rx="1"/>',
  bath: '<path d="M3 13h18l-1 4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM7 19l-1 2m11-2 1 2M6 13V6a2 2 0 1 1 4 0v1m-2 0h4"/>',
  yard: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 7h14m-4-2h1"/><circle cx="12" cy="14" r="3.5"/>',
  shelter: '<path d="M5 20V4h14v16M3 20h18M8 20V6h8v14m-3-7h.01"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  reset: '<path d="M4.5 11a7.5 7.5 0 1 1 2 6.3M4.5 6.5V11H9"/>',
  mouse: '<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 6v4"/>',
  tag: '<path d="m3.5 11 7.5-7.5H20V12l-8 8zM16 7.5h.01"/>',
  walls: '<path d="M4 6h16v12H4zM4 12h16m-10-6v6m5 0v6"/>'
};

const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
document.querySelectorAll('[data-icon]').forEach((node) => { node.innerHTML = icon(node.dataset.icon); });
const el = (id) => document.getElementById(id);
const viewer = el('viewer');
const views = [...document.querySelectorAll('[data-view]')];
const roomButtons = new Map();
const markers = new Map();
const zoomIn = el('zoom-in');
const zoomOut = el('zoom-out');
const reset = el('reset');
const labelsToggle = el('labels-toggle');
const wallsToggle = el('walls-toggle');
let active = rooms[0];
let mode = 'iso';
let labels = true;
let fullWalls = false;
let renderer;
let controls;
let model;
let camera;
let scene;
let transition;
let renderPending = false;
const home = [7.00, 4.08];
const isoOffset = new THREE.Vector3(7.0, 12.7, 17.4);
const planOffset = new THREE.Vector3(0, 22, .001);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

for (const room of rooms) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'room';
  button.innerHTML = `<span class="room-icon">${icon(room.icon)}</span><span>${room.name}</span><span class="chevron">${icon('chevron')}</span>`;
  button.addEventListener('click', () => select(room));
  el('room-list').append(button);
  roomButtons.set(room.id, button);
  if (room.at) {
    const marker = document.createElement('button');
    marker.type = 'button';
    marker.className = 'marker';
    marker.textContent = room.label || room.name;
    marker.addEventListener('click', () => select(room));
    el('room-markers').append(marker);
    markers.set(room.id, { element: marker, anchor: new THREE.Vector3(...room.at) });
  }
}

function select(room) {
  active = room;
  updateUI();
  if (controls) moveCamera();
}

function updateUI() {
  el('view-title').textContent = active.name;
  el('room-summary').textContent = active.summary;
  for (const [id, button] of roomButtons) button.setAttribute('aria-current', String(id === active.id));
  for (const [id, { element }] of markers) element.setAttribute('aria-current', String(id === active.id));
  for (const button of views) button.setAttribute('aria-pressed', String(button.dataset.view === mode));
  labelsToggle.setAttribute('aria-pressed', String(labels));
  el('room-markers').hidden = !labels || !model;
  wallsToggle.setAttribute('aria-pressed', String(fullWalls));
  wallsToggle.disabled = mode === 'plan' || !model;
  el('view-badge-text').textContent = mode === 'plan' ? 'TOP VIEW' : fullWalls ? '3D FULL WALLS' : '3D CUTAWAY';
  const movement = mode === 'plan' ? 'pan' : 'orbit';
  el('hint-text').textContent = `Drag to ${movement} · Scroll to zoom`;
  viewer.setAttribute('aria-label', `3D apartment. Use arrow keys to ${movement}, plus or minus to zoom, and Home to reset.`);
}

function setMode(next) {
  if (mode === next) return;
  mode = next;
  model.setWalls(fullWalls, mode === 'plan');
  renderer.shadowMap.needsUpdate = true;
  updateUI();
  moveCamera();
}

function moveCamera(animate = true) {
  const [x,z] = active.focus || (mode === 'plan' ? [6.45, 4.35] : home);
  const to = new THREE.Vector3(x, mode === 'plan' ? 0 : active.focus ? .73 : .78, z);
  const offset = mode === 'plan' ? planOffset : active.angle ? new THREE.Vector3(...active.angle) : isoOffset;
  const position = to.clone().add(offset);
  const requestedZoom = active.span ? 16.6 / active.span : 1;
  controls.enableRotate = mode === 'iso';
  controls.mouseButtons.LEFT = mode === 'iso' ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN;
  controls.touches.ONE = mode === 'iso' ? THREE.TOUCH.ROTATE : THREE.TOUCH.PAN;
  if (animate && !reducedMotion.matches) {
    transition = {
      start: performance.now(), from: controls.target.clone(), to,
      startPosition: camera.position.clone(), position, startZoom: camera.zoom, requestedZoom
    };
  } else {
    transition = null;
    controls.target.copy(to);
    camera.position.copy(position);
    camera.zoom = requestedZoom;
    camera.updateProjectionMatrix();
    controls.update();
  }
  schedule();
}

function adjustZoom(multiplier) {
  if (!camera) return;
  transition = null;
  camera.zoom = THREE.MathUtils.clamp(camera.zoom * multiplier, controls.minZoom, controls.maxZoom);
  camera.updateProjectionMatrix();
  schedule();
}

function resize() {
  const width = viewer.clientWidth;
  const height = viewer.clientHeight;
  const aspect = width / Math.max(height, 1);
  const halfWidth = Math.max((mode === 'plan' ? 15.7 : 16.6) / 2, aspect * 5.35);
  if (camera.right !== halfWidth || camera.top !== halfWidth / aspect) {
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfWidth / aspect;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
  }
  const size = renderer.getSize(new THREE.Vector2());
  if (size.x !== width || size.y !== height) renderer.setSize(width, height, false);
}

const projected = new THREE.Vector3();
function positionMarkers() {
  if (!labels) return;
  for (const [id, { element, anchor }] of markers) {
    const isFocused = active.id === 'all' || id === active.id;
    projected.copy(anchor);
    if (mode === 'plan') projected.y = .06;
    projected.project(camera);
    const x = (projected.x + 1) * viewer.clientWidth / 2;
    const y = (1 - projected.y) * viewer.clientHeight / 2;
    element.hidden = !isFocused || x < 39 || x > viewer.clientWidth - 39 || y < 19 || y > viewer.clientHeight - 19;
    if (!element.hidden) element.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
  }
}

function schedule() {
  if (renderPending) return;
  renderPending = true;
  requestAnimationFrame(draw);
}

function draw(now) {
  renderPending = false;
  resize();
  if (transition) {
    const fraction = Math.min((now - transition.start) / 490, 1);
    const eased = 1 - (1 - fraction) ** 3;
    controls.target.lerpVectors(transition.from, transition.to, eased);
    camera.position.lerpVectors(transition.startPosition, transition.position, eased);
    camera.zoom = THREE.MathUtils.lerp(transition.startZoom, transition.requestedZoom, eased);
    camera.updateProjectionMatrix();
    if (fraction < 1) schedule();
    else transition = null;
  }
  controls.update();
  renderer.render(scene, camera);
  positionMarkers();
  zoomIn.disabled = camera.zoom >= controls.maxZoom;
  zoomOut.disabled = camera.zoom <= controls.minZoom;
}

function boot() {
  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(-9,9,6,-6,.1,120);
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.19;
  el('scene').append(renderer.domElement);

  const ambient = new THREE.HemisphereLight('#fff7e9', '#9f8a73', 2.03);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight('#fff2df', 1.89);
  sun.position.set(-.5, 17, -.6);
  sun.target.position.set(6.4,0,3.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera, { left:-13, right:13, top:10, bottom:-10, near:1, far:35 });
  sun.shadow.normalBias = .018;
  sun.shadow.bias = -.0002;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight('#f8e7cf', .50);
  fill.position.set(11,6,12);
  scene.add(fill);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(150,150), new THREE.ShadowMaterial({opacity:.15}));
  shadow.rotation.x = -Math.PI/2;
  shadow.position.y = -.347;
  shadow.receiveShadow = true;
  scene.add(shadow);
  model = makeApartment(scene);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = .14;
  controls.minZoom = .55;
  controls.maxZoom = 6;
  controls.maxPolarAngle = Math.PI * .46;
  controls.rotateSpeed = .66;
  controls.zoomSpeed = .8;
  controls.addEventListener('start', () => { transition = null; });
  controls.addEventListener('change', schedule);
  new ResizeObserver(schedule).observe(viewer);
  renderer.domElement.addEventListener('webglcontextlost', () => {
    el('scene-status').textContent = 'The 3D view paused. Reload the page to restore it.';
    el('scene-status').hidden = false;
  });
  moveCamera(false);
  el('scene-status').hidden = true;
}

for (const button of views) button.addEventListener('click', () => setMode(button.dataset.view));
zoomIn.addEventListener('click', () => adjustZoom(1.24));
zoomOut.addEventListener('click', () => adjustZoom(1 / 1.24));
reset.addEventListener('click', () => select(rooms[0]));
labelsToggle.addEventListener('click', () => {
  labels = !labels;
  updateUI();
  schedule();
});
wallsToggle.addEventListener('click', () => {
  fullWalls = !fullWalls;
  model.setWalls(fullWalls, false);
  renderer.shadowMap.needsUpdate = true;
  updateUI();
  schedule();
});

viewer.addEventListener('keydown', (event) => {
  if (!controls || event.target !== viewer) return;
  const shifts = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1] };
  if (shifts[event.key]) {
    event.preventDefault();
    transition = null;
    const [x,y] = shifts[event.key];
    if (mode === 'plan') {
      const shift = new THREE.Vector3(x*.4, 0, y*.4).divideScalar(camera.zoom);
      controls.target.add(shift);
      camera.position.add(shift);
    } else {
      const spherical = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      spherical.theta += x*.17;
      spherical.phi = THREE.MathUtils.clamp(spherical.phi + y*.12, .08, controls.maxPolarAngle);
      camera.position.setFromSpherical(spherical).add(controls.target);
    }
    controls.update();
    schedule();
  } else if (['+', '=', '-', 'Home'].includes(event.key)) {
    event.preventDefault();
    if (event.key === 'Home') select(rooms[0]);
    else adjustZoom(event.key === '-' ? 1 / 1.24 : 1.24);
  }
});

try {
  boot();
} catch (error) {
  console.error(error);
  el('scene-status').textContent = 'The 3D model needs a browser with WebGL 2 support.';
  el('scene-status').hidden = false;
  [...views, zoomIn, zoomOut, reset, labelsToggle].forEach((button) => { button.disabled = true; });
  el('room-markers').hidden = true;
}
updateUI();
