import * as THREE from 'three';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGrassTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(42);

  // Classic sunlit emerald meadow texture (exact original green look!)
  ctx.fillStyle = '#79c455';
  ctx.fillRect(0, 0, size, size);

  const patchColors = ['rgba(146, 214, 96, 0.28)', 'rgba(92, 166, 63, 0.24)', 'rgba(116, 194, 78, 0.22)'];
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 32;
    ctx.fillStyle = patchColors[i % patchColors.length];
    for (let ox = -size; ox <= size; ox += size) {
      for (let oy = -size; oy <= size; oy += size) {
        if (x + ox + r < 0 || x + ox - r > size || y + oy + r < 0 || y + oy - r > size) continue;
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  for (let i = 0; i < 520; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 4 + rand() * 6;
    ctx.fillStyle = rand() > 0.48 ? 'rgba(164, 226, 112, 0.45)' : 'rgba(67, 138, 49, 0.35)';
    ctx.fillRect(x, y, 2, h);
    if (rand() > 0.72) {
      ctx.fillRect(x + 2, y + 1, 2, h - 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

export type TerrainTexKind = 'storm' | 'ice' | 'magma' | 'desert' | 'void';

/**
 * Generates distinct seamless procedural terrain textures for each Boss Biome
 * (cracked slate, glacial ice, glowing lava basalt, desert dunes, and void runes).
 * Zero external images, cached lazily on first biome visit.
 */
export function createTerrainTexture(kind: TerrainTexKind): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(kind === 'magma' ? 91 : kind === 'ice' ? 73 : kind === 'desert' ? 55 : kind === 'void' ? 119 : 31);

  const wrapStroke = (x1: number, y1: number, x2: number, y2: number) => {
    for (let ox = -size; ox <= size; ox += size) {
      for (let oy = -size; oy <= size; oy += size) {
        ctx.beginPath();
        ctx.moveTo(x1 + ox, y1 + oy);
        ctx.lineTo(x2 + ox, y2 + oy);
        ctx.stroke();
      }
    }
  };

  if (kind === 'magma') {
    // Dark volcanic basalt stone with glowing orange-gold lava fissures!
    ctx.fillStyle = '#2d1614';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(68, 30, 24, 0.55)' : 'rgba(24, 10, 10, 0.5)';
      const x = rand() * size;
      const y = rand() * size;
      const w = 18 + rand() * 34;
      const h = 16 + rand() * 28;
      ctx.fillRect(x, y, w, h);
    }
    // Glowing lava cracks (outer ember glow + bright molten core)
    const cracks: [number, number, number, number][] = [];
    for (let i = 0; i < 16; i++) {
      let cx = rand() * size;
      let cy = rand() * size;
      for (let s = 0; s < 3; s++) {
        const nx = cx + (rand() - 0.5) * 68;
        const ny = cy + (rand() - 0.5) * 68;
        cracks.push([cx, cy, nx, ny]);
        cx = nx;
        cy = ny;
      }
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(234, 88, 12, 0.55)';
    ctx.lineWidth = 5.5;
    for (const [x1, y1, x2, y2] of cracks) wrapStroke(x1, y1, x2, y2);
    ctx.strokeStyle = '#ff6b00';
    ctx.lineWidth = 2.6;
    for (const [x1, y1, x2, y2] of cracks) wrapStroke(x1, y1, x2, y2);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.0;
    for (const [x1, y1, x2, y2] of cracks) wrapStroke(x1, y1, x2, y2);
  } else if (kind === 'ice') {
    // Frozen tundra & fractured glacier sheet with sparkling frost highlights
    ctx.fillStyle = '#7ec4e6';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(219, 244, 255, 0.36)' : 'rgba(46, 118, 168, 0.25)';
      ctx.beginPath();
      const x = rand() * size;
      const y = rand() * size;
      const r = 16 + rand() * 34;
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r * 0.9, y);
      ctx.lineTo(x, y + r * 0.8);
      ctx.lineTo(x - r * 0.85, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(235, 250, 255, 0.72)';
    ctx.lineWidth = 2.0;
    for (let i = 0; i < 20; i++) {
      const x1 = rand() * size;
      const y1 = rand() * size;
      const ang = rand() * Math.PI * 2;
      const len = 28 + rand() * 54;
      wrapStroke(x1, y1, x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
    }
  } else if (kind === 'desert') {
    // Sun-baked golden sand dunes + weathered sandstone temple tiles
    ctx.fillStyle = '#d9a955';
    ctx.fillRect(0, 0, size, size);
    // Flowing wind-carved sand ripples
    ctx.strokeStyle = 'rgba(255, 232, 168, 0.36)';
    ctx.lineWidth = 6;
    for (let y = 12; y < size; y += 28) {
      ctx.beginPath();
      for (let x = 0; x <= size; x += 16) {
        const wy = y + Math.sin((x / size) * Math.PI * 2) * 5;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    // Subtle sandstone brick grid accents
    ctx.strokeStyle = 'rgba(138, 86, 24, 0.22)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < size; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
      const off = (y / 64) % 2 === 0 ? 0 : 32;
      for (let x = off; x < size; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 64);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 243, 196, 0.4)' : 'rgba(161, 98, 7, 0.25)';
      ctx.fillRect(rand() * size, rand() * size, 3, 2);
    }
  } else if (kind === 'void') {
    // Ancient astral rune stone tiles for Eclipse & Legend arenas
    ctx.fillStyle = '#331438';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(216, 180, 254, 0.24)';
    ctx.lineWidth = 2;
    const step = 64;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        ctx.strokeRect(x + 3, y + 3, step - 6, step - 6);
        ctx.fillStyle = ((x + y) / step) % 2 === 0 ? 'rgba(88, 28, 135, 0.28)' : 'rgba(225, 29, 72, 0.14)';
        ctx.fillRect(x + 6, y + 6, step - 12, step - 12);
      }
    }
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.24)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 8; i++) {
      const cx = (i % 4) * 64 + 32;
      const cy = Math.floor(i / 4) * 128 + 64;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 16);
      ctx.lineTo(cx + 16, cy);
      ctx.lineTo(cx, cy + 16);
      ctx.lineTo(cx - 16, cy);
      ctx.closePath();
      ctx.stroke();
    }
  } else {
    // Shallow Lagoon Water Arena: crystal turquoise water + shimmering sunlit caustic webs + gentle ripples
    ctx.fillStyle = '#1b8fb5';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 34; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(62, 198, 224, 0.28)' : 'rgba(12, 96, 134, 0.24)';
      const x = rand() * size;
      const y = rand() * size;
      const r = 18 + rand() * 34;
      for (let ox = -size; ox <= size; ox += size) {
        for (let oy = -size; oy <= size; oy += size) {
          if (x + ox + r < 0 || x + ox - r > size || y + oy + r < 0 || y + oy - r > size) continue;
          ctx.beginPath();
          ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // Sunlit shimmering caustic rings & wave streaks
    ctx.strokeStyle = 'rgba(204, 247, 255, 0.42)';
    ctx.lineWidth = 2.0;
    for (let i = 0; i < 24; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const rx = 12 + rand() * 20;
      const ry = 7 + rand() * 12;
      for (let ox = -size; ox <= size; ox += size) {
        for (let oy = -size; oy <= size; oy += size) {
          if (cx + ox + rx < 0 || cx + ox - rx > size || cy + oy + ry < 0 || cy + oy - ry > size) continue;
          ctx.beginPath();
          ctx.ellipse(cx + ox, cy + oy, rx, ry, 0.3, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    // Sparkling surface foam flecks
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = 'rgba(240, 253, 255, 0.55)';
      ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 1.5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(20, 20);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

export function createBiomeGroundTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(42);

  // Neutral high-luminance terrain texture used only for non-Meadow Boss Biomes (Storm/Thunder/Magma/Golden/Eclipse)
  ctx.fillStyle = '#e4e7e2';
  ctx.fillRect(0, 0, size, size);

  const patchColors = ['rgba(255, 255, 255, 0.28)', 'rgba(166, 174, 168, 0.24)', 'rgba(220, 224, 218, 0.22)'];
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 32;
    ctx.fillStyle = patchColors[i % patchColors.length];
    for (let ox = -size; ox <= size; ox += size) {
      for (let oy = -size; oy <= size; oy += size) {
        if (x + ox + r < 0 || x + ox - r > size || y + oy + r < 0 || y + oy - r > size) continue;
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  for (let i = 0; i < 520; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 4 + rand() * 6;
    ctx.fillStyle = rand() > 0.48 ? 'rgba(255, 255, 255, 0.44)' : 'rgba(130, 138, 132, 0.34)';
    ctx.fillRect(x, y, 2, h);
    if (rand() > 0.72) {
      ctx.fillRect(x + 2, y + 1, 2, h - 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  tex.needsUpdate = true;
  return tex;
}

export function createBlobShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 4, half, half, half - 1);
  grad.addColorStop(0, 'rgba(18, 46, 26, 0.52)');
  grad.addColorStop(0.55, 'rgba(18, 46, 26, 0.28)');
  grad.addColorStop(1, 'rgba(18, 46, 26, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRingTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, half * 0.45, half, half, half - 1);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(0.62, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(0.84, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.94, 'rgba(255, 255, 255, 0.45)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSanctuaryDiscTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(218, 211, 184, 0.78)';
  ctx.beginPath();
  ctx.arc(c, c, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(138, 146, 132, 0.55)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(c, c, 102, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, 64, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(138, 146, 132, 0.42)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 64, c + Math.sin(a) * 64);
    ctx.lineTo(c + Math.cos(a) * 116, c + Math.sin(a) * 116);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(121, 186, 98, 0.25)';
  ctx.beginPath();
  ctx.arc(c, c, 28, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
