import React, { useEffect, useRef, useState } from 'react';
import {
  Scene,
  PerspectiveCamera,
  WebGLRenderer,
  Color,
  Group,
  Mesh,
  BoxGeometry,
  CylinderGeometry,
  OctahedronGeometry,
  TorusGeometry,
  SphereGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  PointsMaterial,
  Points,
  MeshStandardMaterial,
  MeshLambertMaterial,
  AmbientLight,
  DirectionalLight,
  Raycaster,
  Vector2,
  Vector3,
  PMREMGenerator
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getMedalSpec } from './medalRegistry';

const MAX_TROPHIES = 12;
const SHELF_Y = [1.45, 0.0, -1.45];

function buildMaterial({ color, usePbr, isAccent = false, locked = false }) {
  if (locked) {
    return new MeshLambertMaterial({
      color: 0x9ca3af,
      emissive: 0x111827,
      emissiveIntensity: 0.15
    });
  }
  if (!usePbr) {
    return new MeshLambertMaterial({ color });
  }
  return new MeshStandardMaterial({
    color,
    metalness: isAccent ? 0.8 : 0.65,
    roughness: isAccent ? 0.22 : 0.3
  });
}

function createMedalMeshGroup(badge, index, usePbr) {
  const spec = getMedalSpec(badge.code, index);
  const group = new Group();
  group.userData = {
    badgeCode: badge.code,
    earned: Boolean(badge.earned)
  };

  const baseMat = buildMaterial({
    color: spec.metalColor,
    usePbr,
    locked: !badge.earned
  });
  const accentMat = buildMaterial({
    color: spec.accentColor,
    usePbr,
    isAccent: true,
    locked: !badge.earned
  });

  const radialSegments =
    spec.shape === 'pentagon' ? 5 :
    spec.shape === 'hex' ? 6 :
    spec.shape === 'octagram' ? 8 : 32;

  const discGeom = new CylinderGeometry(0.42, 0.42, 0.11, radialSegments);
  const discMesh = new Mesh(discGeom, baseMat);
  discMesh.rotation.x = Math.PI / 2;
  group.add(discMesh);

  if (spec.ringCount >= 1) {
    const ringGeom = new TorusGeometry(0.45, 0.045, 10, 32);
    const ringMesh = new Mesh(ringGeom, accentMat);
    group.add(ringMesh);
  }

  if (spec.ringCount >= 2) {
    const innerRingGeom = new TorusGeometry(0.28, 0.025, 8, 24);
    const innerRing = new Mesh(innerRingGeom, accentMat);
    innerRing.position.z = 0.06;
    group.add(innerRing);
  }

  const centerGeom = spec.emblem === 'diamond' || spec.emblem === 'star'
    ? new OctahedronGeometry(0.16, 0)
    : new SphereGeometry(0.14, 16, 12);
  const centerMesh = new Mesh(centerGeom, accentMat);
  centerMesh.position.z = 0.075;
  group.add(centerMesh);

  const shelfIdx = Math.floor(index / 4) % 3;
  const colIdx = index % 4;
  group.position.set((colIdx - 1.5) * 1.45, SHELF_Y[shelfIdx] + 0.52, 0);
  group.userData.homePos = group.position.clone();

  return group;
}

export default function TrophyStage({
  badges = [],
  tier = 'high',
  reducedMotion = false,
  selectedCode = null,
  onSelectBadge,
  newlyEarnedCodes = [],
  paused = false,
  onContextLost,
  onContextRestored,
  ariaLabel = '3D Trophy shelf'
}) {
  const mountRef = useRef(null);
  const stateRef = useRef({
    selectedCode,
    paused,
    reducedMotion,
    onSelectBadge
  });
  stateRef.current = { selectedCode, paused, reducedMotion, onSelectBadge };

  const [burstPlayed, setBurstPlayed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const displayed = badges.slice(0, MAX_TROPHIES);
    const usePbr = tier === 'high' || tier === 'medium';

    const width = Math.max(container.clientWidth || 640, 300);
    const height = Math.max(container.clientHeight || 420, 340);

    const scene = new Scene();
    scene.background = new Color(0xf3faf6);

    const camera = new PerspectiveCamera(42, width / height, 0.1, 100);
    const homeCamPos = new Vector3(0, 0.15, 6.2);
    const homeLookAt = new Vector3(0, 0.05, 0);
    camera.position.copy(homeCamPos);
    camera.lookAt(homeLookAt);

    const renderer = new WebGLRenderer({
      antialias: tier !== 'low',
      alpha: false,
      powerPreference: 'default'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute('role', 'application');
    renderer.domElement.setAttribute('aria-label', ariaLabel);

    container.appendChild(renderer.domElement);

    let envGenerator = null;
    let envRenderTarget = null;
    if (usePbr) {
      try {
        envGenerator = new PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        envRenderTarget = envGenerator.fromScene(roomEnv, 0.04);
        scene.environment = envRenderTarget.texture;
        roomEnv.dispose();
      } catch {
        // Fallback smoothly to non-PMREM lights
      }
    }

    const ambient = new AmbientLight(0xffffff, usePbr ? 0.55 : 0.78);
    scene.add(ambient);
    const keyLight = new DirectionalLight(0xffffff, usePbr ? 0.9 : 1.05);
    keyLight.position.set(3.5, 5.5, 5.0);
    scene.add(keyLight);

    // Three shelf planks
    const shelfGeom = new BoxGeometry(6.2, 0.14, 0.9);
    const shelfMat = new MeshLambertMaterial({ color: 0xc7dbd0 });
    SHELF_Y.forEach((sy) => {
      const plank = new Mesh(shelfGeom, shelfMat);
      plank.position.set(0, sy, 0);
      scene.add(plank);
    });

    const medalGroups = new Map();
    displayed.forEach((b, idx) => {
      const grp = createMedalMeshGroup(b, idx, usePbr);
      medalGroups.set(b.code, grp);
      scene.add(grp);
    });

    // Optional 60-point particle burst for newly earned badges once
    let burstPoints = null;
    let burstVelocities = null;
    let burstStart = null;
    if (newlyEarnedCodes.length > 0 && !reducedMotion && !burstPlayed) {
      const particleCount = 60;
      const positions = new Float32Array(particleCount * 3);
      burstVelocities = new Float32Array(particleCount * 3);
      const firstNew = medalGroups.get(newlyEarnedCodes[0]);
      const origin = firstNew ? firstNew.position : new Vector3(0, 0.4, 0);

      for (let i = 0; i < particleCount; i += 1) {
        positions[i * 3] = origin.x;
        positions[i * 3 + 1] = origin.y;
        positions[i * 3 + 2] = origin.z;
        const theta = (i / particleCount) * Math.PI * 2;
        const phi = ((i * 7) % 10) / 10 * Math.PI - Math.PI / 2;
        const speed = 0.75 + ((i % 5) * 0.22);
        burstVelocities[i * 3] = Math.cos(theta) * Math.cos(phi) * speed;
        burstVelocities[i * 3 + 1] = Math.sin(phi) * speed + 0.35;
        burstVelocities[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * speed;
      }

      const burstGeom = new BufferGeometry();
      burstGeom.setAttribute('position', new Float32BufferAttribute(positions, 3));
      const burstMat = new PointsMaterial({
        size: 0.08,
        color: 0xf2c14e,
        transparent: true,
        opacity: 0.95
      });
      burstPoints = new Points(burstGeom, burstMat);
      scene.add(burstPoints);
      burstStart = performance.now();
      setBurstPlayed(true);
    }

    // Camera tween state
    let camTween = null;
    let activeLookAt = homeLookAt.clone();
    let prevSelectedCode = stateRef.current.selectedCode;

    const triggerTweenForSelection = (nextCode) => {
      const durationMs = stateRef.current.reducedMotion ? 0 : 600;
      let toPos = homeCamPos.clone();
      let toLook = homeLookAt.clone();

      if (nextCode && medalGroups.has(nextCode)) {
        const g = medalGroups.get(nextCode);
        toPos = new Vector3(g.position.x, g.position.y + 0.05, 2.25);
        toLook = new Vector3(g.position.x, g.position.y, 0);
      }

      if (durationMs === 0) {
        camera.position.copy(toPos);
        activeLookAt.copy(toLook);
        camera.lookAt(activeLookAt);
        camTween = null;
      } else {
        camTween = {
          start: performance.now(),
          duration: durationMs,
          fromPos: camera.position.clone(),
          toPos,
          fromLook: activeLookAt.clone(),
          toLook
        };
      }
    };

    if (prevSelectedCode) {
      triggerTweenForSelection(prevSelectedCode);
    }

    // Pointer interaction: click selection + drag rotate
    const raycaster = new Raycaster();
    const pointerNdc = new Vector2();
    let dragging = false;
    let movedDuringDrag = false;
    let lastClientX = 0;
    let lastClientY = 0;

    const onPointerDown = (e) => {
      dragging = true;
      movedDuringDrag = false;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
    };

    const onPointerMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastClientX;
      const dy = e.clientY - lastClientY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        movedDuringDrag = true;
      }
      const sel = stateRef.current.selectedCode;
      if (sel && medalGroups.has(sel)) {
        const grp = medalGroups.get(sel);
        grp.rotation.y += dx * 0.015;
        grp.rotation.x = Math.max(-0.85, Math.min(0.85, grp.rotation.x + dy * 0.015));
      }
      lastClientX = e.clientX;
      lastClientY = e.clientY;
    };

    const onPointerUp = (e) => {
      if (dragging && !movedDuringDrag && stateRef.current.onSelectBadge) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(Array.from(medalGroups.values()), true);
        if (hits.length > 0) {
          let obj = hits[0].object;
          while (obj && !obj.userData?.badgeCode && obj.parent) {
            obj = obj.parent;
          }
          if (obj?.userData?.badgeCode) {
            stateRef.current.onSelectBadge(obj.userData.badgeCode);
          }
        }
      }
      dragging = false;
    };

    const onKeyDown = (e) => {
      const sel = stateRef.current.selectedCode;
      if (!sel || !medalGroups.has(sel)) return;
      const grp = medalGroups.get(sel);
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        grp.rotation.y -= 0.25;
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        grp.rotation.y += 0.25;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        grp.rotation.x = Math.max(-0.85, grp.rotation.x - 0.2);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        grp.rotation.x = Math.min(0.85, grp.rotation.x + 0.2);
      } else if (e.key === 'Escape' && stateRef.current.onSelectBadge) {
        stateRef.current.onSelectBadge(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('keydown', onKeyDown);

    // Resize handling
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth || 640, 280);
      const h = Math.max(container.clientHeight || 420, 340);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
    };
    window.addEventListener('resize', handleResize);

    // Visibility + off-screen pause controls
    let isTabVisible = typeof document !== 'undefined' ? !document.hidden : true;
    let isInViewport = true;
    const onVisibility = () => {
      isTabVisible = !document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibility);

    let intersectionObserver = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver((entries) => {
        if (entries[0]) {
          isInViewport = entries[0].isIntersecting;
        }
      }, { threshold: 0.05 });
      intersectionObserver.observe(container);
    }

    // WebGL context loss handling
    let contextLost = false;
    const handleContextLost = (e) => {
      e.preventDefault();
      contextLost = true;
      if (onContextLost) onContextLost();
    };
    const handleContextRestored = () => {
      contextLost = false;
      if (onContextRestored) onContextRestored();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    // Render loop
    let animFrame = 0;
    let lastTime = performance.now();

    const animate = (now) => {
      animFrame = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (prevSelectedCode !== stateRef.current.selectedCode) {
        prevSelectedCode = stateRef.current.selectedCode;
        triggerTweenForSelection(prevSelectedCode);
      }

      if (contextLost || !isTabVisible || !isInViewport) {
        return;
      }

      // Camera tween update
      if (camTween) {
        const elapsed = now - camTween.start;
        const tNorm = Math.min(1, elapsed / camTween.duration);
        const eased = 1 - Math.pow(1 - tNorm, 3);
        camera.position.lerpVectors(camTween.fromPos, camTween.toPos, eased);
        activeLookAt.lerpVectors(camTween.fromLook, camTween.toLook, eased);
        camera.lookAt(activeLookAt);
        if (tNorm >= 1) {
          camTween = null;
        }
      }

      // Subtle idle rotation for earned medals when unpaused and motion permitted
      const spinActive = !stateRef.current.paused && !stateRef.current.reducedMotion;
      if (spinActive) {
        medalGroups.forEach((grp, code) => {
          if (grp.userData.earned && code !== stateRef.current.selectedCode) {
            grp.rotation.y += dt * 0.45;
          }
        });
      }

      // Update 2-second 60-point particle burst
      if (burstPoints && burstStart !== null) {
        const elapsedMs = now - burstStart;
        if (elapsedMs >= 2000) {
          scene.remove(burstPoints);
          burstPoints.geometry.dispose();
          burstPoints.material.dispose();
          burstPoints = null;
          burstStart = null;
        } else {
          const posAttr = burstPoints.geometry.getAttribute('position');
          const arr = posAttr.array;
          for (let i = 0; i < arr.length; i += 3) {
            arr[i] += burstVelocities[i] * dt;
            arr[i + 1] += burstVelocities[i + 1] * dt;
            arr[i + 2] += burstVelocities[i + 2] * dt;
          }
          posAttr.needsUpdate = true;
          burstPoints.material.opacity = Math.max(0, 1 - elapsedMs / 2000);
        }
      }

      renderer.render(scene, camera);
    };

    animFrame = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animFrame);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      if (intersectionObserver) intersectionObserver.disconnect();

      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      if (envRenderTarget) envRenderTarget.dispose();
      if (envGenerator) envGenerator.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [badges, tier, ariaLabel, newlyEarnedCodes, burstPlayed, reducedMotion, onContextLost, onContextRestored]);

  return (
    <div
      ref={mountRef}
      className="fun-trophy-stage"
      style={{ height: '420px' }}
    />
  );
}
