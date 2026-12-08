import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  LINES,
  STATIONS,
  STATION_BY_ID,
  TYPE_HEIGHT,
  project,
  stationHeight,
  isOpen,
  buildRouteJourney,
  SIMULATOR,
} from '../lib/metro.js';
import sound from '../lib/sound.js';
import { walkInput } from '../lib/walkInput.js';
import { VIEWPOINTS } from '../lib/viewpoints.js';

/* Deterministic RNG so the procedural city is stable between reloads. */
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEG_HEIGHT = { elevated: 13, ground: 2, underground: 1 };
const SEG_OPACITY = { elevated: 0.96, ground: 0.96, underground: 0.32 };

function ribbonGeometry(points, width) {
  const pos = [];
  const idx = [];
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    let dx = next.x - prev.x;
    let dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    const px = -dz * (width / 2);
    const pz = dx * (width / 2);
    pos.push(p.x - px, p.y, p.z - pz, p.x + px, p.y, p.z + pz);
    if (i < points.length - 1) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function buildLinePath(line) {
  const pts = [];
  for (const seg of line.track || []) {
    for (const [lat, lon] of seg.pts) {
      const { x, z } = project(lat, lon);
      const y = SEG_HEIGHT[seg.kind] ?? 2;
      const p = new THREE.Vector3(x, y, z);
      if (!pts.length || pts[pts.length - 1].distanceTo(p) > 1) pts.push(p);
    }
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i += 1) {
    cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  }
  return { pts, cum, total: cum[cum.length - 1] || 1 };
}

const _tmpV = new THREE.Vector3();
function pointAt(path, s, out = new THREE.Vector3()) {
  const { pts, cum, total } = path;
  const target = THREE.MathUtils.clamp(s, 0, total);
  let lo = 0;
  let hi = cum.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(1, lo);
  const segLen = cum[i] - cum[i - 1] || 1;
  const t = (target - cum[i - 1]) / segLen;
  return out.lerpVectors(pts[i - 1], pts[i], t);
}

function makeLabelSprite(station, colorHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  const text = station.name;
  let fontSize = 46;
  ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
  while (ctx.measureText(text).width > 420 && fontSize > 22) {
    fontSize -= 2;
    ctx.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
  }
  ctx.fillStyle = 'rgba(7,12,22,0.78)';
  ctx.beginPath();
  ctx.roundRect(6, 18, 500, 76, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = colorHex;
  ctx.beginPath();
  ctx.arc(42, 56, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8eef7';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 68, 58);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    opacity: 0.95,
  });
  const sprite = new THREE.Sprite(mat);
  const h = stationHeight(station);
  sprite.position.set(station.x, h + 190, station.z);
  sprite.userData.stationId = station.id;
  sprite.renderOrder = 20;
  return sprite;
}

function makeSignSprite(main, sub, accent = '#3b82f6') {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = sub ? 176 : 120;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(7,12,22,0.9)';
  ctx.beginPath();
  ctx.roundRect(4, 4, 632, canvas.height - 8, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillRect(4, 4, 18, canvas.height - 8);
  ctx.fillStyle = '#eef3fa';
  ctx.textBaseline = 'middle';
  let size = 60;
  ctx.font = `700 ${size}px Inter, system-ui, sans-serif`;
  while (ctx.measureText(main).width > 560 && size > 26) {
    size -= 3;
    ctx.font = `700 ${size}px Inter, system-ui, sans-serif`;
  }
  ctx.fillText(main, 44, sub ? 58 : canvas.height / 2 + 2);
  if (sub) {
    ctx.fillStyle = '#aebbd0';
    ctx.font = '500 40px Inter, system-ui, sans-serif';
    ctx.fillText(sub, 44, 122);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true }),
  );
  sprite.scale.set(26, 26 * (canvas.height / 640), 1);
  sprite.renderOrder = 25;
  return sprite;
}

/** Simulator train: exterior from buildTrain + sliding door leaves. */
function buildSimulatorTrain(colorHex) {
  const group = buildTrain(colorHex);
  const bodyParts = [...group.children];
  const doorLeaves = [];
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x2c3e55,
    roughness: 0.35,
    metalness: 0.4,
  });
  for (const side of [-1, 1]) {
    for (const centreZ of [-93, -31, 31, 93]) {
      for (const leafSide of [-1, 1]) {
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.4, 13, 10), leafMat);
        leaf.position.set(side * 10.6, 27, centreZ + leafSide * 5.2);
        leaf.userData = { baseZ: centreZ + leafSide * 5.2, slideDir: leafSide };
        group.add(leaf);
        doorLeaves.push(leaf);
      }
    }
  }
  return { group, bodyParts, doorLeaves };
}

function buildTrain(colorHex) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness: 0.35,
    metalness: 0.25,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 250), bodyMat);
  body.position.y = 26;
  group.add(body);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(16, 6, 230),
    new THREE.MeshStandardMaterial({ color: 0xd7dde6, roughness: 0.6 }),
  );
  roof.position.y = 39;
  group.add(roof);

  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xffe9a8,
    emissive: 0xffc94d,
    emissiveIntensity: 0.9,
    roughness: 0.4,
  });
  for (const side of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.5, 7, 220), windowMat);
    win.position.set(side * 10.4, 31, 0);
    group.add(win);
  }
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0xf5f7fa,
    emissive: 0xffffff,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  const nose = new THREE.Mesh(new THREE.BoxGeometry(18, 14, 10), noseMat);
  nose.position.set(0, 27, 128);
  group.add(nose);
  return group;
}

/* ------------------------------------------------------ walk-mode station */
/**
 * Generic elevated-station floor plan (procedural, not a survey of any real
 * station): street entrance -> ticket counter -> fare gates -> escalator
 * ramp -> platform with screen doors alongside the track strip.
 * Local axes: +z along the track toward the next station, y up,
 * floor levels: concourse y=0, platform y=6.
 */
function buildWalkStation() {
  const group = new THREE.Group();
  const signs = new THREE.Group();
  group.add(signs);
  const gateFlaps = [];

  const mat = (color, opts = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: opts.roughness ?? 0.85, metalness: opts.metalness ?? 0.05, ...opts.extra });
  function box(w, h, d, color, x, y, z, opts = {}) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      opts.material || mat(color, opts),
    );
    m.position.set(x, y, z);
    if (opts.rx) m.rotation.x = opts.rx;
    if (opts.ry) m.rotation.y = opts.ry;
    (opts.parent || group).add(m);
    return m;
  }

  const WALL = 0x5a6b82;
  const FLOOR = 0x2e3c52;
  const TRIM = 0x8fa3bd;

  // Ground slab + concourse floor.
  box(34, 1, 96, FLOOR, 0, -0.5, 2);
  // Track strip through the station (ballast + rails), along local z.
  box(9, 1.2, 78, 0x27344a, 0, 4.6, 8);
  for (const sx of [-1.4, 1.4]) {
    box(0.35, 0.3, 78, 0xb9c6d4, sx, 5.35, 8, { metalness: 0.8, roughness: 0.35 });
  }
  // Ambient fill so the concourse interior reads at night.
  group.add(new THREE.AmbientLight(0xcfe0f5, 0.55));

  // Concourse shell: side/back walls (gap at street entrance, z=-42 centre),
  // columns and a roof slab with light strips.
  box(0.8, 9, 62, WALL, -15, 4.5, -12);
  box(0.8, 9, 62, WALL, 15, 4.5, -12);
  box(12, 9, 0.8, WALL, -9.5, 4.5, -42);
  box(12, 9, 0.8, WALL, 9.5, 4.5, -42);
  box(30, 0.8, 64, 0x46566c, 0, 9.4, -12);
  for (const z of [-34, -20, -6, 8]) {
    box(20, 0.25, 1.6, 0xfff2cf, 0, 8.9, z, {
      material: new THREE.MeshStandardMaterial({ color: 0xfff2cf, emissive: 0xffdf9e, emissiveIntensity: 1.6 }),
    });
  }
  for (const sx of [-13.5, 13.5]) {
    for (const z of [-32, -14, 4]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 9, 10), mat(TRIM, { metalness: 0.4 }));
      col.position.set(sx, 4.5, z);
      group.add(col);
    }
  }
  // Street outside the entrance.
  box(24, 0.4, 10, 0x39465a, 0, -0.2, -48);
  for (const sx of [-2.6, 2.6]) box(0.5, 5, 0.5, TRIM, sx, 2.5, -47.5);

  // Ticket counter against the west wall (front faces +x).
  box(11, 3.4, 3.4, 0x7e93ad, -10, 1.7, -18);
  box(12, 0.5, 4.2, 0xd7e6f5, -10, 3.6, -18);
  box(0.4, 1.6, 3.2, 0x9fd4ff, -4.3, 2.2, -18, {
    material: new THREE.MeshStandardMaterial({ color: 0x9fd4ff, emissive: 0x6db3e8, emissiveIntensity: 0.7 }),
  });

  // Fare gates at z=-6: partition walls + 4 lanes with sliding flaps.
  box(7, 3.4, 0.5, WALL, -11.5, 1.7, -6);
  box(7, 3.4, 0.5, WALL, 11.5, 1.7, -6);
  for (const gx of [-6, -2, 2, 6]) {
    for (const px of [-1.15, 1.15]) {
      box(0.35, 3.1, 2.6, 0x9fb2c8, gx + px, 1.55, -6);
    }
    const flap = box(1.7, 2.2, 0.18, 0x3b82f6, gx, 1.5, -6, {
      material: new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 0.5, transparent: true, opacity: 0.85 }),
    });
    flap.userData.baseX = gx;
    gateFlaps.push(flap);
    box(0.8, 0.9, 2.2, 0x2c3e55, gx, 3.2, -6);
  }

  // Escalator ramp: steps from concourse (z=2,y=0) to platform (z=14,y=6).
  for (let i = 0; i < 12; i += 1) {
    box(6, 0.55, 1.15, i % 2 ? 0x66798f : 0x76879d, 0, i * 0.5 + 0.28, 2.6 + i * 1.02);
  }
  for (const sx of [-3.4, 3.4]) {
    box(0.45, 0.5, 14.5, 0x9fb2c8, sx, 3.4, 8, { rx: -0.4636 });
    box(0.4, 3.2, 14.5, 0x46566c, sx, 1.4, 8, { rx: -0.4636 });
  }
  // Escalator side walls block the ramp corridor sides (visual balustrade).

  // Platform deck (track side at x=-1.5..+9 is the track strip).
  box(11, 1.2, 34, 0x3d4e66, -6.5, 5.4, 31);
  box(0.5, 0.35, 34, 0xf5c542, -1.8, 6.15, 31);
  // Canopy + columns.
  box(12, 0.7, 34, 0x46566c, -6, 12.2, 31);
  for (const z of [18, 30, 42]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 6, 10), mat(TRIM, { metalness: 0.4 }));
    col.position.set(-10.5, 9, z);
    group.add(col);
  }
  // Platform screen doors (platform edge side, x=-1.2).
  for (const z of [20, 28, 36, 44]) {
    box(0.35, 5.2, 6.4, 0x9fd4ff, -1.2, 8.6, z, {
      material: new THREE.MeshStandardMaterial({ color: 0x9fd4ff, emissive: 0x4d94c9, emissiveIntensity: 0.35, transparent: true, opacity: 0.55 }),
    });
    box(0.5, 0.5, 6.8, TRIM, -1.2, 11.3, z);
    box(0.5, 0.5, 6.8, TRIM, -1.2, 5.9, z);
  }
  // Back wall of platform + benches.
  box(0.7, 6.4, 34, WALL, -12.2, 9.2, 31);
  // Far end wall of the hall (with a dark tunnel portal for the track).
  box(12, 13, 0.8, WALL, -11, 6.5, 47);
  box(12, 13, 0.8, WALL, 11, 6.5, 47);
  box(10, 13, 0.6, 0x0a0f16, 0, 6.5, 52);
  // Concourse end walls beside the escalator/platform opening (z=16),
  // leaving the platform deck (x -11..-2) and escalator landing clear.
  box(11.6, 9, 0.7, WALL, 9.2, 4.5, 16);
  box(4, 9, 0.7, WALL, -13, 4.5, 16);
  for (const z of [24, 33, 41]) {
    box(1.8, 0.5, 6, 0x2456a6, -9.5, 7.1, z);
    box(0.4, 1.8, 6, 0x1b407e, -10.4, 8.1, z);
  }

  // Waiting passengers (low-poly capsules) on platform + near counter.
  const rngW = mulberry32(777);
  const shirtColors = [0xc44b4b, 0x4b7ac4, 0x55a05a, 0xd19a3f, 0x8a6fc4, 0x4bc0b8];
  const skinColors = [0x8d5524, 0xc68642, 0xe0ac69];
  function miniPerson(x, y, z, seated) {
    const p = new THREE.Group();
    const shirt = new THREE.MeshStandardMaterial({ color: shirtColors[Math.floor(rngW() * shirtColors.length)], roughness: 0.9 });
    const skin = new THREE.MeshStandardMaterial({ color: skinColors[Math.floor(rngW() * skinColors.length)], roughness: 0.8 });
    const r = 1.05;
    const cyl = seated ? 2.2 : 3.4;
    const total = cyl + r * 2;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(r, cyl, 4, 10), shirt);
    torso.position.y = total / 2;
    p.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), skin);
    head.position.y = total + 0.75;
    p.add(head);
    p.position.set(x, y, z);
    group.add(p);
  }
  for (const z of [22, 27, 31, 38, 43]) miniPerson(-9.4, 7.35, z + rngW() * 2, true);
  miniPerson(-5, 6, 26, false);
  miniPerson(-4, 6, 39, false);
  miniPerson(2, 0, -14, false);
  miniPerson(6, 0, -24, false);

  // Lights (concourse + platform).
  for (const [x, y, z] of [[0, 8, -18], [0, 8, 6], [-6, 11, 30]]) {
    const pt = new THREE.PointLight(0xffd9a0, 700, 70, 1.8);
    pt.position.set(x, y, z);
    group.add(pt);
  }

  group.userData = { signs, gateFlaps };
  return group;
}

/* -------------------------------------------------------- passenger coach */
function buildInterior() {
  const rng = mulberry32(20240607);
  const group = new THREE.Group();
  const W = 34; // width  x
  const H = 21; // height y
  const L = 150; // length z

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(W, 1.5, L),
    new THREE.MeshStandardMaterial({ color: 0x2a3140, roughness: 0.9 }),
  );
  floor.position.y = 0;
  group.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.BoxGeometry(W, 1.5, L),
    new THREE.MeshStandardMaterial({ color: 0xb9c2cf, roughness: 0.8 }),
  );
  ceiling.position.y = H;
  group.add(ceiling);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x8d99ac, roughness: 0.65, metalness: 0.3 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x9fd4ff,
    emissive: 0x6db3e8,
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  for (const side of [-1, 1]) {
    for (let z = -L / 2 + 10; z < L / 2; z += 19) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 8, 13), windowMat);
      win.position.set(side * (W / 2 - 0.4), H - 7, z);
      group.add(win);
    }
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5, L), wallMat);
    skirt.position.set(side * (W / 2 - 0.4), 2.5, 0);
    group.add(skirt);
  }

  // End walls with doorway + gangway.
  const endMat = new THREE.MeshStandardMaterial({ color: 0x3a4356, roughness: 0.85 });
  for (const end of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 1.5), endMat);
    wall.position.set(0, H / 2, end * (L / 2));
    group.add(wall);
    const doorWin = new THREE.Mesh(
      new THREE.BoxGeometry(9, 10, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x11161f, emissive: 0x223850, emissiveIntensity: 0.4 }),
    );
    doorWin.position.set(0, 10, end * (L / 2 - 1.2));
    group.add(doorWin);
  }

  // Longitudinal bench seating along both walls.
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x2456a6, roughness: 0.75 });
  const seatBackMat = new THREE.MeshStandardMaterial({ color: 0x1b407e, roughness: 0.75 });
  for (const side of [-1, 1]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(7.5, 2.2, L - 24), seatMat);
    base.position.set(side * (W / 2 - 4.4), 4.6, 0);
    group.add(base);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 7, L - 24), seatBackMat);
    back.position.set(side * (W / 2 - 1.2), 8.5, 0);
    group.add(back);
  }

  // Vertical stanchions, overhead rails and hanging straps.
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xc7d0dc, roughness: 0.3, metalness: 0.85 });
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, L - 16, 8), poleMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(side * 8.5, H - 3.4, 0);
    group.add(rail);

    for (let z = -L / 2 + 18; z < L / 2 - 8; z += 16) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, H - 2, 8), poleMat);
      pole.position.set(side * 8.5, H / 2, z);
      group.add(pole);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.42, 8, 18), poleMat);
      strap.position.set(side * 8.5, H - 6.2, z + 8);
      group.add(strap);
    }
  }

  // Passengers: seated on benches + standing in the aisle (low-poly).
  const shirtColors = [0xc44b4b, 0x4b7ac4, 0x55a05a, 0xd19a3f, 0x8a6fc4, 0x4bc0b8, 0xc4c4c4, 0x704214];
  const skinColors = [0x8d5524, 0xc68642, 0xe0ac69, 0x6b4423];
  function person(x, y, z, seated) {
    const p = new THREE.Group();
    const shirt = new THREE.MeshStandardMaterial({ color: shirtColors[Math.floor(rng() * shirtColors.length)], roughness: 0.9 });
    const skin = new THREE.MeshStandardMaterial({ color: skinColors[Math.floor(rng() * skinColors.length)], roughness: 0.8 });
    // CapsuleGeometry total height = cylinder length + 2 * radius. The group
    // origin is the person's base (seat top when seated, floor when standing),
    // so the torso centre sits at half its total height above the origin.
    const radius = seated ? 2.2 : 2.3;
    const cylLen = seated ? 4.2 : 6.2;
    const total = cylLen + radius * 2;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(radius, cylLen, 4, 12), shirt);
    torso.position.y = total / 2;
    p.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(1.75, 14, 12), skin);
    head.position.y = total + 1.45;
    p.add(head);
    p.position.set(x, y, z);
    return p;
  }
  for (const side of [-1, 1]) {
    for (let z = -L / 2 + 20; z < 0; z += 11) {
      if (rng() > 0.3) group.add(person(side * (W / 2 - 4.6), 5.4, z + rng() * 3, true));
    }
    for (let z = 8; z < L / 2 - 14; z += 12) {
      if (rng() > 0.35) group.add(person(side * (W / 2 - 4.6), 5.4, z + rng() * 3, true));
    }
  }
  for (let i = 0; i < 16; i += 1) {
    let x = (rng() - 0.5) * 12;
    const z = -L / 2 + 16 + rng() * (L - 32);
    // Keep the camera's starting sightline (near the +z end of the aisle) clear.
    if (z > 22 && Math.abs(x) < 8) x = (x < 0 ? -1 : 1) * 8.5;
    group.add(person(x, 0.8, z, false));
  }

  // Warm ceiling lights.
  const lights = [];
  for (const z of [-45, 0, 45]) {
    const pt = new THREE.PointLight(0xffd9a0, 900, 90, 1.8);
    pt.position.set(0, H - 2.5, z);
    group.add(pt);
    lights.push(pt);
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(10, 0.6, 22),
      new THREE.MeshStandardMaterial({ color: 0xfff2cf, emissive: 0xffdf9e, emissiveIntensity: 2.2 }),
    );
    strip.position.set(0, H - 0.9, z);
    group.add(strip);
  }
  group.userData.lights = lights;
  return group;
}

/* ------------------------------------------------------------------- main */
export default function MetroCanvas(props) {
  const mountRef = useRef(null);
  const simRef = useRef({
    playing: true,
    speed: 1,
    hour: 20.5,
    tab: 'explore',
    visibleLines: {},
    showLabels: true,
    showCity: true,
    quality: 'high',
    cameraMode: 'perspective',
    selectedStationId: 'central',
    weather: 'clear',
    simCamera: 'cinematic',
    soundOn: false,
    walkStationId: 'vadapalani',
    walkGatePassed: false,
  });
  const apiRef = useRef(null);
  const propsRef = useRef(props);

  useEffect(() => {
    propsRef.current = props;
    Object.assign(simRef.current, {
      playing: props.playing,
      speed: props.speed,
      hour: props.hour,
      tab: props.tab,
      visibleLines: props.visibleLines,
      showLabels: props.showLabels,
      showCity: props.showCity,
      quality: props.quality,
      cameraMode: props.cameraMode,
      selectedStationId: props.selectedStationId,
      weather: props.weather,
      simCamera: props.simCamera,
      soundOn: props.soundOn,
      walkStationId: props.walkStationId,
      walkGatePassed: props.walkGatePassed,
    });
    apiRef.current?.syncFromProps(props);
  }, [props]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070c16);
    scene.fog = new THREE.Fog(0x070c16, 26000, 72000);

    const camera = new THREE.PerspectiveCamera(
      52,
      mount.clientWidth / Math.max(1, mount.clientHeight),
      1,
      160000,
    );
    camera.position.set(-10400, 7800, 15000);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(-400, 0, 4600);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxDistance = 90000;
    controls.minDistance = 60;
    controls.maxPolarAngle = Math.PI * 0.495;

    const hemi = new THREE.HemisphereLight(0x8fb4dd, 0x1a2436, 0.75);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 0.35);
    sun.position.set(12000, 6000, 9000);
    scene.add(sun);
    const amb = new THREE.AmbientLight(0xbfd4ee, 0.28);
    scene.add(amb);

    /* ------------------------------------------------------------ city */
    const cityGroup = new THREE.Group();
    scene.add(cityGroup);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(68000, 68000),
      new THREE.MeshBasicMaterial({ color: 0x1a2c46 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -2, 8500);
    ground.name = 'ground';
    cityGroup.add(ground);

    const grid = new THREE.GridHelper(68000, 68, 0x27405f, 0x15283f);
    grid.position.set(0, 0, 8500);
    grid.material.transparent = true;
    grid.material.opacity = 0.5;
    cityGroup.add(grid);

    /* Sampled track points (for pillar placement + keeping buildings off tracks). */
    const trackSamples = [];
    const linePaths = new Map();
    const lineGroups = new Map();
    const trains = [];

    for (const line of LINES) {
      const path = buildLinePath(line);
      linePaths.set(line.id, path);
      const g = new THREE.Group();
      g.name = `line-${line.id}`;
      cityGroup.add(g);
      lineGroups.set(line.id, g);

      const lineColor = new THREE.Color(line.color);
      const dim = line.status === 'under_construction' ? 0.62 : 1;

      for (const seg of line.track || []) {
        const h = SEG_HEIGHT[seg.kind] ?? 2;
        const pts = seg.pts.map(([lat, lon]) => {
          const { x, z } = project(lat, lon);
          return new THREE.Vector3(x, h, z);
        });
        if (pts.length < 2) continue;
        for (let i = 0; i < pts.length; i += 1) trackSamples.push(pts[i]);

        const width = seg.kind === 'elevated' ? 56 : seg.kind === 'ground' ? 44 : 30;
        const ribbon = new THREE.Mesh(
          ribbonGeometry(pts, width),
          new THREE.MeshBasicMaterial({
            color: lineColor.clone().multiplyScalar(0.9),
            transparent: true,
            opacity: (SEG_OPACITY[seg.kind] ?? 0.96) * dim,
            side: THREE.DoubleSide,
          }),
        );
        ribbon.position.y = h === 13 ? 6 : 0;
        g.add(ribbon);

        const centrePts = pts.map((p) => new THREE.Vector3(p.x, p.y + (h === 13 ? 11 : 5), p.z));
        const centre = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(centrePts),
          new THREE.LineBasicMaterial({
            color: lineColor.clone().lerp(new THREE.Color(0xffffff), 0.35),
            transparent: true,
            opacity: 0.95 * dim,
          }),
        );
        g.add(centre);

        if (seg.kind === 'elevated') {
          const pillarPts = [];
          for (let i = 0; i < pts.length - 1; i += 1) {
            const a = pts[i];
            const b = pts[i + 1];
            const segLen = a.distanceTo(b);
            const steps = Math.max(1, Math.floor(segLen / 430));
            for (let s = 0; s <= steps; s += 1) {
              pillarPts.push(new THREE.Vector3().lerpVectors(a, b, s / steps));
            }
          }
          const pillarGeo = new THREE.CylinderGeometry(8, 10, 1, 8);
          pillarGeo.translate(0, 0.5, 0);
          const pillarMat = new THREE.MeshStandardMaterial({ color: 0x54657c, roughness: 0.9 });
          const inst = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarPts.length);
          const m4 = new THREE.Matrix4();
          const q = new THREE.Quaternion();
          pillarPts.forEach((p, i) => {
            m4.compose(
              new THREE.Vector3(p.x, 0, p.z),
              q,
              new THREE.Vector3(1, p.y + 4, 1),
            );
            inst.setMatrixAt(i, m4);
          });
          inst.instanceMatrix.needsUpdate = true;
          g.add(inst);
        }
      }

      /* Trains on open lines. */
      if (isOpen(line.status)) {
        const count = line.id === 'blue' ? 4 : line.id === 'green' ? 3 : 3;
        for (let i = 0; i < count; i += 1) {
          const train = buildTrain(line.color);
          g.add(train);
          trains.push({
            group: train,
            lineId: line.id,
            path,
            s: (path.total / count) * i + path.total * 0.07,
            dir: i % 2 === 0 ? 1 : -1,
          });
        }
      }
    }

    /* Procedural OSM-style city blocks (instanced boxes, kept off the tracks). */
    const rngCity = mulberry32(1337);
    const buildingMat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0.05 });
    const buildingGeo = new THREE.BoxGeometry(1, 1, 1);
    buildingGeo.translate(0, 0.5, 0);
    const MAX_BUILDINGS = 1800;
    const buildings = new THREE.InstancedMesh(buildingGeo, buildingMat, MAX_BUILDINGS);
    const bm4 = new THREE.Matrix4();
    const bq = new THREE.Quaternion();
    const bColor = new THREE.Color();
    let placed = 0;
    let guard = 0;
    while (placed < MAX_BUILDINGS && guard < MAX_BUILDINGS * 8) {
      guard += 1;
      const x = (rngCity() - 0.5) * 34000;
      const z = -11500 + rngCity() * 39000;
      // Denser near the centre, sparser towards the edges.
      const acceptDist = Math.hypot(x, z - 4200);
      const acceptP = THREE.MathUtils.clamp(1.15 - acceptDist / 21000, 0.1, 1);
      if (rngCity() > acceptP) continue;
      let clear = true;
      for (let i = 0; i < trackSamples.length; i += 90) {
        const p = trackSamples[i];
        const dx = p.x - x;
        const dz = p.z - z;
        if (dx * dx + dz * dz < 260 * 260) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      const centreDist = Math.hypot(x, z - 4200);
      const height = 14 + rngCity() * 52 + Math.max(0, 95 - centreDist / 130) * rngCity();
      const w = 48 + rngCity() * 88;
      const d = 48 + rngCity() * 88;
      bm4.compose(
        new THREE.Vector3(x, 0, z),
        bq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (rngCity() - 0.5) * 0.4),
        new THREE.Vector3(w, height, d),
      );
      buildings.setMatrixAt(placed, bm4);
      const shade = 0.34 + rngCity() * 0.4;
      bColor.setRGB(shade * 0.82, shade * 0.97, shade * 1.22);
      buildings.setColorAt(placed, bColor);
      placed += 1;
    }
    buildings.count = placed;
    buildings.instanceMatrix.needsUpdate = true;
    if (buildings.instanceColor) buildings.instanceColor.needsUpdate = true;
    cityGroup.add(buildings);

    /* Stations + labels + picking targets. */
    const stationMeshes = [];
    const stationGroups = new Map();
    const labelSprites = [];
    const labelsGroup = new THREE.Group();
    cityGroup.add(labelsGroup);

    for (const station of STATIONS) {
      const line = LINES.find((l) => l.id === station.lines[0]);
      const colorHex = line?.color ?? '#ffffff';
      const h = stationHeight(station);
      const grp = new THREE.Group();
      grp.position.set(station.x, 0, station.z);

      const deckY = h + 7;
      const building = new THREE.Mesh(
        new THREE.BoxGeometry(station.type === 'underground' ? 85 : 125, 30, station.type === 'underground' ? 85 : 185),
        new THREE.MeshStandardMaterial({
          color: station.type === 'underground' ? 0x33455e : 0x9fb2c8,
          roughness: 0.7,
          metalness: 0.15,
        }),
      );
      building.position.y = deckY + 12;
      building.userData.stationId = station.id;
      grp.add(building);
      stationMeshes.push(building);

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(station.type === 'underground' ? 95 : 137, 7, station.type === 'underground' ? 95 : 197),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(colorHex),
          roughness: 0.5,
          emissive: new THREE.Color(colorHex).multiplyScalar(0.5),
        }),
      );
      roof.position.y = deckY + 30;
      roof.userData.stationId = station.id;
      grp.add(roof);
      stationMeshes.push(roof);

      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(station.interchange ? 34 : 24, 16, 12),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: new THREE.Color(colorHex),
          emissiveIntensity: 1.1,
          roughness: 0.4,
        }),
      );
      beacon.position.y = deckY + 62;
      beacon.userData.stationId = station.id;
      grp.add(beacon);
      stationMeshes.push(beacon);

      if (station.interchange) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(120, 9, 10, 40),
          new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf5c542, emissiveIntensity: 0.5, roughness: 0.4 }),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = deckY + 62;
        grp.add(ring);
      }

      cityGroup.add(grp);
      stationGroups.set(station.id, grp);

      const label = makeLabelSprite(station, colorHex);
      label.position.x = station.x;
      label.position.z = station.z;
      labelsGroup.add(label);
      labelSprites.push({ sprite: label, station });
    }

    /* Selected-station highlight: pulsing ring + light beam. */
    const selectionGroup = new THREE.Group();
    const selRing = new THREE.Mesh(
      new THREE.TorusGeometry(210, 10, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0xf5c542, transparent: true, opacity: 0.95 }),
    );
    selRing.rotation.x = Math.PI / 2;
    selectionGroup.add(selRing);
    const selBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(16, 16, 700, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf5c542,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    selBeam.position.y = 350;
    selectionGroup.add(selBeam);
    cityGroup.add(selectionGroup);

    /* Journey highlight (rebuilt when the route changes). */
    const journeyGroup = new THREE.Group();
    cityGroup.add(journeyGroup);
    function setJourney(journey) {
      while (journeyGroup.children.length) {
        const child = journeyGroup.children.pop();
        child.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) o.material.dispose();
        });
        journeyGroup.remove(child);
      }
      if (!journey || !journey.stationIds?.length) return;
      const pts = journey.stationIds
        .map((id) => STATION_BY_ID.get(id))
        .filter(Boolean)
        .map((s) => new THREE.Vector3(s.x, stationHeight(s) + 46, s.z));
      if (pts.length >= 2) {
        const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05);
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, Math.min(600, pts.length * 10), 15, 8, false),
          new THREE.MeshStandardMaterial({ color: 0xf5c542, emissive: 0xf5c542, emissiveIntensity: 0.85, roughness: 0.4 }),
        );
        journeyGroup.add(tube);
      }
      pts.forEach((p, i) => {
        if (i !== 0 && i !== pts.length - 1) return;
        const isOrigin = i === 0;
        const marker = new THREE.Mesh(
          new THREE.SphereGeometry(52, 20, 16),
          new THREE.MeshStandardMaterial({
            color: isOrigin ? 0x53b848 : 0xf5c542,
            emissive: isOrigin ? 0x53b848 : 0xf5c542,
            emissiveIntensity: 1.2,
          }),
        );
        marker.position.copy(p);
        journeyGroup.add(marker);
      });
    }
    setJourney(propsRef.current.journey);

    /* -------------------------------------------------- passenger coach */
    const interiorGroup = buildInterior();
    interiorGroup.visible = false;
    scene.add(interiorGroup);

    /* ---------------------------------------------- simulator train/env */
    const simTrainBuild = buildSimulatorTrain('#f2b705');
    const simTrainGroup = simTrainBuild.group;
    simTrainGroup.visible = false;
    scene.add(simTrainGroup);
    const simInterior = buildInterior();
    simInterior.scale.set(0.62, 0.85, 1.55);
    simInterior.position.y = 14;
    simInterior.visible = false;
    simTrainGroup.add(simInterior);
    // Interior shell (inside faces) so the passenger camera sees an enclosed coach.
    const simShell = new THREE.Mesh(
      new THREE.BoxGeometry(19, 19, 238),
      new THREE.MeshBasicMaterial({ color: 0x7e90a8, side: THREE.DoubleSide }),
    );
    simShell.position.y = 26;
    simShell.visible = false;
    simTrainGroup.add(simShell);

    // Rain streaks (points recycled around the camera).
    const RAIN_N = 1600;
    const rainPos = new Float32Array(RAIN_N * 3);
    for (let i = 0; i < RAIN_N; i += 1) {
      rainPos[i * 3] = (Math.random() - 0.5) * 4200;
      rainPos[i * 3 + 1] = Math.random() * 1400;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 4200;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({
        color: 0x9db8dd,
        size: 7,
        transparent: true,
        opacity: 0.55,
        sizeAttenuation: true,
        depthWrite: false,
      }),
    );
    rainPoints.visible = false;
    rainPoints.frustumCulled = false;
    scene.add(rainPoints);

    /* --------------------------------------------------------- walk mode */
    const walkGroup = buildWalkStation();
    walkGroup.visible = false;
    scene.add(walkGroup);
    const walkPlayer = { x: 0, z: -38, y: 0, yaw: 0, pitch: -0.04 };
    const walkKeys = new Set();
    let walkDrag = null;
    let walkGate01 = 0;
    let lastWalkZone = null;
    let lastWalkStation = null;

    function floorHeightAt(x, z) {
      if (z < 2) return 0;
      if (z < 14) return Math.abs(x) <= 3.4 ? 6 * ((z - 2) / 12) : null;
      if (x >= -11.5 && x <= -2) return 6;
      // Escalator top landing connects the ramp to the platform deck.
      if (z <= 17 && Math.abs(x) <= 3.4) return 6;
      return null;
    }
    function walkableAt(x, z) {
      if (z < 2) return x >= -14.5 && x <= 14.5 && z >= -41.5 && z <= 1.9;
      return floorHeightAt(x, z) != null;
    }
    function setupWalk(stationId) {
      const station = STATION_BY_ID.get(stationId);
      if (!station) return;
      const info = station.lineInfo?.[station.lines[0]];
      const prev = info?.prevId ? STATION_BY_ID.get(info.prevId) : null;
      const next = info?.nextId ? STATION_BY_ID.get(info.nextId) : null;
      const a = prev || station;
      const b = next || station;
      const tx = b.x - a.x;
      const tz = b.z - a.z;
      walkGroup.position.set(station.x, 0, station.z);
      walkGroup.rotation.y = Math.atan2(tx, tz);
      // Rebuild dynamic signs for this station.
      const signsGroup = walkGroup.userData.signs;
      while (signsGroup.children.length) {
        const c = signsGroup.children.pop();
        if (c.material?.map) c.material.map.dispose();
        if (c.material) c.material.dispose();
        signsGroup.remove(c);
      }
      const line = LINES.find((l) => l.id === station.lines[0]);
      const nameSign = makeSignSprite(station.name, station.tamil || null, line?.color || '#3b82f6');
      nameSign.position.set(0, 8.6, -40.5);
      nameSign.scale.set(7.5, 7.5 * (station.tamil ? 0.275 : 0.19), 1);
      signsGroup.add(nameSign);
      const ticketSign = makeSignSprite('TICKETS', 'டிக்கெட்', '#f5c542');
      ticketSign.position.set(-9, 6.4, -18);
      ticketSign.scale.set(9, 2.4, 1);
      signsGroup.add(ticketSign);
      const gateSign = makeSignSprite('ENTRY GATES', 'நுழைவு வாயில்', '#38bdf8');
      gateSign.position.set(0, 7.8, -6);
      gateSign.scale.set(5.5, 1.5, 1);
      signsGroup.add(gateSign);
      const platformSign = makeSignSprite(station.name, 'PLATFORM · நடைமேடை', line?.color || '#3b82f6');
      platformSign.position.set(-6, 11.4, 30);
      platformSign.scale.set(7, 1.9, 1);
      signsGroup.add(platformSign);

      walkPlayer.x = 0;
      walkPlayer.z = -38;
      walkPlayer.y = 0;
      walkPlayer.yaw = 0;
      walkPlayer.pitch = -0.04;
      walkGate01 = 0;
      lastWalkZone = null;
      lastWalkStation = stationId;
      walkGroup.updateMatrixWorld(true);
    }
    setupWalk(simRef.current.walkStationId || 'vadapalani');

    /* ------------------------------------------------------- camera moves */
    let camAnim = null;
    let followPrev = null;
    let followTrain = null;

    function flyTo(pos, target, duration = 1500) {
      camAnim = {
        start: performance.now(),
        duration,
        fromPos: camera.position.clone(),
        toPos: pos.clone(),
        fromTarget: controls.target.clone(),
        toTarget: target.clone(),
      };
      controls.enabled = false;
    }

    function stationPos(id) {
      const s = STATION_BY_ID.get(id);
      if (!s) return null;
      return new THREE.Vector3(s.x, stationHeight(s), s.z);
    }

    function goViewpoint(preset, stationId) {
      followPrev = null;
      if (preset === 'follow') {
        simRef.current.cameraMode = 'follow';
        followTrain = trains.find((t) => t.lineId === 'blue') ?? trains[0] ?? null;
        if (followTrain) {
          pointAt(followTrain.path, followTrain.s, _tmpV);
          flyTo(
            _tmpV.clone().add(new THREE.Vector3(520, 330, 620)),
            _tmpV.clone(),
            1200,
          );
        }
        return;
      }
      if (preset === 'top') {
        flyTo(new THREE.Vector3(0, 31500, 9200), new THREE.Vector3(0, 0, 8500), 1600);
        return;
      }
      const p = stationPos(stationId);
      if (!p) return;
      if (preset === 'entrance') {
        flyTo(p.clone().add(new THREE.Vector3(650, 170, 950)), p.clone().add(new THREE.Vector3(0, 12, 0)), 1600);
      } else if (preset === 'platform') {
        flyTo(p.clone().add(new THREE.Vector3(330, 95, 360)), p.clone().add(new THREE.Vector3(0, 24, 0)), 1600);
      } else if (preset === 'airport') {
        flyTo(p.clone().add(new THREE.Vector3(2100, 950, 2400)), p.clone().add(new THREE.Vector3(0, 10, 0)), 1600);
      } else {
        flyTo(p.clone().add(new THREE.Vector3(950, 700, 1050)), p.clone().add(new THREE.Vector3(0, 20, 0)), 1600);
      }
    }

    function goMode(mode) {
      followPrev = null;
      if (mode === 'top') {
        flyTo(new THREE.Vector3(0, 31500, 9200), new THREE.Vector3(0, 0, 8500), 1500);
      } else if (mode === 'follow') {
        goViewpoint('follow', null);
      } else if (mode === 'track') {
        const id = simRef.current.selectedStationId || 'alandur';
        goViewpoint('platform', id);
      } else {
        flyTo(
          new THREE.Vector3(-10400, 7800, 15000),
          new THREE.Vector3(-400, 0, 4600),
          1500,
        );
      }
    }

    /* ------------------------------------------------------ simulator */
    const simPos = new THREE.Vector3();
    const simNext = new THREE.Vector3();
    let sim = null;
    let simElapsed = 0;
    let simCamPrev = null;
    let simAnnouncement = '';
    let lastSimUiAt = 0;

    function applySimCameraVisibility() {
      const passengerCam = simRef.current.simCamera === 'passenger';
      simInterior.visible = passengerCam;
      simShell.visible = passengerCam;
      simInterior.userData.lights?.forEach((l) => {
        l.visible = passengerCam;
      });
      simTrainBuild.bodyParts.forEach((m) => {
        m.visible = !passengerCam;
      });
      simTrainBuild.doorLeaves.forEach((m) => {
        m.visible = !passengerCam;
      });
      // Station roof slabs intersect the train space at stations; hide the
      // station buildings while riding in driver/passenger cameras.
      const hideStations =
        simRef.current.tab === 'simulator' &&
        (passengerCam || simRef.current.simCamera === 'driver');
      for (const m of stationMeshes) m.visible = !hideStations;
      // Station labels are depth-test-off sprites; hide them in cab/interior
      // cameras so they do not draw through the train.
      labelsGroup.visible = simRef.current.showLabels !== false && !hideStations;
    }

    function simLimitAt(journey, s) {
      let limitKmh = journey.maxSpeedKmh;
      for (const L of journey.limits || []) {
        if (s >= L.fromM && s < L.toM) limitKmh = Math.min(limitKmh, L.maxKmh);
      }
      return (limitKmh * 1000) / 3600;
    }

    function positionSimTrain() {
      if (!sim) return;
      const j = sim.journey;
      const path = linePaths.get(j.localLineId);
      const abs = j.startAbs + j.dir * sim.s;
      pointAt(path, abs, simPos);
      simTrainGroup.position.set(simPos.x, simPos.y + 7, simPos.z);
      pointAt(path, abs + j.dir * 90, simNext);
      if (simNext.distanceToSquared(simPos) > 0.01) {
        simTrainGroup.lookAt(simNext.x, simPos.y + 7, simNext.z);
      }
      simTrainGroup.updateMatrixWorld(true);
    }

    function simSay(en, taName) {
      simAnnouncement = en;
      if (sound.enabled) {
        sound.announce(en, taName || null);
      }
    }

    function pushSimUi(force = false) {
      const now = performance.now();
      if (!force && now - lastSimUiAt < 180) return;
      lastSimUiAt = now;
      if (!sim) return;
      const j = sim.journey;
      const cur = j.stations[sim.currentIdx];
      const next = sim.nextIdx != null && sim.nextIdx < j.stations.length ? j.stations[sim.nextIdx] : null;
      propsRef.current.onSimState?.({
        state: sim.state,
        speedKmh: Math.round(sim.v * 3.6),
        currentStation: cur?.name || null,
        nextStation: next?.name || null,
        progress: j.totalM > 0 ? sim.s / j.totalM : 0,
        distanceM: sim.s,
        totalM: j.totalM,
        doorsOpen: sim.door01,
        done: sim.state === 'finished',
        announcement: simAnnouncement,
        hasStops: j.stations.filter((s) => s.stop).length,
        stopIndex: sim.currentIdx,
        stationCount: j.stations.length,
      });
      sound.setTrainLevel(sim.v / 22.2);
    }

    function setSimPhase(phase) {
      sim.state = phase;
      sim.phaseT = 0;
      const j = sim.journey;
      if (phase === 'opening' || phase === 'boarding') {
        sound.doorChime();
      } else if (phase === 'closing') {
        sound.doorChime();
      } else if (phase === 'running') {
        sim.nextIdx = j.stations.findIndex((s, i) => i > sim.currentIdx && s.stop);
        const ns = sim.nextIdx >= 0 ? j.stations[sim.nextIdx] : null;
        if (ns) {
          simSay(`Next station, ${ns.name}`, ns.tamil || null);
        }
      } else if (phase === 'dwell-open') {
        const cur = j.stations[sim.currentIdx];
        if (cur && sim.currentIdx > 0) {
          simSay(`We have arrived at ${cur.name}`, cur.tamil || null);
        }
      }
    }

    function setupSimulator(routeId, fromId, toId) {
      const journey = buildRouteJourney(routeId, fromId, toId);
      if (!journey) {
        sim = null;
        simTrainGroup.visible = false;
        return;
      }
      sim = {
        journey,
        s: 0,
        v: 0,
        state: 'boarding',
        phaseT: 0,
        door01: 1,
        currentIdx: 0,
        nextIdx: journey.stations.findIndex((s, i) => i > 0 && s.stop),
      };
      simElapsed = 0;
      simAnnouncement = `Boarding at ${journey.stations[0].name}. Train to ${journey.stations[journey.stations.length - 1].name}.`;
      // Livery colour from the corridor.
      if (simTrainBuild.bodyParts[0]) {
        simTrainBuild.bodyParts[0].material.color.copy(new THREE.Color(journey.line.color));
      }
      applySimCameraVisibility();
      positionSimTrain();
      simTrainGroup.visible = simRef.current.tab === 'simulator';
      pushSimUi(true);
    }

    function updateSimulator(dt) {
      if (!sim) return;
      const j = sim.journey;
      const dts = simRef.current.playing ? dt * (simRef.current.speed || 1) : 0;
      simElapsed += dts;
      sim.phaseT += dts;
      const ACC = SIMULATOR.operations?.accelerationMps2 || 1.0;
      const BRK = SIMULATOR.operations?.serviceBrakeMps2 || 0.85;
      const DWELL = SIMULATOR.operations?.dwellSeconds || 22;

      if (sim.state === 'boarding') {
        sim.door01 = 1;
        if (sim.phaseT >= 5) setSimPhase('closing');
      } else if (sim.state === 'dwell-settle') {
        sim.door01 = 0;
        if (sim.phaseT >= 1.4) setSimPhase('opening');
      } else if (sim.state === 'opening') {
        sim.door01 = Math.min(1, sim.phaseT / 2.6);
        if (sim.phaseT >= 2.6) {
          sim.door01 = 1;
          setSimPhase('dwell-open');
        }
      } else if (sim.state === 'dwell-open') {
        sim.door01 = 1;
        const isTerminus = sim.currentIdx >= j.stations.length - 1;
        const dur = isTerminus ? 8 : DWELL;
        if (sim.phaseT >= dur) {
          if (isTerminus) {
            sim.state = 'finished';
            simAnnouncement = `Journey complete. Welcome to ${j.stations[sim.currentIdx].name}.`;
          } else {
            setSimPhase('closing');
          }
        }
      } else if (sim.state === 'closing') {
        sim.door01 = Math.max(0, 1 - sim.phaseT / 3.6);
        if (sim.phaseT >= 3.6) {
          sim.door01 = 0;
          setSimPhase('running');
        }
      } else if (sim.state === 'running') {
        const target = j.stations[sim.nextIdx];
        if (!target) {
          sim.state = 'finished';
        } else {
          const distToStop = target.localM - sim.s;
          const desired = Math.min(simLimitAt(j, sim.s), Math.sqrt(2 * BRK * Math.max(0, distToStop)));
          if (sim.v < desired) sim.v = Math.min(desired, sim.v + ACC * dts);
          else sim.v = Math.max(desired, sim.v - BRK * dts);
          sim.s += sim.v * dts;
          if ((distToStop <= 2 && sim.v < 0.7) || sim.s >= target.localM) {
            sim.s = target.localM;
            sim.v = 0;
            sim.currentIdx = sim.nextIdx;
            setSimPhase('dwell-settle');
          }
        }
      }

      for (const leaf of simTrainBuild.doorLeaves) {
        leaf.position.z = leaf.userData.baseZ + leaf.userData.slideDir * sim.door01 * 7.5;
      }
      positionSimTrain();
      pushSimUi(false);
    }

    /* ------------------------------------------------------ walk mode */
    function updateWalk(dt) {
      const run = walkKeys.has('ShiftLeft') || walkKeys.has('ShiftRight');
      const speed = (run ? 9.5 : 4.6) * dt;
      let fwdIn = 0;
      let strafeIn = 0;
      if (walkKeys.has('KeyW') || walkKeys.has('ArrowUp')) fwdIn += 1;
      if (walkKeys.has('KeyS') || walkKeys.has('ArrowDown')) fwdIn -= 1;
      if (walkKeys.has('KeyA') || walkKeys.has('ArrowLeft')) strafeIn -= 1;
      if (walkKeys.has('KeyD') || walkKeys.has('ArrowRight')) strafeIn += 1;
      if (walkInput.active) {
        fwdIn += -walkInput.y;
        strafeIn += walkInput.x;
      }
      const mag = Math.hypot(fwdIn, strafeIn);
      if (mag > 0.01) {
        const scale = Math.min(1, mag) / mag;
        fwdIn *= scale;
        strafeIn *= scale;
        const fx = Math.sin(walkPlayer.yaw);
        const fz = Math.cos(walkPlayer.yaw);
        const rx = -Math.cos(walkPlayer.yaw);
        const rz = Math.sin(walkPlayer.yaw);
        const dx = (fx * fwdIn + rx * strafeIn) * speed;
        const dz = (fz * fwdIn + rz * strafeIn) * speed;
        const gatePassed = Boolean(simRef.current.walkGatePassed);
        const counterBlocked = (x, z) => x >= -15.2 && x <= -4.4 && z >= -20.1 && z <= -15.9;
        const tryMove = (nx, nz) => {
          if (!gatePassed && walkPlayer.z < -6 && nz >= -6) return false;
          if (counterBlocked(nx, nz)) return false;
          if (!walkableAt(nx, nz)) return false;
          walkPlayer.x = nx;
          walkPlayer.z = nz;
          return true;
        };
        if (!tryMove(walkPlayer.x + dx, walkPlayer.z)) {
          // try z-only below
        }
        if (!tryMove(walkPlayer.x, walkPlayer.z + dz)) {
          // axis slide exhausted; position unchanged on that axis
        }
        const fy = floorHeightAt(walkPlayer.x, walkPlayer.z);
        if (fy != null) walkPlayer.y = fy;
      }

      // Fare-gate flaps slide open once the ticket is scanned.
      const gateTarget = simRef.current.walkGatePassed ? 1 : 0;
      walkGate01 += (gateTarget - walkGate01) * Math.min(1, dt * 3);
      for (const flap of walkGroup.userData.gateFlaps || []) {
        flap.position.x = flap.userData.baseX + Math.sign(flap.userData.baseX || 1) * walkGate01 * 1.5;
      }

      // Camera (eye height 5.2 units above the floor underfoot).
      const eye = new THREE.Vector3(walkPlayer.x, walkPlayer.y + 5.2, walkPlayer.z);
      const fx = Math.sin(walkPlayer.yaw);
      const fz = Math.cos(walkPlayer.yaw);
      const look = eye
        .clone()
        .add(new THREE.Vector3(fx * Math.cos(walkPlayer.pitch), Math.sin(walkPlayer.pitch), fz * Math.cos(walkPlayer.pitch)).multiplyScalar(10));
      walkGroup.updateMatrixWorld(true);
      camera.position.copy(walkGroup.localToWorld(eye));
      controls.target.copy(walkGroup.localToWorld(look));

      // Interaction zones for the HUD.
      let zone = 'street';
      const { x, z } = walkPlayer;
      if (z >= 14) zone = 'platform';
      else if (z >= 2) zone = 'escalator';
      else if (x >= -4 && x <= 4 && z >= -22 && z <= -14) zone = 'ticket';
      else if (z >= -11 && z <= -1 && Math.abs(x) < 9) zone = 'gate';
      else if (z >= -2) zone = 'concourse';
      if (zone !== lastWalkZone) {
        lastWalkZone = zone;
        propsRef.current.onWalkZone?.(zone);
      }
    }

    /* Picking (click vs drag). */
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    function pickStation(clientX, clientY) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(stationMeshes, false);
      return hits[0]?.object?.userData?.stationId ?? null;
    }
    function onPointerDown(e) {
      downX = e.clientX;
      downY = e.clientY;
      if (simRef.current.tab === 'walk') {
        walkDrag = { x: e.clientX, y: e.clientY };
      }
    }
    function onPointerUp(e) {
      if (walkDrag) {
        walkDrag = null;
        return;
      }
      if (simRef.current.tab === 'passenger' || simRef.current.tab === 'walk') return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const id = pickStation(e.clientX, e.clientY);
      if (id) propsRef.current.onSelectStation?.(id);
    }
    function onPointerMove(e) {
      if (walkDrag && simRef.current.tab === 'walk') {
        const dx = e.clientX - walkDrag.x;
        const dy = e.clientY - walkDrag.y;
        walkDrag = { x: e.clientX, y: e.clientY };
        walkPlayer.yaw += dx * 0.0032;
        walkPlayer.pitch = THREE.MathUtils.clamp(walkPlayer.pitch - dy * 0.0028, -1.1, 1.1);
        return;
      }
      if (e.buttons) return;
      if (simRef.current.tab === 'passenger' || simRef.current.tab === 'walk' || simRef.current.tab === 'simulator') return;
      const id = pickStation(e.clientX, e.clientY);
      renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
    }
    function onKeyDown(e) {
      if (simRef.current.tab !== 'walk') return;
      if (e.code.startsWith('Arrow')) e.preventDefault();
      walkKeys.add(e.code);
    }
    function onKeyUp(e) {
      walkKeys.delete(e.code);
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const resizeObserver = new ResizeObserver(() => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(mount);

    /* --------------------------------------------------- prop synchronisation */
    let wasPassenger = false;
    let wasWalk = false;
    const api = {
      syncFromProps(p) {
        for (const line of LINES) {
          const grp = lineGroups.get(line.id);
          if (grp) grp.visible = p.visibleLines?.[line.id] !== false;
        }
        for (const station of STATIONS) {
          const grp = stationGroups.get(station.id);
          if (grp) grp.visible = station.lines.some((id) => p.visibleLines?.[id] !== false);
        }
        buildings.visible = p.showCity !== false;
        labelsGroup.visible = p.showLabels !== false;

        const dpr = Math.min(window.devicePixelRatio || 1, p.quality === 'low' ? 1 : p.quality === 'medium' ? 1.5 : 2);
        renderer.setPixelRatio(dpr);

        const passenger = p.tab === 'passenger';
        const walk = p.tab === 'walk';
        const simulatorTab = p.tab === 'simulator';
        interiorGroup.visible = passenger;
        cityGroup.visible = !passenger && !walk;
        walkGroup.visible = walk;
        simTrainGroup.visible = simulatorTab && Boolean(sim);
        // Ambient trains are replaced by the simulator train in its tab.
        for (const t of trains) t.group.visible = !simulatorTab;
        interiorGroup.userData.lights?.forEach((l) => {
          l.visible = passenger;
        });
        if (walk && lastWalkStation !== p.walkStationId) {
          setupWalk(p.walkStationId || 'vadapalani');
        }
        if (walk) controls.enabled = false;
        applySimCameraVisibility();
        if (passenger && !wasPassenger) {
          flyTo(new THREE.Vector3(0, 11.5, 69), new THREE.Vector3(0, 8, -50), 900);
        } else if (!passenger && wasPassenger && !walk && !simulatorTab) {
          // Back to the city: restore the default perspective framing.
          flyTo(
            new THREE.Vector3(-10400, 7800, 15000),
            new THREE.Vector3(-400, 0, 4600),
            1100,
          );
        }
        if (!walk && wasWalk && (p.tab === 'explore' || p.tab === 'overview' || p.tab === 'cameras')) {
          flyTo(
            new THREE.Vector3(-10400, 7800, 15000),
            new THREE.Vector3(-400, 0, 4600),
            1100,
          );
        }
        wasPassenger = passenger;
        wasWalk = walk;
      },
      goCommand(cmd) {
        if (!cmd) return;
        if (cmd.kind === 'viewpoint') {
          const vp = VIEWPOINTS.find((v) => v.id === cmd.viewpointId);
          if (vp) goViewpoint(vp.preset, vp.stationId);
        } else if (cmd.kind === 'flyStation') {
          goViewpoint('station', cmd.stationId);
        } else if (cmd.kind === 'platform') {
          goViewpoint('platform', cmd.stationId);
        } else if (cmd.kind === 'mode') {
          goMode(cmd.mode);
        } else if (cmd.kind === 'zoomIn' || cmd.kind === 'zoomOut') {
          const dir = camera.position.clone().sub(controls.target);
          const dist = dir.length();
          const factor = cmd.kind === 'zoomIn' ? 0.72 : 1.38;
          const newDist = THREE.MathUtils.clamp(dist * factor, 120, 90000);
          const newPos = controls.target.clone().add(dir.normalize().multiplyScalar(newDist));
          flyTo(newPos, controls.target.clone(), 450);
        } else if (cmd.kind === 'resetView') {
          goMode('perspective');
        }
      },
      setJourney,
      setupSim(routeId, fromId, toId) {
        setupSimulator(routeId, fromId, toId);
      },
    };
    apiRef.current = api;
    api.syncFromProps(propsRef.current);

    /* ------------------------------------------------------------ animate */
    const clock = new THREE.Clock();
    let raf = 0;
    const nightSky = new THREE.Color(0x070c16);
    const daySky = new THREE.Color(0x9dbfd8);
    const sky = new THREE.Color();
    const nextPos = new THREE.Vector3();
    const trainPos = new THREE.Vector3();

    function animate() {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const sim = simRef.current;

      /* Day / night lighting from the simulated hour. */
      const hour = sim.hour;
      const dayMix = THREE.MathUtils.clamp(Math.sin(((hour - 6) / 12) * Math.PI), 0, 1);
      sky.lerpColors(nightSky, daySky, dayMix * 0.9);
      scene.background.copy(interiorGroup.visible ? nightSky : sky);
      scene.fog.color.copy(sky);
      const fogScale = simRef.current.weather === 'rain' ? 0.42 : simRef.current.weather === 'cloudy' ? 0.7 : 1;
      scene.fog.near = (24000 + dayMix * 14000) * fogScale;
      scene.fog.far = (68000 + dayMix * 26000) * fogScale;
      const sunAngle = ((hour - 6) / 12) * Math.PI;
      sun.position.set(Math.cos(sunAngle) * 22000, Math.max(900, Math.sin(sunAngle) * 16000), 10000);
      const weatherDim = simRef.current.weather === 'rain' ? 0.55 : simRef.current.weather === 'cloudy' ? 0.78 : 1;
      sun.intensity = (0.5 + dayMix * 2.0) * weatherDim;
      sun.color.setHSL(0.1, dayMix > 0.25 ? 0.35 : 0.6, 0.72);
      hemi.intensity = (0.7 + dayMix * 0.45) * weatherDim;
      amb.intensity = 0.4 + dayMix * 0.25;
      ground.material.color.setHex(dayMix > 0.45 ? 0x304a66 : 0x1a2c46);

      /* Trains. */
      if (cityGroup.visible) {
        for (const train of trains) {
          if (sim.playing) {
            train.s += train.dir * 165 * sim.speed * dt;
            if (train.s >= train.path.total) {
              train.s = train.path.total;
              train.dir = -1;
            } else if (train.s <= 0) {
              train.s = 0;
              train.dir = 1;
            }
          }
          pointAt(train.path, train.s, trainPos);
          train.group.position.set(trainPos.x, trainPos.y + 7, trainPos.z);
          pointAt(train.path, train.s + train.dir * 90, nextPos);
          if (nextPos.distanceToSquared(trainPos) > 0.01) {
            train.group.lookAt(nextPos.x, trainPos.y + 7, nextPos.z);
          }
        }
      }

      /* Simulator train + cameras. */
      if (simRef.current.tab === 'simulator' && sim) {
        updateSimulator(dt);
        const camMode = simRef.current.simCamera || 'cinematic';
        if (camMode === 'free') {
          controls.enabled = true;
          if (simCamPrev !== 'free') controls.target.copy(simTrainGroup.position);
        } else {
          controls.enabled = false;
          const centre = simTrainGroup.position;
          const fwd = simNext.clone().sub(simPos);
          fwd.y = 0;
          if (fwd.lengthSq() < 0.01) fwd.set(0, 0, sim.journey.dir >= 0 ? 1 : -1);
          fwd.normalize();
          const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
          let desPos;
          let desTgt;
          let k;
          if (camMode === 'driver') {
            desPos = simTrainGroup.localToWorld(new THREE.Vector3(0, 40, 118));
            desTgt = simTrainGroup.localToWorld(new THREE.Vector3(0, 14, 750));
            k = 1 - Math.exp(-dt * 12);
          } else if (camMode === 'passenger') {
            desPos = simTrainGroup.localToWorld(new THREE.Vector3(0, 24, 58));
            desTgt = simTrainGroup.localToWorld(new THREE.Vector3(0, 20, -80));
            k = 1 - Math.exp(-dt * 12);
          } else {
            // Cinematic director: chase / front-quarter / side / aerial cycle.
            const cycle = simElapsed % 55;
            const shot = cycle < 16 ? 'chase' : cycle < 28 ? 'front' : cycle < 41 ? 'side' : 'aerial';
            const up = new THREE.Vector3(0, 1, 0);
            if (shot === 'chase') {
              desPos = centre.clone().add(fwd.clone().multiplyScalar(-430)).add(up.clone().multiplyScalar(190));
            } else if (shot === 'front') {
              desPos = centre
                .clone()
                .add(fwd.clone().multiplyScalar(520))
                .add(right.clone().multiplyScalar(210))
                .add(up.clone().multiplyScalar(150));
            } else if (shot === 'side') {
              desPos = centre.clone().add(right.clone().multiplyScalar(560)).add(up.clone().multiplyScalar(160));
            } else {
              desPos = centre.clone().add(fwd.clone().multiplyScalar(-260)).add(up.clone().multiplyScalar(1150));
            }
            desTgt = centre.clone().add(new THREE.Vector3(0, 26, 0));
            k = 1 - Math.exp(-dt * 1.7);
          }
          if (simCamPrev !== camMode) {
            // Snap on entering a camera mode (no long swoop from the city view).
            camera.position.copy(desPos);
            controls.target.copy(desTgt);
          } else {
            camera.position.lerp(desPos, k);
            controls.target.lerp(desTgt, k);
          }
        }
        simCamPrev = camMode;
      }

      if (simRef.current.tab === 'walk') {
        updateWalk(dt);
      }

      /* Rain. */
      const raining = simRef.current.weather === 'rain' && !interiorGroup.visible && !walkGroup.visible;
      rainPoints.visible = raining;
      if (raining) {
        rainPoints.position.set(camera.position.x, 0, camera.position.z);
        const attr = rainGeo.attributes.position;
        for (let i = 0; i < RAIN_N; i += 1) {
          let y = attr.getY(i) - 950 * dt;
          if (y < 0) y += 1400;
          attr.setY(i, y);
        }
        attr.needsUpdate = true;
      }

      /* Follow-train camera. */
      const following =
        !interiorGroup.visible &&
        simRef.current.tab !== 'simulator' &&
        simRef.current.tab !== 'walk' &&
        (sim.cameraMode === 'follow') &&
        followTrain &&
        !camAnim;
      if (following && followTrain) {
        pointAt(followTrain.path, followTrain.s, trainPos);
        if (followPrev) {
          const delta = trainPos.clone().sub(followPrev);
          camera.position.add(delta);
          controls.target.add(delta);
        } else {
          controls.target.copy(trainPos);
        }
        followPrev = trainPos.clone();
      } else if (sim.cameraMode !== 'follow') {
        followPrev = null;
      }

      /* Camera animation. */
      if (camAnim) {
        const k = THREE.MathUtils.clamp((performance.now() - camAnim.start) / camAnim.duration, 0, 1);
        const e = 1 - Math.pow(1 - k, 3);
        camera.position.lerpVectors(camAnim.fromPos, camAnim.toPos, e);
        controls.target.lerpVectors(camAnim.fromTarget, camAnim.toTarget, e);
        if (k >= 1) {
          camAnim = null;
          controls.enabled = true;
          followPrev = null;
        }
      }

      /* Selected station marker. */
      const sel = STATION_BY_ID.get(sim.selectedStationId);
      if (sel && cityGroup.visible) {
        selectionGroup.visible = true;
        selectionGroup.position.set(sel.x, stationHeight(sel) + 40, sel.z);
        const pulse = 1 + Math.sin(t * 3.2) * 0.09;
        selRing.scale.set(pulse, pulse, pulse);
      } else {
        selectionGroup.visible = false;
      }

      /* Labels: scale with distance, fade when far away. */
      if (labelsGroup.visible && camera) {
        for (const { sprite, station } of labelSprites) {
          const dist = camera.position.distanceTo(sprite.position);
          const w = THREE.MathUtils.clamp(dist * 0.11, 480, 4400);
          sprite.scale.set(w, w * 0.22, 1);
          const important = station.interchange || station.id === sim.selectedStationId;
          let opacity = 0.95;
          if (dist > 11500 && !important) opacity = 0;
          else if (dist > 7500 && !important) opacity = 0.3;
          sprite.material.opacity = opacity;
          sprite.visible = opacity > 0;
        }
      }

      if (simRef.current.tab === 'walk') {
        camera.lookAt(controls.target);
      } else {
        controls.update();
      }
      renderer.render(scene, camera);
    }
    animate();

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      controls.dispose();
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
      if (apiRef.current === api) apiRef.current = null;
    };
    // Scene is created once; prop updates flow through simRef/apiRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* External commands (camera buttons, viewpoints, journey). */
  useEffect(() => {
    apiRef.current?.goCommand(props.camCommand);
  }, [props.camCommand]);

  useEffect(() => {
    apiRef.current?.setJourney(props.journey);
  }, [props.journey]);

  useEffect(() => {
    if (props.simConfig) {
      apiRef.current?.setupSim(
        props.simConfig.routeId,
        props.simConfig.fromId,
        props.simConfig.toId,
      );
    }
  }, [props.simConfig]);

  return <div ref={mountRef} className="metro-canvas" aria-label="Chennai Metro 3D simulation canvas" />;
}
