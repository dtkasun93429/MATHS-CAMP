import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildCastleWorld, type CastleWorld } from '../three/castleBuilder';
import { createCastleTextures } from '../three/textures';
import { castleAudio } from '../three/audio';

export interface VirtualMoveInput {
  forward: number; // -1..1
  strafe: number;  // -1..1
  turn: number;    // -1..1
}

interface CastleViewportProps {
  activeChamber: number;
  unlockedChambers: boolean[];
  chamberSeals: number[]; // solved seals count (0..3) per chamber
  isModalOpen: boolean;
  resetTrigger: number;
  moveInputRef: React.MutableRefObject<VirtualMoveInput>;
  snapToChamberTrigger: number;
  onNearGateChange: (gateIndex: number | null) => void;
  onEnterChamber: (chamberIndex: number) => void;
  onOpenGateLock: (chamberIndex: number) => void;
  onReachFreedom: () => void;
}

// Pre-allocated math helpers outside render loop (Zero GC)
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _greenEmissive = new THREE.Color(0x10b981);
const _amberColor = new THREE.Color(0xfbbf24);

export const CastleViewport: React.FC<CastleViewportProps> = ({
  activeChamber,
  unlockedChambers,
  chamberSeals,
  isModalOpen,
  resetTrigger,
  moveInputRef,
  snapToChamberTrigger,
  onNearGateChange,
  onEnterChamber,
  onOpenGateLock,
  onReachFreedom,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Refs synced with React props so WebGL canvas never tears down
  const propsRef = useRef({
    activeChamber,
    unlockedChambers,
    chamberSeals,
    isModalOpen,
    onNearGateChange,
    onEnterChamber,
    onOpenGateLock,
    onReachFreedom,
  });

  useEffect(() => {
    propsRef.current = {
      activeChamber,
      unlockedChambers,
      chamberSeals,
      isModalOpen,
      onNearGateChange,
      onEnterChamber,
      onOpenGateLock,
      onReachFreedom,
    };
  }, [
    activeChamber,
    unlockedChambers,
    chamberSeals,
    isModalOpen,
    onNearGateChange,
    onEnterChamber,
    onOpenGateLock,
    onReachFreedom,
  ]);

  // Camera/player state stored in ref for reset & snap actions
  const playerRef = useRef({
    x: 0,
    z: -4.5,
    yaw: 0,
    pitch: -0.03,
    targetX: null as number | null,
    targetZ: null as number | null,
    stepTimer: 0,
    reachedFreedom: false,
    lastNearGate: null as number | null,
    lastChamber: 0,
  });

  // Reset player to start when resetTrigger increments
  useEffect(() => {
    if (resetTrigger > 0) {
      playerRef.current = {
        x: 0,
        z: -4.5,
        yaw: 0,
        pitch: -0.03,
        targetX: null,
        targetZ: null,
        stepTimer: 0,
        reachedFreedom: false,
        lastNearGate: null,
        lastChamber: 0,
      };
    }
  }, [resetTrigger]);

  // Smoothly glide player in front of current chamber gate when requested
  useEffect(() => {
    if (snapToChamberTrigger > 0) {
      const targetGateZ = -(propsRef.current.activeChamber + 1) * 18;
      playerRef.current.targetX = 0.6;
      playerRef.current.targetZ = targetGateZ + 4.4;
      playerRef.current.yaw = 0;
      playerRef.current.pitch = -0.04;
    }
  }, [snapToChamberTrigger]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software WebGL detection via GPU renderer string
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL is unavailable on this device.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    // 2. Scene, Fog & Camera
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0e14);
    scene.fog = new THREE.FogExp2(0x0b0e14, 0.02);

    const camera = new THREE.PerspectiveCamera(
      65,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      220
    );
    camera.rotation.order = 'YXZ';
    camera.position.set(playerRef.current.x, 1.7, playerRef.current.z);

    // 3. Studio / Castle PBR Environment Reflection
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // 4. Warm Key Light + Cool Hemisphere Fill + Rim Moonlight
    const hemiLight = new THREE.HemisphereLight(0x6488c4, 0x261a14, 0.75);
    scene.add(hemiLight);

    const moonKeyLight = new THREE.DirectionalLight(0xffe6c7, 1.35);
    moonKeyLight.position.set(14, 28, 12);
    if (!isSoftwareGl) {
      moonKeyLight.castShadow = true;
      moonKeyLight.shadow.mapSize.width = 1024;
      moonKeyLight.shadow.mapSize.height = 1024;
      moonKeyLight.shadow.camera.near = 2;
      moonKeyLight.shadow.camera.far = 140;
      moonKeyLight.shadow.camera.left = -24;
      moonKeyLight.shadow.camera.right = 24;
      moonKeyLight.shadow.camera.top = 24;
      moonKeyLight.shadow.camera.bottom = -24;
      moonKeyLight.shadow.bias = -0.0005;
      moonKeyLight.shadow.normalBias = 0.02;
    }
    scene.add(moonKeyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.5);
    rimLight.position.set(-16, 18, -110);
    scene.add(rimLight);

    // Subtle player lantern point light so walls near player always read clearly
    const lanternLight = new THREE.PointLight(0xffb86c, 2.2, 13, 1.6);
    camera.add(lanternLight);
    scene.add(camera);

    // 5. Build Procedural Textures & 3D Castle World
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createCastleTextures(maxAniso);
    const castle: CastleWorld = buildCastleWorld(scene, textures, isSoftwareGl);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 6. Input Handling (Keyboard + Drag-Look + Click Raycast)
    const keys: Record<string, boolean> = {};
    let isDragging = false;
    let dragDistance = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let lastRaycastMs = 0;

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);

    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.code] = true;
      if (e.code === 'KeyE' && !propsRef.current.isModalOpen) {
        const near = playerRef.current.lastNearGate;
        if (near !== null) {
          propsRef.current.onOpenGateLock(near);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (propsRef.current.isModalOpen) return;
      isDragging = true;
      dragDistance = 0;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (propsRef.current.isModalOpen) {
        canvas.style.cursor = 'default';
        return;
      }

      if (isDragging) {
        const dx = e.clientX - lastPointerX;
        const dy = e.clientY - lastPointerY;
        dragDistance += Math.abs(dx) + Math.abs(dy);
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        playerRef.current.yaw -= dx * 0.0045;
        playerRef.current.pitch = THREE.MathUtils.clamp(
          playerRef.current.pitch - dy * 0.0035,
          -0.65,
          0.55
        );
      } else {
        // Throttled hover raycast (20fps max)
        const now = performance.now();
        if (now - lastRaycastMs < 50) return;
        lastRaycastMs = now;
        const rect = canvas.getBoundingClientRect();
        _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(_ndc, camera);
        const hits = raycaster.intersectObjects(castle.clickableProxies, false);
        canvas.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      if (dragDistance < 8 && !propsRef.current.isModalOpen) {
        const rect = canvas.getBoundingClientRect();
        _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(_ndc, camera);
        const hits = raycaster.intersectObjects(castle.clickableProxies, false);
        if (hits.length > 0) {
          const idx = hits[0].object.userData.chamberIndex as number;
          propsRef.current.onOpenGateLock(idx);
        }
      }
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D graphics context paused. Reload to resume.');
    };

    const onContextRestored = () => {
      setWebglError(null);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    // 7. Game Animation Loop with Software-WebGL Pacing
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;

      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.elapsedTime;
      const state = propsRef.current;
      const player = playerRef.current;

      // Sync gate states & smoothly animate portcullis + seals
      for (let i = 0; i < castle.gates.length; i++) {
        const gate = castle.gates[i];
        gate.isOpen = Boolean(state.unlockedChambers[i]);
        const targetOpen = gate.isOpen ? 1 : 0;
        gate.openProgress = THREE.MathUtils.damp(gate.openProgress, targetOpen, 4.2, delta);
        gate.portcullis.position.y = gate.openProgress * 4.65;

        // Animate pedestal astrolabe & crystal
        gate.astrolabeRing.rotation.y += delta * (gate.isOpen ? 1.8 : 0.75);
        gate.astrolabeRing.rotation.x = Math.sin(elapsed * 1.4 + i) * 0.25;
        gate.crystal.rotation.y -= delta * 1.2;
        gate.crystal.position.y = 2.02 + Math.sin(elapsed * 2.4 + i) * 0.08;

        if (gate.isOpen) {
          gate.crystalMat.color.copy(_amberColor);
          gate.crystalMat.emissive.copy(_greenEmissive);
        }

        // Update 3 seal orbs
        const solvedCount = state.chamberSeals[i] || 0;
        for (let s = 0; s < 3; s++) {
          const mat = gate.sealMats[s];
          if (s < solvedCount || gate.isOpen) {
            mat.color.setHex(0x34d399);
            mat.emissive.setHex(0x10b981);
            mat.emissiveIntensity = 1.6;
          } else {
            mat.color.setHex(0x334155);
            mat.emissive.setHex(0x1e293b);
            mat.emissiveIntensity = 0.4;
          }
        }
      }

      // Animate wall torches
      for (let i = 0; i < castle.torches.length; i++) {
        const t = castle.torches[i];
        const flicker = Math.sin(elapsed * 11 + t.phase) * 0.12 + Math.cos(elapsed * 17 + t.phase) * 0.08;
        t.flame.scale.set(1 + flicker * 0.4, 1 + flicker * 0.9, 1 + flicker * 0.4);
        if (t.light) {
          t.light.intensity = t.baseIntensity + flicker * 2.1;
        }
      }

      // Animate Victory Beacon
      castle.victoryBeacon.children[1].rotation.y += delta * 0.9;
      castle.victoryBeacon.children[2].rotation.y -= delta * 1.3;

      // Player movement (only when modal is closed)
      if (!state.isModalOpen) {
        const vInput = moveInputRef.current;

        // Smooth snap-glide if requested
        if (player.targetX !== null && player.targetZ !== null) {
          player.x = THREE.MathUtils.damp(player.x, player.targetX, 6, delta);
          player.z = THREE.MathUtils.damp(player.z, player.targetZ, 6, delta);
          if (Math.hypot(player.x - player.targetX, player.z - player.targetZ) < 0.08) {
            player.targetX = null;
            player.targetZ = null;
          }
        } else {
          const moveForward =
            (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
            (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) +
            vInput.forward;
          const moveStrafe =
            (keys['KeyD'] ? 1 : 0) -
            (keys['KeyA'] ? 1 : 0) +
            vInput.strafe;
          const turnInput =
            (keys['ArrowLeft'] || keys['KeyQ'] ? 1 : 0) -
            (keys['ArrowRight'] ? 1 : 0) -
            vInput.turn;

          if (turnInput !== 0) {
            player.yaw += turnInput * 2.1 * delta;
          }

          if (moveForward !== 0 || moveStrafe !== 0) {
            const speed = 6.2 * delta;
            _forward.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
            _right.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
            _move.set(0, 0, 0);
            _move.addScaledVector(_forward, moveForward);
            _move.addScaledVector(_right, moveStrafe);
            if (_move.lengthSq() > 1) _move.normalize();

            const nextX = player.x + _move.x * speed;
            const nextZ = player.z + _move.z * speed;

            // Clamp corridor walls
            player.x = THREE.MathUtils.clamp(nextX, -castle.halfWidth + 1.1, castle.halfWidth - 1.1);

            // Clamp closed gates + castle ends
            let minAllowedZ = -102;
            for (let g = 0; g < castle.gates.length; g++) {
              if (!castle.gates[g].isOpen) {
                minAllowedZ = Math.max(minAllowedZ, castle.gates[g].z + 1.35);
                break;
              }
            }
            player.z = THREE.MathUtils.clamp(nextZ, minAllowedZ, 1.6);

            // Footstep sound & gentle head bob
            player.stepTimer += delta;
            if (player.stepTimer > 0.42) {
              player.stepTimer = 0;
              castleAudio.playFootstep();
            }
          }
        }
      }

      // Apply camera transform
      const walkSpeedBob =
        keys['KeyW'] || keys['KeyS'] || keys['ArrowUp'] || keys['ArrowDown'] || moveInputRef.current.forward !== 0
          ? Math.sin(elapsed * 9) * 0.035
          : 0;
      camera.position.set(player.x, 1.7 + walkSpeedBob, player.z);
      camera.rotation.y = player.yaw;
      camera.rotation.x = player.pitch;

      // Detect nearest active gate & current chamber
      const currentChamber = THREE.MathUtils.clamp(Math.floor(-player.z / castle.chamberLength), 0, 4);
      if (currentChamber !== player.lastChamber) {
        player.lastChamber = currentChamber;
        state.onEnterChamber(currentChamber);
      }

      let nearGate: number | null = null;
      for (let g = 0; g < castle.gates.length; g++) {
        const gate = castle.gates[g];
        if (!gate.isOpen) {
          const distToGate = Math.abs(player.z - gate.z);
          if (distToGate < 7.2) {
            nearGate = g;
          }
          break;
        }
      }
      if (nearGate !== player.lastNearGate) {
        player.lastNearGate = nearGate;
        state.onNearGateChange(nearGate);
      }

      // Check Victory Courtyard arrival (past Gate 5)
      if (!player.reachedFreedom && state.unlockedChambers[4] && player.z <= -93.5) {
        player.reachedFreedom = true;
        state.onReachFreedom();
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      castle.dispose();
      textures.dispose();
      envTex.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [moveInputRef]);

  return (
    <div className="absolute inset-0 w-full h-full bg-[#0b0e14]">
      <div ref={mountRef} className="w-full h-full" />
      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0b0e14] p-6 text-center z-20">
          <div className="max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6">
            <h2 className="font-display text-lg font-bold text-amber-400 mb-2">
              3D Viewport Notice
            </h2>
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}
    </div>
  );
};
