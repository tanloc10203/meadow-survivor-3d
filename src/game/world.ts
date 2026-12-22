import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ARENA_RADIUS, PALETTE } from './config';
import { BIOMES, type BiomeId } from './biomes';
import { createTerrainTexture, type TerrainTexKind } from './textures';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mergeFlatParts(parts: THREE.BufferGeometry[]) {
  const nonIndexed = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(nonIndexed, false);
  for (let i = 0; i < parts.length; i++) {
    if (nonIndexed[i] !== parts[i]) nonIndexed[i].dispose();
    parts[i].dispose();
  }
  merged.computeVertexNormals();
  return merged;
}

function buildPineCanopyGeometry() {
  const bottom = new THREE.ConeGeometry(1.75, 2.5, 6);
  bottom.translate(0, 1.25, 0);
  const top = new THREE.ConeGeometry(1.22, 2.1, 6);
  top.translate(0, 2.75, 0);
  return mergeFlatParts([bottom, top]);
}

// Anchored at local y = -1.15 so canopyMesh instances (pos.y = s * 1.15) sit flush on Y = 0!
function buildStormSpireGeometry() {
  const main = new THREE.ConeGeometry(1.35, 4.4, 5);
  main.rotateZ(0.14);
  main.translate(0, 1.05, 0);
  const shard = new THREE.ConeGeometry(0.85, 2.6, 4);
  shard.rotateZ(-0.28);
  shard.translate(0.75, 0.15, 0.35);
  return mergeFlatParts([main, shard]);
}

function buildIceSpireGeometry() {
  const tall = new THREE.ConeGeometry(1.05, 4.8, 5);
  tall.translate(0, 1.25, 0);
  const left = new THREE.ConeGeometry(0.72, 3.0, 5);
  left.rotateZ(0.24);
  left.translate(-0.78, 0.35, 0.25);
  const right = new THREE.ConeGeometry(0.68, 2.5, 5);
  right.rotateZ(-0.26);
  right.translate(0.76, 0.1, -0.2);
  return mergeFlatParts([tall, left, right]);
}

function buildVolcanoSpireGeometry() {
  const cone = new THREE.CylinderGeometry(0.62, 1.95, 3.3, 7);
  cone.translate(0, 0.5, 0);
  const rim = new THREE.CylinderGeometry(0.76, 0.62, 0.45, 7);
  rim.translate(0, 2.25, 0);
  const side = new THREE.ConeGeometry(0.82, 2.1, 5);
  side.translate(1.05, -0.1, 0.45);
  return mergeFlatParts([cone, rim, side]);
}

function buildPyramidGeometry() {
  const b1 = new THREE.CylinderGeometry(1.45, 1.95, 1.1, 4);
  b1.rotateY(Math.PI / 4);
  b1.translate(0, -0.6, 0);
  const b2 = new THREE.CylinderGeometry(0.95, 1.38, 1.05, 4);
  b2.rotateY(Math.PI / 4);
  b2.translate(0, 0.48, 0);
  const cap = new THREE.ConeGeometry(0.9, 1.35, 4);
  cap.rotateY(Math.PI / 4);
  cap.translate(0, 1.68, 0);
  return mergeFlatParts([b1, b2, cap]);
}

function buildVoidCrystalGeometry() {
  const main = new THREE.OctahedronGeometry(1.18, 0);
  main.scale(0.85, 2.25, 0.85);
  main.translate(0, 1.55, 0);
  const base = new THREE.CylinderGeometry(0.95, 1.28, 0.65, 6);
  base.translate(0, -0.82, 0);
  return mergeFlatParts([main, base]);
}

function buildPillarGeometry() {
  const shaft = new THREE.CylinderGeometry(0.62, 0.74, 4.2, 7);
  shaft.translate(0, 2.1, 0);
  const base = new THREE.CylinderGeometry(0.92, 1.0, 0.5, 7);
  base.translate(0, 0.25, 0);
  return mergeFlatParts([shaft, base]);
}

function buildObeliskGeometry() {
  const shaft = new THREE.CylinderGeometry(0.38, 0.78, 3.9, 4);
  shaft.rotateY(Math.PI / 4);
  shaft.translate(0, 1.95, 0);
  const tip = new THREE.ConeGeometry(0.38, 1.15, 4);
  tip.rotateY(Math.PI / 4);
  tip.translate(0, 4.48, 0);
  const plinth = new THREE.BoxGeometry(1.55, 0.55, 1.55);
  plinth.translate(0, 0.27, 0);
  return mergeFlatParts([shaft, tip, plinth]);
}

function buildCrystalPillarGeometry() {
  const shaft = new THREE.CylinderGeometry(0.42, 0.66, 3.6, 6);
  shaft.translate(0, 1.8, 0);
  const tip = new THREE.ConeGeometry(0.42, 1.3, 6);
  tip.translate(0, 4.25, 0);
  const shard = new THREE.ConeGeometry(0.34, 1.7, 5);
  shard.rotateZ(0.28);
  shard.translate(-0.55, 0.85, 0.1);
  return mergeFlatParts([shaft, tip, shard]);
}

function buildGrassTuftGeometry() {
  const parts = [];
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.ConeGeometry(0.11, 0.55 + (i % 2) * 0.14, 3);
    const angle = (i * Math.PI * 2) / 3;
    blade.rotateZ(0.24);
    blade.rotateY(angle);
    blade.translate(Math.cos(angle) * 0.1, 0.24, Math.sin(angle) * 0.1);
    parts.push(blade);
  }
  return mergeFlatParts(parts);
}

function buildCrystalTuftGeometry() {
  const a = new THREE.ConeGeometry(0.18, 0.72, 4);
  a.translate(0, 0.36, 0);
  const b = new THREE.ConeGeometry(0.13, 0.48, 4);
  b.rotateZ(0.38);
  b.translate(-0.18, 0.22, 0.08);
  const c = new THREE.ConeGeometry(0.12, 0.42, 4);
  c.rotateZ(-0.34);
  c.translate(0.17, 0.19, -0.06);
  return mergeFlatParts([a, b, c]);
}

/**
 * Builds the sunlit low-poly meadow & ancient ruins arena.
 * All static props are batched into InstancedMeshes with baked blob shadows (9 draw calls total).
 */
export function buildWorld(scene, textures) {
  const rand = mulberry32(1337);
  const colliders = []; // { x, z, r }
  const staticShadows = []; // { x, z, s }

  // 1. Lighting: 1 HemisphereLight + 1 DirectionalLight (NO shadow map for max GPU performance)
  scene.background = new THREE.Color(PALETTE.sky);
  scene.fog = new THREE.FogExp2(PALETTE.fog, 0.0102);

  const hemi = new THREE.HemisphereLight(PALETTE.hemiSky, PALETTE.hemiGround, 1.25);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(PALETTE.sun, 1.35);
  sun.position.set(28, 46, 22);
  scene.add(sun);

  // 2. Ground plane (classic sunlit green grass on Meadow, neutral tintable ground on Boss biomes!)
  const groundGeo = new THREE.CircleGeometry(ARENA_RADIUS + 46, 48);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshLambertMaterial({ map: textures.grass, color: 0xffffff });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = false;
  ground.matrixAutoUpdate = false;
  ground.updateMatrix();
  scene.add(ground);

  // 3. Central stone courtyard disc (landmark)
  const discGeo = new THREE.PlaneGeometry(18, 18);
  discGeo.rotateX(-Math.PI / 2);
  const discMat = new THREE.MeshBasicMaterial({
    map: textures.sanctuary,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.y = 0.03;
  disc.renderOrder = 1;
  disc.matrixAutoUpdate = false;
  disc.updateMatrix();
  scene.add(disc);

  // 3b. Visible arena boundary ring (PUBG-style safe-zone border so player never hits an invisible wall)
  const borderGeo = new THREE.RingGeometry(ARENA_RADIUS - 0.55, ARENA_RADIUS + 0.35, 96);
  borderGeo.rotateX(-Math.PI / 2);
  const borderMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const borderRing = new THREE.Mesh(borderGeo, borderMat);
  borderRing.position.y = 0.05;
  borderRing.renderOrder = 1;
  borderRing.matrixAutoUpdate = false;
  borderRing.updateMatrix();
  scene.add(borderRing);

  const canPlace = (x, z, r, pad = 6.2) => {
    const dCenterSq = x * x + z * z;
    if (dCenterSq < (11.5 + r) * (11.5 + r)) return false;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const dx = x - c.x;
      const dz = z - c.z;
      const minD = r + c.r + pad;
      if (dx * dx + dz * dz < minD * minD) return false;
    }
    return true;
  };

  // Placement lists
  const pillars = [];
  const trees = [];
  const rocks = [];

  // 4. Perimeter ring of ancient stone pillars (visual boundary)
  const ringCount = 52;
  for (let i = 0; i < ringCount; i++) {
    const a = (i / ringCount) * Math.PI * 2 + (rand() - 0.5) * 0.03;
    const dist = ARENA_RADIUS + 1.4 + (rand() - 0.5) * 1.1;
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    const sx = 0.95 + rand() * 0.35;
    const sy = 0.55 + rand() * 1.05;
    pillars.push({
      x,
      z,
      sx,
      sy,
      ry: rand() * Math.PI * 2,
      tiltX: (rand() - 0.5) * 0.14,
      tiltZ: (rand() - 0.5) * 0.14,
      tint: 0.88 + rand() * 0.16,
    });
    staticShadows.push({ x, z, s: sx * 2.4 });
  }

  // Interior ancient ruin pillars (sparse cover & navigation landmarks, tighter collider for smooth sliding)
  for (let i = 0; i < 140 && pillars.length < ringCount + 12; i++) {
    const a = rand() * Math.PI * 2;
    const dist = 17 + rand() * (ARENA_RADIUS - 26);
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    if (!canPlace(x, z, 1.0, 7.0)) continue;
    const sx = 0.95 + rand() * 0.28;
    const sy = 0.45 + rand() * 0.85;
    pillars.push({
      x,
      z,
      sx,
      sy,
      ry: rand() * Math.PI * 2,
      tiltX: (rand() - 0.5) * 0.12,
      tiltZ: (rand() - 0.5) * 0.12,
      tint: 0.9 + rand() * 0.14,
    });
    colliders.push({ x, z, r: sx * 0.62 });
    staticShadows.push({ x, z, s: sx * 2.35 });
  }

  // Outer decorative forest backdrop (outside arena, no colliders needed)
  for (let i = 0; i < 86; i++) {
    const a = rand() * Math.PI * 2;
    const dist = ARENA_RADIUS + 4.5 + rand() * 24;
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    const s = 1.0 + rand() * 0.85;
    trees.push({ x, z, s, ry: rand() * Math.PI * 2, shade: rand() });
    staticShadows.push({ x, z, s: s * 3.8 });
  }

  // Sparse interior pine trees (trunk-sized collider only so player never snags on foliage)
  for (let i = 0; i < 240 && trees.length < 104; i++) {
    const a = rand() * Math.PI * 2;
    const dist = 19 + rand() * (ARENA_RADIUS - 26);
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    const s = 0.85 + rand() * 0.42;
    if (!canPlace(x, z, s * 0.7, 7.0)) continue;
    trees.push({ x, z, s, ry: rand() * Math.PI * 2, shade: rand() });
    colliders.push({ x, z, r: s * 0.4 });
    staticShadows.push({ x, z, s: s * 3.6 });
  }

  // Interior boulders (forgiving collider radius)
  for (let i = 0; i < 200 && rocks.length < 16; i++) {
    const a = rand() * Math.PI * 2;
    const dist = 15 + rand() * (ARENA_RADIUS - 23);
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    const sx = 0.85 + rand() * 0.78;
    const sy = 0.55 + rand() * 0.52;
    if (!canPlace(x, z, sx * 0.85, 6.2)) continue;
    rocks.push({
      x,
      z,
      sx,
      sy,
      sz: sx * (0.8 + rand() * 0.3),
      ry: rand() * Math.PI * 2,
      tint: 0.84 + rand() * 0.2,
    });
    colliders.push({ x, z, r: sx * 0.62 });
    staticShadows.push({ x, z, s: sx * 2.5 });
  }

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // Instanced Pillars (non-indexed flat normals already baked -> NO flatShading dFdx/dFdy cost!)
  const pillarGeo = buildPillarGeometry();
  const pillarMat = new THREE.MeshLambertMaterial({ color: BIOMES.meadow.pillar });
  const pillarMesh = new THREE.InstancedMesh(pillarGeo, pillarMat, pillars.length);
  for (let i = 0; i < pillars.length; i++) {
    const p = pillars[i];
    dummy.position.set(p.x, 0, p.z);
    dummy.rotation.set(p.tiltX, p.ry, p.tiltZ);
    dummy.scale.set(p.sx, p.sy, p.sx);
    dummy.updateMatrix();
    pillarMesh.setMatrixAt(i, dummy.matrix);
    color.setScalar(p.tint);
    pillarMesh.setColorAt(i, color);
  }
  pillarMesh.instanceMatrix.needsUpdate = true;
  pillarMesh.instanceColor.needsUpdate = true;
  pillarMesh.matrixAutoUpdate = false;
  pillarMesh.frustumCulled = false;
  scene.add(pillarMesh);

  // Instanced Trees (trunk + merged canopy = 2 draw calls, tinted cleanly by active biome!)
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 1.5, 5);
  trunkGeo.translate(0, 0.75, 0);
  const trunkMat = new THREE.MeshLambertMaterial({ color: BIOMES.meadow.trunk, flatShading: true });
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);

  const canopyGeo = buildPineCanopyGeometry();
  const canopyMat = new THREE.MeshLambertMaterial({ color: BIOMES.meadow.canopy });
  const canopyMesh = new THREE.InstancedMesh(canopyGeo, canopyMat, trees.length);

  for (let i = 0; i < trees.length; i++) {
    const t = trees[i];
    dummy.position.set(t.x, 0, t.z);
    dummy.rotation.set(0, t.ry, 0);
    dummy.scale.set(t.s, t.s, t.s);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, t.s * 1.15, t.z);
    dummy.updateMatrix();
    canopyMesh.setMatrixAt(i, dummy.matrix);
    color.setScalar(0.82 + t.shade * 0.26);
    canopyMesh.setColorAt(i, color);
  }
  trunkMesh.instanceMatrix.needsUpdate = true;
  trunkMesh.matrixAutoUpdate = false;
  trunkMesh.frustumCulled = false;
  canopyMesh.instanceMatrix.needsUpdate = true;
  canopyMesh.instanceColor.needsUpdate = true;
  canopyMesh.matrixAutoUpdate = false;
  canopyMesh.frustumCulled = false;
  scene.add(trunkMesh, canopyMesh);

  // Instanced Rocks (neutral shade * biome rockMat.color)
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshLambertMaterial({ color: BIOMES.meadow.rock, flatShading: true });
  const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rocks.length);
  for (let i = 0; i < rocks.length; i++) {
    const r = rocks[i];
    dummy.position.set(r.x, r.sy * 0.42, r.z);
    dummy.rotation.set(0.2, r.ry, 0.15);
    dummy.scale.set(r.sx, r.sy, r.sz);
    dummy.updateMatrix();
    rockMesh.setMatrixAt(i, dummy.matrix);
    color.setScalar(r.tint);
    rockMesh.setColorAt(i, color);
  }
  rockMesh.instanceMatrix.needsUpdate = true;
  rockMesh.instanceColor.needsUpdate = true;
  rockMesh.matrixAutoUpdate = false;
  rockMesh.frustumCulled = false;
  scene.add(rockMesh);

  // Instanced Grass Tufts (non-indexed flat normals baked -> NO dFdx/dFdy cost!)
  const maxGrass = 420;
  const grassGeo = buildGrassTuftGeometry();
  const grassMat = new THREE.MeshLambertMaterial({ color: BIOMES.meadow.grass });
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, maxGrass);
  for (let i = 0; i < maxGrass; i++) {
    const a = rand() * Math.PI * 2;
    const dist = 9.5 + Math.sqrt(rand()) * (ARENA_RADIUS - 11);
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    const s = 0.75 + rand() * 0.85;
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s * (0.8 + rand() * 0.5), s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
    color.setScalar(0.84 + rand() * 0.28);
    grassMesh.setColorAt(i, color);
  }
  grassMesh.instanceMatrix.needsUpdate = true;
  grassMesh.instanceColor.needsUpdate = true;
  grassMesh.matrixAutoUpdate = false;
  grassMesh.frustumCulled = false;
  scene.add(grassMesh);

  // Instanced Wildflowers (flat muted meadow petals so they NEVER look like floating XP gems!)
  const maxFlowers = 65;
  const flowerGeo = new THREE.CircleGeometry(0.11, 5);
  flowerGeo.rotateX(-Math.PI / 2);
  const flowerMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, maxFlowers);
  for (let i = 0; i < maxFlowers; i++) {
    const a = rand() * Math.PI * 2;
    const dist = 12 + Math.sqrt(rand()) * (ARENA_RADIUS - 14);
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    const s = 0.75 + rand() * 0.5;
    dummy.position.set(x, 0.045, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, 1, s);
    dummy.updateMatrix();
    flowerMesh.setMatrixAt(i, dummy.matrix);
    color.setHex(PALETTE.flowerColors[i % PALETTE.flowerColors.length]);
    flowerMesh.setColorAt(i, color);
  }
  flowerMesh.instanceMatrix.needsUpdate = true;
  flowerMesh.instanceColor.needsUpdate = true;
  flowerMesh.matrixAutoUpdate = false;
  flowerMesh.frustumCulled = false;
  scene.add(flowerMesh);

  // Baked Static Blob Shadows (uploaded once, zero per-frame cost)
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.shadow,
    transparent: true,
    depthWrite: false,
  });
  const staticShadowMesh = new THREE.InstancedMesh(shadowGeo, shadowMat, staticShadows.length);
  for (let i = 0; i < staticShadows.length; i++) {
    const sh = staticShadows[i];
    dummy.position.set(sh.x, 0.07, sh.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sh.s, 1, sh.s);
    dummy.updateMatrix();
    staticShadowMesh.setMatrixAt(i, dummy.matrix);
  }
  staticShadowMesh.renderOrder = 2;
  staticShadowMesh.instanceMatrix.needsUpdate = true;
  staticShadowMesh.matrixAutoUpdate = false;
  staticShadowMesh.frustumCulled = false;
  scene.add(staticShadowMesh);

  // Pre-built alternative 3D terrain geometries (swapped instantaneously per biome -> 0 extra draw calls!)
  const landmarkGeos = {
    meadow: canopyGeo,
    storm: buildStormSpireGeometry(),
    thunder: buildIceSpireGeometry(),
    magma: buildVolcanoSpireGeometry(),
    golden: buildPyramidGeometry(),
    eclipse: buildVoidCrystalGeometry(),
    legend: buildVoidCrystalGeometry(),
  };
  const obeliskGeo = buildObeliskGeometry();
  const crystalPillarGeo = buildCrystalPillarGeometry();
  const crystalTuftGeo = buildCrystalTuftGeometry();
  const shardRockGeo = new THREE.OctahedronGeometry(1.05, 0);
  const terrainTexCache: Partial<Record<TerrainTexKind, THREE.CanvasTexture>> = {};

  const getBiomeGroundTex = (id: BiomeId): THREE.CanvasTexture => {
    if (id === 'meadow') return textures.grass;
    const kind: TerrainTexKind =
      id === 'magma' ? 'magma' : id === 'thunder' ? 'ice' : id === 'golden' ? 'desert' : id === 'storm' ? 'storm' : 'void';
    if (!terrainTexCache[kind]) terrainTexCache[kind] = createTerrainTexture(kind);
    return terrainTexCache[kind]!;
  };

  // Ambient Weather & Living Nature InstancedMesh (+1 draw call total for all 7 biomes!)
  const MAX_WEATHER = 150;
  let activeWeatherCount = 105;
  const weatherGeo = new THREE.PlaneGeometry(0.32, 0.32);
  const weatherMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
  });
  const weatherMesh = new THREE.InstancedMesh(weatherGeo, weatherMat, MAX_WEATHER);
  weatherMesh.frustumCulled = false;
  weatherMesh.matrixAutoUpdate = false;
  weatherMesh.renderOrder = 3;
  const wx = new Float32Array(MAX_WEATHER);
  const wy = new Float32Array(MAX_WEATHER);
  const wz = new Float32Array(MAX_WEATHER);
  const wPhase = new Float32Array(MAX_WEATHER);
  const wSize = new Float32Array(MAX_WEATHER);
  const wType = new Uint8Array(MAX_WEATHER);
  const wCol = new THREE.Color();
  const wBox = 44;
  const wHalf = wBox * 0.5;
  for (let i = 0; i < MAX_WEATHER; i++) {
    wx[i] = (rand() - 0.5) * wBox;
    wy[i] = 0.4 + rand() * 11.5;
    wz[i] = (rand() - 0.5) * wBox;
    wPhase[i] = rand() * Math.PI * 2;
    wSize[i] = 0.65 + rand() * 0.85;
    wType[i] = i % 6;
  }
  const recolorWeather = (id: BiomeId) => {
    for (let i = 0; i < MAX_WEATHER; i++) {
      const k = wType[i];
      if (id === 'meadow') {
        wCol.setHex(k === 0 ? 0xfef08a : k === 1 ? 0x7dd3fc : k === 2 ? 0x86efac : 0xf8fafc);
      } else if (id === 'storm') {
        wCol.setHex(k % 2 === 0 ? 0xbae6fd : 0xe0f2fe);
      } else if (id === 'thunder') {
        wCol.setHex(k % 3 === 0 ? 0x7dd3fc : 0xf0f9ff);
      } else if (id === 'magma') {
        wCol.setHex(k === 0 ? 0xfef08a : k <= 2 ? 0xfb923c : 0xff5a1f);
      } else if (id === 'golden') {
        wCol.setHex(k % 2 === 0 ? 0xfde68a : 0xf59e0b);
      } else if (id === 'eclipse') {
        wCol.setHex(k % 3 === 0 ? 0xf472b6 : k % 3 === 1 ? 0xc084fc : 0xfda4af);
      } else {
        wCol.setHex(k % 2 === 0 ? 0xfde047 : 0xd8b4fe);
      }
      weatherMesh.setColorAt(i, wCol);
    }
    if (weatherMesh.instanceColor) weatherMesh.instanceColor.needsUpdate = true;
  };
  recolorWeather('meadow');
  weatherMesh.count = activeWeatherCount;
  scene.add(weatherMesh);
  let weatherClock = 0;
  let stormFlashTimer = 3.5;
  let stormFlashAlpha = 0;

  // Smooth real-time Biome & 3D Terrain Transformation controller (0 extra draw calls!)
  let currentBiomeId: BiomeId = 'meadow';
  let biomeProgress = 1;
  let terrainRise = 1;
  const targetColors = {
    sky: new THREE.Color(BIOMES.meadow.sky),
    fog: new THREE.Color(BIOMES.meadow.fog),
    hemiSky: new THREE.Color(BIOMES.meadow.hemiSky),
    hemiGround: new THREE.Color(BIOMES.meadow.hemiGround),
    sunColor: new THREE.Color(BIOMES.meadow.sunColor),
    ground: new THREE.Color(BIOMES.meadow.ground),
    groundEmissive: new THREE.Color(BIOMES.meadow.groundEmissive),
    propEmissive: new THREE.Color(0x000000),
    grass: new THREE.Color(BIOMES.meadow.grass),
    canopy: new THREE.Color(BIOMES.meadow.canopy),
    trunk: new THREE.Color(BIOMES.meadow.trunk),
    pillar: new THREE.Color(BIOMES.meadow.pillar),
    rock: new THREE.Color(BIOMES.meadow.rock),
    border: new THREE.Color(BIOMES.meadow.border),
    disc: new THREE.Color(BIOMES.meadow.disc),
  };
  let targetHemiI = BIOMES.meadow.hemiIntensity;
  let targetSunI = BIOMES.meadow.sunIntensity;

  const applyTerrainRise = (scaleY: number) => {
    canopyMesh.scale.set(1, scaleY, 1);
    canopyMesh.updateMatrix();
    pillarMesh.scale.set(1, scaleY, 1);
    pillarMesh.updateMatrix();
    rockMesh.scale.set(1, scaleY, 1);
    rockMesh.updateMatrix();
    grassMesh.scale.set(1, scaleY, 1);
    grassMesh.updateMatrix();
    trunkMesh.scale.set(1, scaleY, 1);
    trunkMesh.updateMatrix();
  };

  const setBiome = (id: BiomeId, instant = false) => {
    const b = BIOMES[id] || BIOMES.meadow;
    if (id === currentBiomeId && !instant) return;
    currentBiomeId = b.id;
    recolorWeather(b.id);

    // 1. Swap ground surface texture to true biome terrain (Grass / Shallow Water / Glacier Ice / Magma Basalt / Desert Dunes / Void Runes)
    const nextMap = getBiomeGroundTex(b.id);
    if (groundMat.map !== nextMap) {
      groundMat.map = nextMap;
      groundMat.needsUpdate = true;
    }
    if (!b.isWater && groundMat.map) {
      groundMat.map.offset.set(0, 0);
    }

    // 2. Swap 3D architecture & landmark meshes so every Boss arena transforms into a brand-new 3D world!
    const isMeadow = b.id === 'meadow';
    canopyMesh.geometry = landmarkGeos[b.id];
    trunkMesh.visible = isMeadow;
    flowerMesh.visible = isMeadow;
    pillarMesh.geometry =
      isMeadow ? pillarGeo : b.id === 'thunder' || b.id === 'eclipse' || b.id === 'legend' ? crystalPillarGeo : obeliskGeo;
    grassMesh.geometry = isMeadow || b.id === 'golden' ? grassGeo : crystalTuftGeo;
    rockMesh.geometry = isMeadow || b.id === 'golden' ? rockGeo : shardRockGeo;

    targetColors.sky.setHex(b.sky);
    targetColors.fog.setHex(b.fog);
    targetColors.hemiSky.setHex(b.hemiSky);
    targetColors.hemiGround.setHex(b.hemiGround);
    targetColors.sunColor.setHex(b.sunColor);
    targetColors.ground.setHex(b.ground);
    targetColors.groundEmissive.setHex(b.groundEmissive);
    targetColors.propEmissive.setHex(b.propEmissive || 0x000000);
    targetColors.grass.setHex(b.grass);
    targetColors.canopy.setHex(b.canopy);
    targetColors.trunk.setHex(b.trunk);
    targetColors.pillar.setHex(b.pillar);
    targetColors.rock.setHex(b.rock);
    targetColors.border.setHex(b.border);
    targetColors.disc.setHex(b.disc);
    targetHemiI = b.hemiIntensity;
    targetSunI = b.sunIntensity;

    if (instant) {
      biomeProgress = 1;
      terrainRise = 1;
      applyTerrainRise(1);
      scene.background.copy(targetColors.sky);
      scene.fog.color.copy(targetColors.fog);
      hemi.color.copy(targetColors.hemiSky);
      hemi.groundColor.copy(targetColors.hemiGround);
      hemi.intensity = targetHemiI;
      sun.color.copy(targetColors.sunColor);
      sun.intensity = targetSunI;
      groundMat.color.copy(targetColors.ground);
      groundMat.emissive.copy(targetColors.groundEmissive);
      grassMat.color.copy(targetColors.grass);
      canopyMat.color.copy(targetColors.canopy);
      canopyMat.emissive.copy(targetColors.propEmissive);
      trunkMat.color.copy(targetColors.trunk);
      pillarMat.color.copy(targetColors.pillar);
      pillarMat.emissive.copy(targetColors.propEmissive);
      rockMat.color.copy(targetColors.rock);
      rockMat.emissive.copy(targetColors.propEmissive);
      borderMat.color.copy(targetColors.border);
      discMat.color.copy(targetColors.disc);
    } else {
      biomeProgress = 0;
      terrainRise = 0;
      applyTerrainRise(0.08);
    }
  };

  const updateWeather = (dt: number, px = 0, pz = 0) => {
    weatherClock += dt;
    const id = currentBiomeId;
    const isRain = id === 'storm';
    const isSnow = id === 'thunder';
    const isMagma = id === 'magma';
    const isDesert = id === 'golden';
    const isVoid = id === 'eclipse' || id === 'legend';
    const n = activeWeatherCount;

    // Subtle distant lightning flash on Shallow Water Storm arena!
    if (isRain) {
      stormFlashTimer -= dt;
      if (stormFlashTimer <= 0) {
        stormFlashTimer = 4.5 + Math.random() * 6.5;
        stormFlashAlpha = 1.0;
      }
      if (stormFlashAlpha > 0) {
        stormFlashAlpha = Math.max(0, stormFlashAlpha - dt * 5.2);
        hemi.intensity = targetHemiI + stormFlashAlpha * 0.85;
      }
    } else if (stormFlashAlpha > 0) {
      stormFlashAlpha = 0;
    }

    for (let i = 0; i < n; i++) {
      const ph = wPhase[i] + weatherClock;
      const sz = wSize[i];
      if (isRain) {
        wx[i] -= 3.2 * dt;
        wy[i] -= 21.5 * dt;
        wz[i] += 2.0 * dt;
        if (wy[i] < 0.15) wy[i] += 12.0;
      } else if (isSnow) {
        wx[i] += (Math.sin(ph * 1.4) * 1.4 - 1.1) * dt;
        wy[i] -= (2.3 + sz * 0.8) * dt;
        wz[i] += Math.cos(ph * 1.1) * 1.0 * dt;
        if (wy[i] < 0.2) wy[i] += 11.5;
      } else if (isMagma) {
        wx[i] += Math.sin(ph * 2.1) * 1.35 * dt;
        wy[i] += (1.9 + sz * 1.3) * dt;
        wz[i] += Math.cos(ph * 1.7) * 1.1 * dt;
        if (wy[i] > 11.5) wy[i] = 0.25 + (wy[i] % 1.2);
      } else if (isDesert) {
        wx[i] += (4.8 + sz * 1.8) * dt;
        wy[i] += Math.sin(ph * 2.2) * 0.45 * dt;
        wz[i] += 1.4 * dt;
        if (wy[i] < 0.3) wy[i] = 0.3;
        if (wy[i] > 7.5) wy[i] = 1.2;
      } else if (isVoid) {
        wx[i] += Math.sin(ph * 0.9) * 0.65 * dt;
        wy[i] += (0.85 + sz * 0.45) * dt;
        wz[i] += Math.cos(ph * 0.8) * 0.65 * dt;
        if (wy[i] > 12.0) wy[i] = 0.4;
      } else {
        const isButterfly = wType[i] <= 1;
        wx[i] += (isButterfly ? Math.sin(ph * 1.9) * 2.1 : 1.05 + Math.sin(ph * 1.1) * 0.6) * dt;
        wz[i] += (isButterfly ? Math.cos(ph * 1.5) * 1.8 : 0.45 + Math.cos(ph * 0.9) * 0.5) * dt;
        if (isButterfly) {
          wy[i] = 0.95 + Math.abs(Math.sin(ph * 3.2)) * 1.65;
        } else {
          wy[i] -= 0.38 * dt;
          if (wy[i] < 0.3) wy[i] += 9.5;
        }
      }

      const dx = wx[i] - px;
      const dz = wz[i] - pz;
      if (dx > wHalf) wx[i] -= wBox;
      else if (dx < -wHalf) wx[i] += wBox;
      if (dz > wHalf) wz[i] -= wBox;
      else if (dz < -wHalf) wz[i] += wBox;

      dummy.position.set(wx[i], wy[i], wz[i]);
      if (isRain) {
        dummy.rotation.set(0.18, 0.35, -0.22);
        dummy.scale.set(0.14 * sz, 2.7 * sz, 1);
      } else if (isSnow) {
        dummy.rotation.set(ph * 1.5, ph * 1.2, 0);
        dummy.scale.set(0.55 * sz, 0.55 * sz, 1);
      } else if (isMagma) {
        const flicker = 0.65 + Math.sin(ph * 8.0) * 0.3;
        dummy.rotation.set(ph * 2.0, ph * 2.4, 0);
        dummy.scale.set(0.45 * sz * flicker, 0.65 * sz * flicker, 1);
      } else if (isDesert) {
        dummy.rotation.set(0.4, ph * 1.6, 0.3);
        dummy.scale.set(0.95 * sz, 0.28 * sz, 1);
      } else if (isVoid) {
        dummy.rotation.set(ph * 0.9, ph * 1.3, ph * 0.7);
        dummy.scale.set(0.55 * sz, 0.95 * sz, 1);
      } else {
        const isButterfly = wType[i] <= 1;
        if (isButterfly) {
          const flap = 0.3 + Math.abs(Math.sin(ph * 14.0)) * 0.85;
          dummy.rotation.set(0.35, ph * 1.1, Math.sin(ph * 2.2) * 0.25);
          dummy.scale.set(1.05 * sz * flap, 0.72 * sz, 1);
        } else {
          dummy.rotation.set(ph * 1.8, ph * 1.3, ph * 1.1);
          dummy.scale.set(0.52 * sz, 0.52 * sz, 1);
        }
      }
      dummy.updateMatrix();
      weatherMesh.setMatrixAt(i, dummy.matrix);
    }
    weatherMesh.count = n;
    weatherMesh.instanceMatrix.needsUpdate = true;
  };

  const updateBiome = (dt: number, px = 0, pz = 0) => {
    updateWeather(dt, px, pz);
    // Continuously flow sunlit water caustics when fighting on the Shallow Water arena!
    if (BIOMES[currentBiomeId]?.isWater && groundMat.map) {
      groundMat.map.offset.x = (groundMat.map.offset.x + dt * 0.14) % 1;
      groundMat.map.offset.y = (groundMat.map.offset.y + dt * 0.09) % 1;
    }
    if (terrainRise < 1) {
      terrainRise = Math.min(1, terrainRise + dt * 1.65);
      // Smooth ease-out rise so new glaciers/volcanoes/pyramids erupt dramatically from the arena floor!
      const eased = 1 - Math.pow(1 - terrainRise, 3);
      applyTerrainRise(0.08 + eased * 0.92);
    }
    if (biomeProgress >= 1) return;
    biomeProgress = Math.min(1, biomeProgress + dt * 0.65);
    const alpha = biomeProgress >= 1 ? 1 : Math.min(1, dt * 2.4);
    scene.background.lerp(targetColors.sky, alpha);
    scene.fog.color.lerp(targetColors.fog, alpha);
    hemi.color.lerp(targetColors.hemiSky, alpha);
    hemi.groundColor.lerp(targetColors.hemiGround, alpha);
    hemi.intensity += (targetHemiI - hemi.intensity) * alpha;
    sun.color.lerp(targetColors.sunColor, alpha);
    sun.intensity += (targetSunI - sun.intensity) * alpha;
    groundMat.color.lerp(targetColors.ground, alpha);
    groundMat.emissive.lerp(targetColors.groundEmissive, alpha);
    grassMat.color.lerp(targetColors.grass, alpha);
    canopyMat.color.lerp(targetColors.canopy, alpha);
    canopyMat.emissive.lerp(targetColors.propEmissive, alpha);
    trunkMat.color.lerp(targetColors.trunk, alpha);
    pillarMat.color.lerp(targetColors.pillar, alpha);
    pillarMat.emissive.lerp(targetColors.propEmissive, alpha);
    rockMat.color.lerp(targetColors.rock, alpha);
    rockMat.emissive.lerp(targetColors.propEmissive, alpha);
    borderMat.color.lerp(targetColors.border, alpha);
    discMat.color.lerp(targetColors.disc, alpha);
  };

  return {
    colliders,
    hemi,
    sun,
    get biomeId() {
      return currentBiomeId;
    },
    get isWater() {
      return Boolean(BIOMES[currentBiomeId]?.isWater);
    },
    setBiome,
    updateBiome,
    updateWeather,
    setQuality(preset) {
      scene.fog.density = preset.fogDensity;
      grassMesh.count = Math.floor(maxGrass * preset.grassRatio);
      flowerMesh.count = Math.floor(maxFlowers * preset.grassRatio);
      activeWeatherCount =
        preset.id === 'high' ? MAX_WEATHER : preset.id === 'medium' ? 105 : preset.id === 'low' ? 56 : 48;
      weatherMesh.count = activeWeatherCount;
    },
    dispose() {
      groundGeo.dispose();
      groundMat.dispose();
      discGeo.dispose();
      discMat.dispose();
      borderGeo.dispose();
      borderMat.dispose();
      pillarGeo.dispose();
      obeliskGeo.dispose();
      crystalPillarGeo.dispose();
      pillarMat.dispose();
      trunkGeo.dispose();
      trunkMat.dispose();
      canopyGeo.dispose();
      landmarkGeos.storm.dispose();
      landmarkGeos.thunder.dispose();
      landmarkGeos.magma.dispose();
      landmarkGeos.golden.dispose();
      landmarkGeos.eclipse.dispose();
      canopyMat.dispose();
      rockGeo.dispose();
      shardRockGeo.dispose();
      rockMat.dispose();
      grassGeo.dispose();
      crystalTuftGeo.dispose();
      grassMat.dispose();
      Object.values(terrainTexCache).forEach((t) => t?.dispose());
      flowerGeo.dispose();
      flowerMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      weatherGeo.dispose();
      weatherMat.dispose();
    },
  };
}
