import * as THREE from 'three';

export interface CastleTextureSet {
  stoneWall: THREE.CanvasTexture;
  stoneFloor: THREE.CanvasTexture;
  darkIron: THREE.CanvasTexture;
  goldBrass: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  runeDial: THREE.CanvasTexture;
  dispose: () => void;
}

function makeStoneWallTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#242934';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = 512 / cols;
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const y = r * rowH;
      const shade = 36 + Math.floor(Math.random() * 18);
      ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 12})`;
      ctx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);

      // Subtle stone grain speckles
      for (let s = 0; s < 32; s++) {
        const sx = x + 6 + Math.random() * (colW - 12);
        const sy = y + 6 + Math.random() * (rowH - 12);
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
        ctx.fillRect(sx, sy, 3, 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = anisotropy;
  return tex;
}

function makeFloorTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#191d26';
  ctx.fillRect(0, 0, 512, 512);

  const grid = 6;
  const step = 512 / grid;
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const base = 26 + ((x + y) % 2) * 5 + Math.floor(Math.random() * 8);
      ctx.fillStyle = `rgb(${base}, ${base + 3}, ${base + 9})`;
      ctx.fillRect(x * step + 3, y * step + 3, step - 6, step - 6);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 36);
  tex.anisotropy = anisotropy;
  return tex;
}

function makeWoodTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4a3020';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(28,16,8,0.28)' : 'rgba(110,72,46,0.16)';
    ctx.fillRect(0, Math.random() * 256, 256, 2 + Math.random() * 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

function makeMetalTexture(baseHex: string, streakHex: string, anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = streakHex;
    ctx.fillRect(0, Math.random() * 256, 256, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

function makeRuneDialTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const cx = 256;
  const cy = 256;

  ctx.fillStyle = '#181c28';
  ctx.fillRect(0, 0, 512, 512);

  // Outer brass rings
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 224, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 180, 0, Math.PI * 2);
  ctx.stroke();

  // Geometric degree ticks (every 15 degrees, highlighting 45/90/180)
  for (let deg = 0; deg < 360; deg += 15) {
    const rad = (deg * Math.PI) / 180;
    const major = deg % 45 === 0;
    const r0 = major ? 185 : 202;
    const r1 = 220;
    ctx.strokeStyle = major ? '#fbbf24' : '#94a3b8';
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * r0, cy + Math.sin(rad) * r0);
    ctx.lineTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
    ctx.stroke();
  }

  // Inner circle sector lines & pi symbol
  ctx.strokeStyle = 'rgba(245,158,11,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 110, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 92px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('π', cx, cy + 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createCastleTextures(maxAnisotropy: number): CastleTextureSet {
  const stoneWall = makeStoneWallTexture(maxAnisotropy);
  const stoneFloor = makeFloorTexture(maxAnisotropy);
  const darkIron = makeMetalTexture('#282d38', 'rgba(255,255,255,0.04)', maxAnisotropy);
  const goldBrass = makeMetalTexture('#b47b26', 'rgba(255,240,180,0.08)', maxAnisotropy);
  const wood = makeWoodTexture(maxAnisotropy);
  const runeDial = makeRuneDialTexture(maxAnisotropy);

  return {
    stoneWall,
    stoneFloor,
    darkIron,
    goldBrass,
    wood,
    runeDial,
    dispose: () => {
      stoneWall.dispose();
      stoneFloor.dispose();
      darkIron.dispose();
      goldBrass.dispose();
      wood.dispose();
      runeDial.dispose();
    },
  };
}
