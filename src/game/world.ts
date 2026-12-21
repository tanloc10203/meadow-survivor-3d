import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ARENA_RADIUS, PALETTE } from './config';
import { BIOMES, type BiomeId } from './biomes';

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

function buildPineCanopyGeometry() {
  const bottom = new THREE.ConeGeometry(1.75, 2.5, 6);
  bottom.translate(0, 1.25, 0);
  const top = new THREE.ConeGeometry(1.22, 2.1, 6);
  top.translate(0, 2.75, 0);
  const merged = mergeGeometries([bottom.toNonIndexed(), top.toNonIndexed()], false);
  bottom.dispose();
  top.dispose();
  merged.computeVertexNormals();
  return merged;
}

function buildPillarGeometry() {
  const shaft = new THREE.CylinderGeometry(0.62, 0.74, 4.2, 7);
  shaft.translate(0, 2.1, 0);
  const base = new THREE.CylinderGeometry(0.92, 1.0, 0.5, 7);
  base.translate(0, 0.25, 0);
  const merged = mergeGeometries([shaft.toNonIndexed(), base.toNonIndexed()], false);
  shaft.dispose();
  base.dispose();
  merged.computeVertexNormals();
  return merged;
}

function buildGrassTuftGeometry() {
  const parts = [];
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.ConeGeometry(0.11, 0.55 + (i % 2) * 0.14, 3);
    const angle = (i * Math.PI * 2) / 3;
    blade.rotateZ(0.24);
    blade.rotateY(angle);
    blade.translate(Math.cos(angle) * 0.1, 0.24, Math.sin(angle) * 0.1);
    parts.push(blade.toNonIndexed());
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  merged.computeVertexNormals();
  return merged;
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

  // Smooth real-time Biome controller (lerps all world colors & lights with 0 extra draw calls!)
  let currentBiomeId: BiomeId = 'meadow';
  let biomeProgress = 1;
  const targetColors = {
    sky: new THREE.Color(BIOMES.meadow.sky),
    fog: new THREE.Color(BIOMES.meadow.fog),
    hemiSky: new THREE.Color(BIOMES.meadow.hemiSky),
    hemiGround: new THREE.Color(BIOMES.meadow.hemiGround),
    sunColor: new THREE.Color(BIOMES.meadow.sunColor),
    ground: new THREE.Color(BIOMES.meadow.ground),
    groundEmissive: new THREE.Color(BIOMES.meadow.groundEmissive),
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

  const setBiome = (id: BiomeId, instant = false) => {
    const b = BIOMES[id] || BIOMES.meadow;
    if (id === currentBiomeId && !instant) return;
    currentBiomeId = b.id;
    // Use exact classic green grass texture in Meadow, neutral tintable texture in Boss biomes!
    const nextMap = b.id === 'meadow' ? textures.grass : textures.biomeGround || textures.grass;
    if (groundMat.map !== nextMap) {
      groundMat.map = nextMap;
      groundMat.needsUpdate = true;
    }
    targetColors.sky.setHex(b.sky);
    targetColors.fog.setHex(b.fog);
    targetColors.hemiSky.setHex(b.hemiSky);
    targetColors.hemiGround.setHex(b.hemiGround);
    targetColors.sunColor.setHex(b.sunColor);
    targetColors.ground.setHex(b.ground);
    targetColors.groundEmissive.setHex(b.groundEmissive);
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
      trunkMat.color.copy(targetColors.trunk);
      pillarMat.color.copy(targetColors.pillar);
      rockMat.color.copy(targetColors.rock);
      borderMat.color.copy(targetColors.border);
      discMat.color.copy(targetColors.disc);
    } else {
      biomeProgress = 0;
    }
  };

  const updateBiome = (dt: number) => {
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
    trunkMat.color.lerp(targetColors.trunk, alpha);
    pillarMat.color.lerp(targetColors.pillar, alpha);
    rockMat.color.lerp(targetColors.rock, alpha);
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
    setBiome,
    updateBiome,
    setQuality(preset) {
      scene.fog.density = preset.fogDensity;
      grassMesh.count = Math.floor(maxGrass * preset.grassRatio);
      flowerMesh.count = Math.floor(maxFlowers * preset.grassRatio);
    },
    dispose() {
      groundGeo.dispose();
      groundMat.dispose();
      discGeo.dispose();
      discMat.dispose();
      borderGeo.dispose();
      borderMat.dispose();
      pillarGeo.dispose();
      pillarMat.dispose();
      trunkGeo.dispose();
      trunkMat.dispose();
      canopyGeo.dispose();
      canopyMat.dispose();
      rockGeo.dispose();
      rockMat.dispose();
      grassGeo.dispose();
      grassMat.dispose();
      flowerGeo.dispose();
      flowerMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
    },
  };
}
