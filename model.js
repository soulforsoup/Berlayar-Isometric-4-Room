import * as THREE from './vendor/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

export const rooms = [
  { id: 'all', name: 'Entire apartment', icon: 'plan', summary: '3 bedrooms · 2 baths · 86 m² internal area' },
  { id: 'living', name: 'Living room', icon: 'sofa', at: [11.15, 1.55, 1.55], focus: [11.15, 1.8], span: 7.5, summary: 'Cream sofa · round walnut coffee table · wall-mounted TV' },
  { id: 'dining', name: 'Dining', icon: 'dining', at: [10.77, 1.62, 4.4], focus: [10.8, 4.35], span: 6.3, summary: 'Four-seat walnut table · linen chairs · dome pendant' },
  { id: 'main', name: 'Main bedroom', icon: 'bed', at: [1.66, 1.55, 1.55], focus: [1.7, 2.13], span: 6.5, summary: 'Upholstered queen bed · olive throw · walnut nightstands' },
  { id: 'bed2', name: 'Bedroom 2', icon: 'bed', at: [4.92, 1.62, 1.42], focus: [4.93, 1.64], span: 5.8, summary: 'Single bed · walnut study desk · wall shelving' },
  { id: 'bed3', name: 'Bedroom 3', icon: 'bed', at: [7.9, 1.55, 1.46], focus: [7.93, 1.64], span: 5.8, summary: 'Single bed · bedside lamp · full-height wardrobe' },
  { id: 'kitchen', name: 'Kitchen', icon: 'kitchen', at: [8.07, 1.5, 7.18], focus: [7.70, 7.19], angle: [10, 17, -11], span: 6, summary: 'Walnut base units · pale stone worktop · service yard access' },
  { id: 'baths', name: 'Bathrooms', label: 'Baths', icon: 'bath', at: [4.27, 1.45, 5.29], focus: [4.19, 5.18], span: 7.4, summary: 'Two tiled bathrooms · shower screens · wall-mounted vanities' },
  { id: 'yard', name: 'Service yard', icon: 'yard', focus: [5.63, 7.41], span: 5.5, summary: 'Laundry and utility sink beside the kitchen' },
  { id: 'shelter', name: 'Household shelter', icon: 'shelter', focus: [12.02, 5.72], span: 5.3, summary: 'Household shelter beside the entry' }
];

function surface(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: .8, ...options });
}

function grain(base, kind) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const context = canvas.getContext('2d');
  let seed = 48;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  context.fillStyle = base;
  context.fillRect(0, 0, 512, 512);
  if (kind === 'oak') {
    for (let column = 0; column < 28; column++) {
      const x = column * (512 / 28);
      for (let row = -1; row < 7; row++) {
        const y = row * (512 / 6) + (column % 3) * 27;
        const tint = random() - .54;
        context.fillStyle = tint > 0 ? `rgba(255,244,215,${tint * .42})` : `rgba(85,45,25,${-tint * .33})`;
        context.fillRect(x, y, 18.3, 85.4);
        context.strokeStyle = '#654b332d';
        context.strokeRect(x, y, 18.3, 85.4);
      }
    }
  }
  if (kind === 'tile') {
    for (let x = 0; x < 512; x += 64) for (let y = 0; y < 512; y += 64) {
      context.fillStyle = `rgba(100,79,59,${random() * .10})`;
      context.fillRect(x, y, 63, 63);
      context.strokeStyle = '#80776555';
      context.strokeRect(x, y, 64, 64);
    }
  }
  for (let i = 0; i < (kind === 'fabric' ? 21000 : 7000); i++) {
    const x = random() * 512;
    const y = random() * 512;
    context.fillStyle = i % 2 ? '#fff6e91f' : '#382a2024';
    context.fillRect(x, y, kind === 'fabric' ? 1.3 : .6, kind === 'fabric' ? 2 : random() * 36);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return surface(0xffffff, { map: texture });
}

export function makeApartment(scene) {
  const architecture = new THREE.Group();
  const furniture = new THREE.Group();
  const cutaway = [];
  const wall = surface('#ece2d2');
  const trim = surface('#e0d0ba');
  const base = surface('#796452');
  const oak = grain('#ba9168', 'oak');
  const tile = grain('#c1b8aa', 'tile');
  const walnut = grain('#65432e', 'walnut');
  const darkWood = surface('#503523');
  const metal = surface('#514b41', { metalness: .25, roughness: .41 });
  const black = surface('#262620', { roughness: .35 });
  const linen = grain('#e9d9bd', 'fabric');
  const cream = grain('#f0e3cb', 'fabric');
  const rug = grain('#bcaa8d', 'fabric');
  const olive = grain('#79765a', 'fabric');
  const curtain = surface('#a78d72');
  const sheer = surface('#eee7d9', { transparent: true, opacity: .64, depthWrite: false, side: THREE.DoubleSide });
  const glass = surface('#adbbb4', { transparent: true, opacity: .33, depthWrite: false, side: THREE.DoubleSide });
  const ceramic = surface('#eae1d1', { roughness: .33 });
  const stone = surface('#ded0b7', { roughness: .56 });
  const shade = surface('#eee1c9', { emissive: '#ac7941', emissiveIntensity: .16, side: THREE.DoubleSide });
  const leaf = surface('#656044');
  const geometryCache = new Map();

  function mesh(group, geometry, material, x, y, z, shadows = true) {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(x, y, z);
    object.castShadow = shadows && !material.transparent;
    object.receiveShadow = !material.transparent;
    group.add(object);
    return object;
  }

  function box(group, material, x, y, z, w, h, d, radius = 0) {
    const key = [w, h, d, radius].join(',');
    if (!geometryCache.has(key)) {
      geometryCache.set(key, radius ? new RoundedBoxGeometry(w, h, d, 2, radius) : new THREE.BoxGeometry(w, h, d));
    }
    return mesh(group, geometryCache.get(key), material, x, y, z);
  }

  function tapered(group, material, x, y, z, top, bottom, height, segments = 20) {
    return mesh(group, new THREE.CylinderGeometry(top, bottom, height, segments), material, x, y, z);
  }

  function oval(group, material, x, y, z, w, h, d) {
    const object = mesh(group, new THREE.SphereGeometry(1, 16, 10), material, x, y, z);
    object.scale.set(w / 2, h / 2, d / 2);
    return object;
  }

  function stem(group, material, start, end, thickness) {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const direction = b.clone().sub(a);
    const center = a.addScaledVector(direction, .5);
    const rod = tapered(group, material, center.x, center.y, center.z, thickness, thickness, direction.length(), 6);
    rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  }

  function dome(group, x, y, z, r) {
    const geometry = new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    mesh(group, geometry, shade, x, y, z);
    tapered(group, shade, x, y, z, r * .99, r * .99, .018);
  }

  function object(x, z, angle = 0) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = angle;
    furniture.add(group);
    return group;
  }

  // Coordinates are in metres, traced from sheet 1 with the window facade at z = 0.
  const footprint = [[0,0],[12.9,0],[12.9,7.15],[9.25,7.15],[9.25,8.7],[4.55,8.7],[4.55,6.2],[4.38,6.2],[4.38,7.45],[1.77,7.45],[1.77,4.25],[0,4.25]];
  const outline = new THREE.Shape();
  footprint.forEach(([x,z], i) => i === 0 ? outline.moveTo(x, -z) : outline.lineTo(x, -z));
  const foundation = mesh(architecture, new THREE.ExtrudeGeometry(outline, { depth: .29, bevelEnabled: false }), base, 0, -.32, 0);
  foundation.rotation.x = -Math.PI / 2;

  function flooring(x1, z1, x2, z2, material = oak) {
    const geometry = new THREE.PlaneGeometry(x2 - x1, z2 - z1);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (x1 + uv.getX(i) * (x2 - x1)) / 8.4, -(z2 - uv.getY(i) * (z2 - z1)) / 8.4);
    }
    material.map.wrapS = material.map.wrapT = THREE.RepeatWrapping;
    const plane = mesh(architecture, geometry, material, (x1 + x2)/2, 0, (z1 + z2)/2, false);
    plane.rotation.x = -Math.PI/2;
  }
  flooring(0, 0, 12.9, 4.25);
  flooring(1.77, 4.25, 6.75, 6.2, tile);
  flooring(6.75, 4.25, 12.9, 7.15);
  flooring(4.55, 6.2, 6.75, 8.7, tile);
  flooring(6.75, 7.15, 9.25, 8.7);
  flooring(1.77, 6.2, 4.38, 7.45, tile);

  function section(x1, z1, x2, z2, height = .6, width = .14, full = 2.54, start = 0) {
    const group = new THREE.Group();
    group.position.set((x1 + x2) / 2, start, (z1 + z2) / 2);
    group.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    architecture.add(group);
    const length = Math.hypot(x2 - x1, z2 - z1) + .025;
    const body = box(group, wall, 0, .5, 0, length, 1, width);
    const edge = box(group, trim, 0, 1, 0, length + .025, .035, width + .026);
    if (start === 0) box(group, trim, 0, .052, 0, length, .104, width + .025);
    cutaway.push({ body, edge, height, full });
  }

  function window(x1, x2, { curtains = true } = {}) {
    const span = x2 - x1;
    const center = (x1 + x2) / 2;
    section(x1, .055, x2, .055, .71, .16, .71);
    const y = 1.45;
    box(architecture, glass, center, y, .065, span, 1.45, .024);
    for (const level of [.73, 1.18, 2.18]) box(architecture, trim, center, level, .067, span, .044, .078);
    for (let i = 0; i <= 4; i++) box(architecture, trim, x1 + span * i / 4, y, .067, .04, 1.47, .078);
    if (!curtains) return;
    box(architecture, sheer, center, 1.3, .148, span + .04, 2.24, .025);
    for (let i = 0; i < 25; i++) {
      box(architecture, sheer, x1 + span * i / 24, 1.31, .165 + (i % 2) * .018, .025, 2.22, .022);
    }
    for (const end of [x1 - .015, x2 - .24]) {
      for (let i = 0; i < 8; i++) {
        const fabric = i % 3 === 0 ? trim : curtain;
        box(architecture, fabric, end + i * .036, 1.31, .21 + (i % 2) * .015, .051, 2.29, .105, .015);
      }
    }
    box(architecture, darkWood, center, 2.49, .20, span + .23, .035, .046);
  }

  for (const [a, b] of [[.12,.76],[2.95,3.5],[5.45,6.78],[8.86,9.58],[11.95,12.83]]) section(a,.055,b,.055,2.53,.19);
  for (const [a, b] of [[.76,2.95],[3.5,5.45],[6.78,8.86],[9.58,11.95]]) window(a,b);
  section(.09,.06,.09,4.25,.96,.25);
  section(3.45,.08,3.45,3.15,.75);
  section(6.45,.08,6.45,2.03,.72);
  section(6.45,2.03,6.45,3.15,.68);
  section(9.45,.08,9.45,3.15,.97);
  section(3.45,3.15,5.32,3.15,.52);
  section(6.48,3.15,6.58,3.15,.52);
  section(7.52,3.15,9.45,3.15,.52);
  section(.09,4.25,2.98,4.25,.53);
  section(3.89,4.25,5.2,4.25,.55);
  section(6.17,4.25,6.65,4.25,.57,.27);
  section(12.83,.06,12.83,1.44,.95,.24);
  section(12.83,1.44,12.83,3.0,.47,.18,.84);
  box(architecture, glass, 12.83, .93, 2.22, .028, .93, 1.56);
  for (const z of [1.44,1.83,2.22,2.61,3.0]) box(architecture, trim, 12.83, .95, z, .052, .94, .04);
  section(12.83,3.0,12.83,4.25,.67,.24);
  section(1.84,4.25,1.84,6.2,.48,.21);
  section(4.30,4.25,4.30,6.2,.44);
  section(6.63,4.25,6.63,6.2,.57,.26);
  section(1.84,6.2,6.63,6.2,.48);
  section(1.8,6.2,1.8,7.45,.20,.075,.38);
  section(1.8,7.45,4.32,7.45,.20,.075,.38);
  section(4.32,6.2,4.32,7.45,.20,.075,.38);
  section(4.61,6.2,4.61,8.58,.55,.16);
  section(4.61,8.59,9.16,8.59,.55,.23);
  section(9.16,6.84,9.16,8.59,.62,.23);
  section(9.16,7.04,9.60,7.04,.48,.20);
  section(10.81,7.04,11.25,7.04,.48,.20);
  section(11.25,4.25,12.83,4.25,.58,.22);
  section(12.83,4.25,12.83,7.04,.58,.22);
  section(11.25,7.04,12.83,7.04,.55,.22);
  section(11.25,4.25,11.25,5.18,.58,.22);
  section(11.25,6.02,11.25,7.04,.58,.22);

  const divider = object(6.73, 7.35);
  box(divider, glass, 0, 1.02, 0, .035, 2.02, 2.25);
  for (const z of [-1.14,.05,1.14]) box(divider, metal, 0, 1.07, z, .065, 2.14, .049);
  for (const y of [.045,1.09,2.12]) box(divider, metal, 0, y, 0, .062, .044, 2.32);

  function door(x, z, angle, w = .82, material = walnut, height = 2.04) {
    const group = object(x, z, angle);
    box(group, material, w/2, height/2, 0, w, height, .046);
    box(group, metal, w - .10, 1.01, .035, .10, .027, .05);
    box(group, metal, w - .10, 1.01, -.035, .10, .027, .05);
  }
  door(9.6, 7.03, .83, 1.02);
  door(11.24, 5.2, -1.82, .8, metal);
  door(5.35, 3.15, 1.25, .88, trim);
  door(7.5, 3.15, 2.03, .88, trim);
  door(3.88, 4.25, 2.05, .83, trim);
  door(2.97, 4.28, -1.28, .8, trim, 1.38);
  door(6.18, 4.28, -1.89, .8, trim, 1.38);

  function book(group, x, y, z, angle = 0) {
    box(group, trim, x, y, z, .28, .037, .19, .009).rotation.y = angle;
    box(group, ceramic, x + .013, y + .033, z, .23, .027, .15, .006).rotation.y = angle + .18;
  }

  function lamp(group, x, y, z, scale = 1) {
    oval(group, ceramic, x, y + .14 * scale, z, .24 * scale, .28 * scale, .24 * scale);
    dome(group, x, y + .28 * scale, z, .21 * scale);
  }

  function vase(group, x, y, z, branches = false) {
    oval(group, ceramic, x, y + .125, z, .23, .25, .23);
    tapered(group, ceramic, x, y + .249, z, .048, .060, .067);
    if (!branches) return;
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.39;
      const reach = .12 + (i % 4) * .055;
      const tip = [x + Math.cos(angle) * reach, y + .51 + (i % 3) * .065, z + Math.sin(angle) * reach];
      stem(group, darkWood, [x, y + .25, z], tip, .005);
      oval(group, leaf, ...tip, .049, .031, .028);
    }
  }

  function plant(group, x, z, scale = 1) {
    tapered(group, ceramic, x, .20*scale, z, .16*scale, .12*scale, .4*scale);
    for (let i = 0; i < 10; i++) {
      const angle = i * 2.4;
      const r = (.18 + i % 4 * .044)*scale;
      const tip = [x + r*Math.cos(angle), (.59 + i % 3 * .18)*scale, z + r*Math.sin(angle)];
      stem(group, leaf, [x,.32*scale,z], tip, .01*scale);
      oval(group, leaf, ...tip, .19*scale, .065*scale, .115*scale).rotation.set(.3, -angle, .3);
    }
  }

  function artwork(group, x, y, z, w, h) {
    box(group, walnut, x, y, z, w, h, .035);
    box(group, ceramic, x, y, z + .022, w - .044, h - .044, .01);
    const peaks = new THREE.Shape();
    peaks.moveTo(-w*.4, -h*.36);
    peaks.lineTo(-w*.4, -h*.13);
    peaks.lineTo(-w*.15, h*.06);
    peaks.lineTo(w*.06, -h*.075);
    peaks.lineTo(w*.25, h*.13);
    peaks.lineTo(w*.4, -h*.06);
    peaks.lineTo(w*.4, -h*.36);
    peaks.closePath();
    mesh(group, new THREE.ShapeGeometry(peaks), trim, x, y, z+.031, false);
  }

  function bed(x, z, angle, w, length, single = false) {
    const group = object(x, z, angle);
    box(group, rug, 0, .017, .16, w + .76, .032, length + .62, .025);
    box(group, single ? walnut : linen, 0, .19, 0, w + .09, .34, length + .13, .056);
    box(group, cream, 0, .43, .035, w, .22, length, .072);
    box(group, single ? darkWood : linen, 0, .60, -length/2-.045, w + .16, 1.13, .13, .055);
    box(group, linen, 0, .545, .32, w + .028, .085, length - .53, .042);
    box(group, single ? rug : olive, 0, .605, .53, w + .06, .061, .55, .024);
    box(group, single ? rug : olive, 0, .49, .817, w + .06, .23, .039, .016);
    for (const px of single ? [0] : [-.40,.40]) {
      box(group, cream, px, .625, -.69, single ? .61 : .62, .17, .40, .073).rotation.x = -.16;
    }
    box(group, olive, single ? -.1 : .23, .66, -.46, .35, .15, .33, .065).rotation.y = .14;
    return group;
  }

  function nightstand(group, x, z) {
    box(group, walnut, x, .275, z, .48, .55, .45, .017);
    for (const y of [.19,.40]) {
      box(group, darkWood, x, y, z+.228, .432, .168, .024, .011);
      box(group, metal, x, y, z+.247, .12, .014, .016);
    }
    book(group, x-.08,.575,z+.047);
    lamp(group,x+.06,.595,z-.07,.74);
  }

  function wardrobe(x,z,w,angle) {
    const group = object(x,z,angle);
    box(group, walnut, 0, 1.07, 0, w, 2.14, .52, .012);
    const panels = Math.round(w / .5);
    for (let i = 0; i < panels; i++) {
      const x = w * ((i + .5) / panels - .5);
      box(group, walnut, x,1.09,.27,w/panels-.019,2.04,.034,.009);
      box(group, metal, x+w/panels*.34,1.02,.294,.024,.22,.024);
    }
  }

  const bedroom = bed(1.40, 1.98, Math.PI/2, 1.66, 2.07);
  nightstand(bedroom, -1.20, -.78);
  nightstand(bedroom, 1.20, -.78);
  const mainArt = object(.235, 1.97, Math.PI/2);
  artwork(mainArt, -.4, 1.63, 0, .50, .58);
  artwork(mainArt, .22, 1.63, 0, .50, .58);
  wardrobe(3.08,3.62,1.11,-Math.PI/2);

  bed(4.13, 1.45, 0, .98, 1.92, true);
  const desk = object(5.98,1.27,-Math.PI/2);
  box(desk, walnut, 0,.79,0,1.30,.09,.53,.025);
  box(desk, walnut, .31,.67,0,.50,.17,.47,.012);
  for (const x of [-.58,.58]) for (const z of [-.20,.20]) box(desk,darkWood,x,.37,z,.049,.74,.049);
  lamp(desk,.43,.845,-.04,.69);
  book(desk,-.38,.86,-.01);
  const shelf = object(3.63,1.13,Math.PI/2);
  box(shelf,walnut,0,1.65,.03,.95,.059,.23);
  book(shelf,.23,1.704,.02);
  vase(shelf,-.24,1.68,.02);

  const third = bed(7.19,1.43,0,1.03,1.94,true);
  nightstand(third,.82,-.61);
  wardrobe(9.08,1.55,1.70,-Math.PI/2);

  function chair(x,z,angle) {
    const group = object(x,z,angle);
    box(group, walnut, 0,.44,0,.48,.08,.47,.035);
    box(group, linen, 0,.495,.018,.427,.083,.411,.04);
    for (const sx of [-1,1]) for (const sz of [-1,1]) {
      stem(group, darkWood, [sx*.214,0,sz*.209],[sx*.172,sz < 0 ? .9 : .46,sz*.18],.024);
    }
    box(group, walnut, 0,.816,-.195,.462,.203,.074,.035).rotation.x = -.10;
  }
  chair(5.31,1.28,Math.PI/2);

  const living = object(12.22,1.68,Math.PI/2);
  box(living,walnut,0,.13,0,2.52,.15,.99,.033);
  box(living,linen,0,.30,0,2.57,.34,1.02,.08);
  box(living,linen,0,.62,-.40,2.59,.73,.24,.093);
  for (const x of [-1.175,1.175]) box(living,linen,x,.48,.008,.24,.56,1.03,.081);
  for (const x of [-.71,0,.71]) {
    box(living,cream,x,.493,.08,.696,.185,.741,.07);
    box(living,linen,x,.736,-.245,.696,.428,.22,.095).rotation.x = -.14;
  }
  for (const [x,mat,angle] of [[-.90,cream,-.29],[-.53,olive,.18],[.92,cream,.29]]) {
    const pillow = box(living,mat,x,.738,-.10,.37,.37,.16,.071);
    pillow.rotation.set(-.42,0,angle);
  }
  box(living,rug,1.17,.78,.081,.23,.059,.74,.022);
  box(living,rug,1.17,.53,.462,.23,.52,.067,.018);

  const coffee = object(11.14,1.74);
  box(coffee,rug,0,.019,0,2.30,.036,2.82,.027);
  tapered(coffee,darkWood,0,.20,0,.48,.45,.35,48);
  const tableTop = tapered(coffee,walnut,0,.398,0,.55,.55,.061,48);
  tableTop.rotation.y = .18;
  book(coffee,.16,.452,.08,.23);
  vase(coffee,-.21,.43,-.065);
  tapered(coffee,metal,.10,.465,-.20,.055,.05,.079);

  const media = object(9.70,1.52,Math.PI/2);
  box(media,walnut,0,.25,0,2.34,.43,.38,.022);
  for(const x of [-.77,0,.77]) box(media,darkWood,x,.25,.199,.74,.353,.015,.007);
  box(media,darkWood,0,1.0,-.236,2.28,1.98,.052);
  for(let i = 0; i < 35; i++) box(media,walnut,-1.08+i*.063,1.02,-.198,.025,1.96,.037);
  box(media,black,0,1.19,-.146,1.57,.89,.061,.022);
  box(media,surface('#343735',{ roughness:.17 }),0,1.19,-.11,1.51,.83,.014,.013);
  lamp(media,-.86,.47,0,.70);
  book(media,.80,.49,.02);
  plant(furniture,12.22,3.18);
  const livingArt = object(12.68,1.60,-Math.PI/2);
  artwork(livingArt,-.37,1.51,0,.56,.72);
  artwork(livingArt,.29,1.51,0,.56,.72);

  const dining = object(10.43,4.70);
  box(dining,walnut,0,.79,0,1.62,.1,.85,.046);
  for(const x of [-.68,.68]) for(const z of [-.32,.32]) stem(dining,darkWood,[x*1.1,0,z*1.12],[x,.76,z],.037);
  tapered(dining,trim,0,.854,0,.23,.23,.019);
  vase(dining,0,.87,0,true);
  for(const x of [10.02,10.84]) {
    chair(x,3.99,0);
    chair(x,5.41,Math.PI);
  }
  dome(dining,0,1.94,0,.33);
  stem(dining,metal,[0,2.2,0],[0,2.72,0],.011);

  const cabinets = object(7.99,8.20,Math.PI);
  box(cabinets,walnut,0,.46,0,2.08,.85,.59,.012);
  box(cabinets,stone,0,.919,0,2.14,.065,.64,.012);
  for (const x of [-.78,-.26,.26,.78]) {
    box(cabinets,walnut,x,.49,.306,.50,.72,.038,.009);
    box(cabinets,metal,x,.75,.331,.145,.021,.027);
    box(cabinets,ceramic,x,1.81,-.09,.509,.68,.34,.009);
  }
  box(cabinets,wall,0,1.22,-.27,2.10,.56,.040);
  box(cabinets,shade,0,1.45,.033,2.0,.028,.048);
  box(cabinets,black,-.61,.963,.018,.59,.034,.49,.025);
  for (const x of [-.73,-.49]) for (const z of [-.11,.14]) tapered(cabinets,metal,x,.993,z,.074,.081,.024,16);
  box(cabinets,metal,-.57,1.49,.087,.68,.08,.41,.018);
  box(cabinets,metal,.56,.952,.02,.49,.023,.38,.029);
  box(cabinets,black,.56,.96,.02,.42,.015,.31,.032);
  stem(cabinets,metal,[.55,.945,-.222],[.55,1.18,-.222],.015);
  stem(cabinets,metal,[.55,1.18,-.222],[.55,1.18,-.08],.015);
  box(cabinets,trim,-.04,1.10,-.19,.20,.29,.047,.025).rotation.z = -.10;
  const fridge = object(8.8,6.04,-Math.PI/2);
  box(fridge,ceramic,0,.95,0,.66,1.9,.61,.055);
  for (const y of [.38,1.27]) {
    box(fridge,trim,0,y,.302,.64,y < 1 ? .65 : 1.08,.043,.026);
    box(fridge,metal,.229,y,.336,.024,.19,.028,.008);
  }

  function bath(x, z, angle) {
    const group = object(x,z,angle);
    box(group,stone,.42,.028,.19,.83,.046,1.44);
    box(group,glass,.0,.79,.19,.035,1.56,1.43);
    for(const z of [-.52,.9]) box(group,metal,0,.79,z,.038,1.58,.038);
    box(group,metal,0,1.58,.19,.045,.036,1.46);
    tapered(group,ceramic,-.57,.16,.41,.17,.155,.32);
    oval(group,ceramic,-.57,.32,.4,.39,.22,.53);
    box(group,ceramic,-.57,.43,.65,.32,.35,.17,.035);
    oval(group,trim,-.57,.398,.38,.28,.022,.32);
    box(group,walnut,-.66,.51,-.56,.57,.58,.47,.025);
    box(group,ceramic,-.66,.829,-.56,.62,.10,.52,.028);
    oval(group,trim,-.66,.885,-.55,.36,.018,.30);
    stem(group,metal,[-.66,.87,-.75],[-.66,1.01,-.75],.012);
    stem(group,metal,[-.66,1.01,-.75],[-.66,1.01,-.65],.012);
  }
  bath(3.07,5.23,0);
  bath(5.47,5.22,Math.PI);

  const laundry = object(5.04,8.14,Math.PI);
  box(laundry,ceramic,0,.43,0,.62,.86,.62,.04);
  tapered(laundry,metal,0,.43,.319,.19,.19,.034,32).rotation.x=Math.PI/2;
  tapered(laundry,black,0,.43,.34,.144,.144,.016,32).rotation.x=Math.PI/2;
  box(laundry,stone,-.71,.46,0,.71,.92,.56,.023);
  box(laundry,metal,-.71,.932,0,.47,.03,.36,.028);
  const aircon = object(2.57,6.81);
  box(aircon,ceramic,0,.29,0,.92,.56,.39,.025);
  tapered(aircon,metal,0,.29,.20,.177,.177,.023).rotation.x=Math.PI/2;
  const storage = object(12.38,5.66,Math.PI/2);
  for (const y of [.19,.62,1.05]) {
    box(storage,walnut,0,y,0,1.49,.048,.39);
    box(storage,rug,.33,y+.12,.02,.36,.20,.29,.017);
  }
  for (const x of [-.71,.71]) box(storage,metal,x,.62,0,.039,1.24,.4);

  scene.add(architecture, furniture);
  function setWalls(full, plan) {
    for (const entry of cutaway) {
      const height = plan ? Math.min(.32, entry.height) : full ? entry.full : entry.height;
      entry.body.scale.y = height;
      entry.body.position.y = height / 2;
      entry.edge.position.y = height;
    }
  }
  setWalls(false,false);
  return { setWalls };
}
