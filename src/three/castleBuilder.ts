import * as THREE from 'three';
import { CHAMBERS } from '../data/questions';
import type { CastleTextureSet } from './textures';

export interface GateEntity {
  chamberIndex: number;
  z: number;
  portcullis: THREE.Group;
  pedestalPos: THREE.Vector3;
  astrolabeRing: THREE.Mesh;
  crystal: THREE.Mesh;
  crystalMat: THREE.MeshStandardMaterial;
  sealMats: THREE.MeshStandardMaterial[];
  hitProxy: THREE.Mesh;
  isOpen: boolean;
  openProgress: number;
}

export interface TorchEntity {
  flame: THREE.Mesh;
  light: THREE.PointLight | null;
  baseIntensity: number;
  phase: number;
}

export interface CastleWorld {
  gates: GateEntity[];
  torches: TorchEntity[];
  clickableProxies: THREE.Mesh[];
  victoryBeacon: THREE.Group;
  chamberLength: number;
  halfWidth: number;
  dispose: () => void;
}

export function buildCastleWorld(
  scene: THREE.Scene,
  textures: CastleTextureSet,
  isSoftwareGl: boolean
): CastleWorld {
  const chamberLength = 18;
  const halfWidth = 7;
  const wallHeight = 8.5;
  const totalCastleLength = CHAMBERS.length * chamberLength; // 90

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared PBR Materials (distinct roughness/metalness contrast)
  const stoneWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.stoneWall,
      roughness: 0.88,
      metalness: 0.05,
    })
  );

  const stoneTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4252,
      roughness: 0.72,
      metalness: 0.08,
    })
  );

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.stoneFloor,
      roughness: 0.82,
      metalness: 0.06,
    })
  );

  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.wood,
      roughness: 0.76,
      metalness: 0.04,
    })
  );

  const ironMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.darkIron,
      roughness: 0.42,
      metalness: 0.82,
    })
  );

  const brassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: textures.goldBrass,
      color: 0xf6c453,
      roughness: 0.24,
      metalness: 0.92,
      clearcoat: 0.4,
    })
  );

  const runeDialMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.runeDial,
      roughness: 0.35,
      metalness: 0.65,
      emissive: new THREE.Color(0x451a03),
      emissiveIntensity: 0.45,
    })
  );

  // Extended outside terrain beyond the castle so there is never an indoor-wall void
  const outerGroundGeo = trackGeo(new THREE.PlaneGeometry(240, 260));
  const outerGroundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111722,
      roughness: 0.95,
      metalness: 0.02,
    })
  );
  const outerGround = new THREE.Mesh(outerGroundGeo, outerGroundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.set(0, -0.05, -60);
  outerGround.receiveShadow = true;
  scene.add(outerGround);

  // Main Fortress Floor (offset >= 0.02 on Y to prevent Z-fighting)
  const floorGeo = trackGeo(new THREE.PlaneGeometry(halfWidth * 2, totalCastleLength + 46));
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -totalCastleLength / 2 - 14);
  floor.receiveShadow = true;
  scene.add(floor);

  // Carpet / Royal Stone Runner down the center
  const runnerGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.03, totalCastleLength + 24));
  const runnerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5b1d28,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const runner = new THREE.Mesh(runnerGeo, runnerMat);
  runner.position.set(0, 0.02, -totalCastleLength / 2 - 4);
  runner.receiveShadow = true;
  scene.add(runner);

  // Side Fortress Walls
  const sideWallGeo = trackGeo(new THREE.BoxGeometry(1.2, wallHeight, totalCastleLength + 10));
  const leftWall = new THREE.Mesh(sideWallGeo, stoneWallMat);
  leftWall.position.set(-halfWidth - 0.6, wallHeight / 2, -totalCastleLength / 2 + 2);
  leftWall.receiveShadow = true;
  leftWall.castShadow = true;
  scene.add(leftWall);

  const rightWall = new THREE.Mesh(sideWallGeo, stoneWallMat);
  rightWall.position.set(halfWidth + 0.6, wallHeight / 2, -totalCastleLength / 2 + 2);
  rightWall.receiveShadow = true;
  rightWall.castShadow = true;
  scene.add(rightWall);

  // Back wall behind spawn (so player doesn't walk off backwards into empty space)
  const backWallGeo = trackGeo(new THREE.BoxGeometry(halfWidth * 2 + 2.4, wallHeight, 1.4));
  const backWall = new THREE.Mesh(backWallGeo, stoneWallMat);
  backWall.position.set(0, wallHeight / 2, 3.2);
  backWall.receiveShadow = true;
  scene.add(backWall);

  // InstancedMesh for Battlements / Merlons along both fortress walls
  const merlonGeo = trackGeo(new THREE.BoxGeometry(1.3, 1.35, 1.8));
  const merlonCount = 46;
  const merlons = new THREE.InstancedMesh(merlonGeo, stoneTrimMat, merlonCount);
  const dummy = new THREE.Object3D();
  const merlonColor = new THREE.Color();
  let mIdx = 0;
  for (let i = 0; i < 23; i++) {
    const zPos = 1 - i * 4.0;
    [-halfWidth - 0.6, halfWidth + 0.6].forEach((xPos) => {
      if (mIdx < merlonCount) {
        dummy.position.set(xPos, wallHeight + 0.675, zPos);
        const s = 0.94 + Math.random() * 0.12;
        dummy.scale.set(1, s, 1);
        dummy.updateMatrix();
        merlons.setMatrixAt(mIdx, dummy.matrix);
        merlonColor.setHSL(0.61, 0.14, 0.22 + Math.random() * 0.06);
        merlons.setColorAt(mIdx, merlonColor);
        mIdx++;
      }
    });
  }
  merlons.instanceMatrix.needsUpdate = true;
  if (merlons.instanceColor) merlons.instanceColor.needsUpdate = true;
  merlons.computeBoundingSphere();
  scene.add(merlons);

  // InstancedMesh for Distant Natural Cliff / Mountain Silhouettes around outer perimeter
  const cliffGeo = trackGeo(new THREE.ConeGeometry(16, 34, 6));
  const cliffMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161d2b,
      roughness: 0.96,
      metalness: 0.02,
      flatShading: true,
    })
  );
  const cliffCount = 24;
  const cliffs = new THREE.InstancedMesh(cliffGeo, cliffMat, cliffCount);
  for (let i = 0; i < cliffCount; i++) {
    const angle = (i / cliffCount) * Math.PI * 2;
    const radius = 62 + (i % 3) * 18;
    dummy.position.set(Math.cos(angle) * radius, 14, -55 + Math.sin(angle) * radius * 1.15);
    const scaleY = 0.85 + (i % 4) * 0.3;
    const scaleXZ = 0.8 + (i % 3) * 0.25;
    dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    dummy.rotation.y = i * 0.7;
    dummy.updateMatrix();
    cliffs.setMatrixAt(i, dummy.matrix);
  }
  cliffs.instanceMatrix.needsUpdate = true;
  cliffs.computeBoundingSphere();
  scene.add(cliffs);

  // Helper to create composite Wall Torch (4 parts + optional PointLight)
  const torches: TorchEntity[] = [];
  const bracketGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.28, 0.45));
  const shaftGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.04, 0.65, 8));
  const bowlGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.08, 0.14, 8));
  const flameGeo = trackGeo(new THREE.ConeGeometry(0.11, 0.34, 8));
  const flameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffa733,
    })
  );

  function addTorch(x: number, y: number, z: number, facingX: number, withLight: boolean) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const bracket = new THREE.Mesh(bracketGeo, ironMat);
    bracket.position.set(facingX * 0.2, 0, 0);
    group.add(bracket);

    const shaft = new THREE.Mesh(shaftGeo, woodMat);
    shaft.position.set(facingX * 0.38, 0.18, 0);
    shaft.rotation.z = -facingX * 0.28;
    group.add(shaft);

    const bowl = new THREE.Mesh(bowlGeo, ironMat);
    bowl.position.set(facingX * 0.46, 0.46, 0);
    group.add(bowl);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(facingX * 0.46, 0.68, 0);
    group.add(flame);

    let light: THREE.PointLight | null = null;
    if (withLight) {
      light = new THREE.PointLight(0xff9234, 4.5, 16, 1.8);
      light.position.set(facingX * 0.6, 0.75, 0);
      group.add(light);
    }

    scene.add(group);
    torches.push({
      flame,
      light,
      baseIntensity: 4.5,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // Timber Ceiling Beams across middle chambers (Chambers 1, 2, 3) for architectural rhythm
  const beamGeo = trackGeo(new THREE.BoxGeometry(halfWidth * 2, 0.45, 0.55));
  for (let c = 1; c <= 3; c++) {
    const zStart = -c * chamberLength;
    for (let b = 0; b < 3; b++) {
      const beam = new THREE.Mesh(beamGeo, woodMat);
      beam.position.set(0, wallHeight - 0.5, zStart - 4 - b * 5);
      scene.add(beam);
    }
  }

  // Build 5 Castle Gates + Runic Lock Pedestals + Chamber Props
  const gates: GateEntity[] = [];
  const clickableProxies: THREE.Mesh[] = [];

  const archSideGeo = trackGeo(new THREE.BoxGeometry(4.2, wallHeight, 1.3));
  const archTopGeo = trackGeo(new THREE.BoxGeometry(6.2, 3.6, 1.35));
  const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.48, 5.4, 12));
  const plinthBaseGeo = trackGeo(new THREE.CylinderGeometry(0.68, 0.82, 0.35, 8));
  const plinthShaftGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.55, 1.05, 8));
  const dialPlateGeo = trackGeo(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 24));
  const astrolabeGeo = trackGeo(new THREE.TorusGeometry(0.42, 0.04, 10, 32));
  const crystalGeo = trackGeo(new THREE.OctahedronGeometry(0.24, 0));
  const sealOrbGeo = trackGeo(new THREE.SphereGeometry(0.24, 16, 16));
  const sealBezelGeo = trackGeo(new THREE.TorusGeometry(0.28, 0.045, 10, 24));
  const hitProxyGeo = trackGeo(new THREE.BoxGeometry(2.4, 2.8, 2.2));
  const hitProxyMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

  CHAMBERS.forEach((chamber, idx) => {
    const zChamberStart = -idx * chamberLength;
    const zGate = -(idx + 1) * chamberLength;
    const accentHex = new THREE.Color(chamber.accentColor);

    // Wall Torches inside each chamber (keep active PointLights balanced for perf)
    addTorch(-halfWidth, 3.3, zChamberStart - 6, 1, !isSoftwareGl || idx % 2 === 0);
    addTorch(halfWidth, 3.3, zChamberStart - 6, -1, false);
    addTorch(-halfWidth, 3.3, zChamberStart - 13.5, 1, false);
    addTorch(halfWidth, 3.3, zChamberStart - 13.5, -1, !isSoftwareGl || idx % 2 === 1);

    // Decorative Stone Pillars along walls
    [-halfWidth + 0.7, halfWidth - 0.7].forEach((px) => {
      const p = new THREE.Mesh(pillarGeo, stoneTrimMat);
      p.position.set(px, 2.7, zChamberStart - 9);
      p.castShadow = !isSoftwareGl;
      p.receiveShadow = true;
      scene.add(p);
    });

    // Thematic 3D Geometry Sculpture on side alcove (Cylinder / Wheel / Sector Arch)
    const sculptureBase = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.4, 0.8, 1.4)),
      stoneTrimMat
    );
    sculptureBase.position.set(-halfWidth + 1.5, 0.4, zChamberStart - 9);
    scene.add(sculptureBase);

    if (idx === 0) {
      // Brass & Stone Wheel Exhibit
      const wheel = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.55, 0.1, 12, 28)), brassMat);
      wheel.position.set(-halfWidth + 1.5, 1.45, zChamberStart - 9);
      scene.add(wheel);
    } else if (idx === 1 || idx === 2) {
      // Glowing Sector Exhibit
      const sectorShape = new THREE.Shape();
      sectorShape.moveTo(0, 0);
      sectorShape.absarc(0, 0, 0.75, 0, (Math.PI * 2) / 3, false);
      sectorShape.lineTo(0, 0);
      const secGeo = trackGeo(new THREE.ExtrudeGeometry(sectorShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03 }));
      const secMesh = new THREE.Mesh(secGeo, brassMat);
      secMesh.position.set(-halfWidth + 1.2, 1.05, zChamberStart - 9);
      scene.add(secMesh);
    } else {
      // Composite Arch Sculpture
      const compMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 0.9, 20)), brassMat);
      compMesh.position.set(-halfWidth + 1.5, 1.25, zChamberStart - 9);
      scene.add(compMesh);
    }

    // Gate Wall Frame (left pier, right pier, top lintel leaving a 5.6 wide × 4.9 tall archway)
    const gateFrame = new THREE.Group();
    gateFrame.position.set(0, 0, zGate);

    const leftPier = new THREE.Mesh(archSideGeo, stoneWallMat);
    leftPier.position.set(-4.9, wallHeight / 2, 0);
    leftPier.receiveShadow = true;
    leftPier.castShadow = !isSoftwareGl;
    gateFrame.add(leftPier);

    const rightPier = new THREE.Mesh(archSideGeo, stoneWallMat);
    rightPier.position.set(4.9, wallHeight / 2, 0);
    rightPier.receiveShadow = true;
    rightPier.castShadow = !isSoftwareGl;
    gateFrame.add(rightPier);

    const lintel = new THREE.Mesh(archTopGeo, stoneTrimMat);
    lintel.position.set(0, 6.7, 0);
    lintel.receiveShadow = true;
    gateFrame.add(lintel);

    // 3 Seal Orbs across the Gate Lintel
    const sealMats: THREE.MeshStandardMaterial[] = [];
    for (let s = 0; s < 3; s++) {
      const sx = (s - 1) * 1.1;
      const bezel = new THREE.Mesh(sealBezelGeo, brassMat);
      bezel.position.set(sx, 5.55, 0.7);
      gateFrame.add(bezel);

      const orbMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          emissive: accentHex.clone().multiplyScalar(0.2),
          emissiveIntensity: 0.5,
          roughness: 0.25,
          metalness: 0.5,
        })
      );
      sealMats.push(orbMat);

      const orb = new THREE.Mesh(sealOrbGeo, orbMat);
      orb.position.set(sx, 5.55, 0.72);
      gateFrame.add(orb);
    }

    // Sliding Portcullis Gate (Multi-part forged iron grate)
    const portcullis = new THREE.Group();
    const vBarGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 4.9, 8));
    for (let bx = -2.4; bx <= 2.45; bx += 0.6) {
      const vBar = new THREE.Mesh(vBarGeo, ironMat);
      vBar.position.set(bx, 2.45, 0);
      vBar.castShadow = !isSoftwareGl;
      portcullis.add(vBar);
    }
    const hBarGeo = trackGeo(new THREE.BoxGeometry(5.6, 0.16, 0.18));
    [0.5, 1.8, 3.1, 4.4].forEach((by) => {
      const hBar = new THREE.Mesh(hBarGeo, ironMat);
      hBar.position.set(0, by, 0);
      portcullis.add(hBar);
    });
    // Brass Lock Emblem Centerpiece on Portcullis
    const gateLockPlate = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.58, 0.58, 0.22, 16)),
      brassMat
    );
    gateLockPlate.rotation.x = Math.PI / 2;
    gateLockPlate.position.set(0, 2.45, 0.04);
    portcullis.add(gateLockPlate);

    gateFrame.add(portcullis);
    scene.add(gateFrame);

    // Interactive Runic Lock Pedestal right in front of the Gate (bottom-center grounded at y=0)
    const pedestalPos = new THREE.Vector3(1.85, 0, zGate + 2.8);
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.copy(pedestalPos);

    const base = new THREE.Mesh(plinthBaseGeo, stoneTrimMat);
    base.position.y = 0.175;
    base.receiveShadow = true;
    pedestalGroup.add(base);

    const shaft = new THREE.Mesh(plinthShaftGeo, stoneWallMat);
    shaft.position.y = 0.875;
    shaft.castShadow = !isSoftwareGl;
    pedestalGroup.add(shaft);

    const dial = new THREE.Mesh(dialPlateGeo, runeDialMat);
    dial.position.y = 1.44;
    pedestalGroup.add(dial);

    const astrolabeRing = new THREE.Mesh(astrolabeGeo, brassMat);
    astrolabeRing.position.y = 2.02;
    pedestalGroup.add(astrolabeRing);

    const crystalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 1.1,
        roughness: 0.15,
        metalness: 0.3,
      })
    );
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    crystal.position.y = 2.02;
    pedestalGroup.add(crystal);

    // Simplified invisible hit proxy on layer 1 for crisp raycasting
    const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
    hitProxy.position.y = 1.4;
    hitProxy.layers.set(1);
    hitProxy.userData.chamberIndex = idx;
    pedestalGroup.add(hitProxy);
    clickableProxies.push(hitProxy);

    scene.add(pedestalGroup);

    gates.push({
      chamberIndex: idx,
      z: zGate,
      portcullis,
      pedestalPos,
      astrolabeRing,
      crystal,
      crystalMat,
      sealMats,
      hitProxy,
      isOpen: false,
      openProgress: 0,
    });
  });

  // Victory Freedom Beacon outside Gate 5 (z = -104)
  const victoryBeacon = new THREE.Group();
  victoryBeacon.position.set(0, 0, -104);

  const dais = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(3.2, 3.8, 0.4, 24)),
    stoneTrimMat
  );
  dais.position.y = 0.2;
  victoryBeacon.add(dais);

  const trophyRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.3, 0.1, 14, 36)),
    brassMat
  );
  trophyRing.position.y = 2.2;
  victoryBeacon.add(trophyRing);

  const trophyCore = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.65, 0)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.2,
        roughness: 0.1,
        metalness: 0.5,
      })
    )
  );
  trophyCore.position.y = 2.2;
  victoryBeacon.add(trophyCore);

  const beaconLight = new THREE.PointLight(0xfbbf24, 8, 28, 1.5);
  beaconLight.position.y = 3.2;
  victoryBeacon.add(beaconLight);

  scene.add(victoryBeacon);

  return {
    gates,
    torches,
    clickableProxies,
    victoryBeacon,
    chamberLength,
    halfWidth,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
