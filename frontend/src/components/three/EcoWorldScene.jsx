import React, { useEffect, useRef, useState } from 'react';
import {
  Scene,
  PerspectiveCamera,
  WebGLRenderer,
  Color,
  FogExp2,
  Group,
  Mesh,
  CylinderGeometry,
  ConeGeometry,
  SphereGeometry,
  BoxGeometry,
  MeshStandardMaterial,
  AmbientLight,
  DirectionalLight,
  Raycaster,
  Vector2
} from 'three';

function pseudoRandom(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function createTreeGroup(seed, scale = 1) {
  const tree = new Group();
  const trunkMat = new MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.85 });
  const leafPalette = [0x15803d, 0x16a34a, 0x22c55e, 0x0f766e];
  const leafColor = leafPalette[seed % leafPalette.length];
  const leafMat = new MeshStandardMaterial({ color: leafColor, roughness: 0.7 });

  const trunk = new Mesh(new CylinderGeometry(0.08 * scale, 0.12 * scale, 0.55 * scale, 8), trunkMat);
  trunk.position.y = 0.27 * scale;
  tree.add(trunk);

  const lowerCone = new Mesh(new ConeGeometry(0.38 * scale, 0.72 * scale, 8), leafMat);
  lowerCone.position.y = 0.75 * scale;
  tree.add(lowerCone);

  const upperCone = new Mesh(new ConeGeometry(0.27 * scale, 0.56 * scale, 8), leafMat);
  upperCone.position.y = 1.12 * scale;
  tree.add(upperCone);

  return tree;
}

function createWindTurbineGroup() {
  const turbine = new Group();
  const towerMat = new MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.25, roughness: 0.35 });
  const hubMat = new MeshStandardMaterial({ color: 0x14532d, metalness: 0.3, roughness: 0.3 });

  const tower = new Mesh(new CylinderGeometry(0.05, 0.09, 1.55, 10), towerMat);
  tower.position.y = 0.78;
  turbine.add(tower);

  const nacelle = new Mesh(new BoxGeometry(0.14, 0.12, 0.22), towerMat);
  nacelle.position.set(0, 1.55, 0.04);
  turbine.add(nacelle);

  const rotor = new Group();
  rotor.position.set(0, 1.55, 0.16);
  const hub = new Mesh(new SphereGeometry(0.06, 10, 10), hubMat);
  rotor.add(hub);

  for (let i = 0; i < 3; i++) {
    const bladeWrap = new Group();
    bladeWrap.rotation.z = (i * Math.PI * 2) / 3;
    const blade = new Mesh(new BoxGeometry(0.05, 0.56, 0.02), towerMat);
    blade.position.y = 0.3;
    bladeWrap.add(blade);
    rotor.add(bladeWrap);
  }

  turbine.add(rotor);
  turbine.userData.rotor = rotor;
  return turbine;
}

function createSolarArray() {
  const group = new Group();
  const frameMat = new MeshStandardMaterial({ color: 0x1e293b, metalness: 0.4, roughness: 0.5 });
  const cellMat = new MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.65, roughness: 0.2 });

  const stand = new Mesh(new CylinderGeometry(0.05, 0.07, 0.28, 8), frameMat);
  stand.position.y = 0.14;
  group.add(stand);

  const panel = new Mesh(new BoxGeometry(0.75, 0.04, 0.48), cellMat);
  panel.position.y = 0.3;
  panel.rotation.x = 0.38;
  group.add(panel);
  return group;
}

export default function EcoWorldScene({
  ecoDays = 0,
  earnedBadges = 0,
  treesPlanted = 0,
  smogClearedPct = 0,
  onSelectItem
}) {
  const containerRef = useRef(null);
  const rendererRef = useRef(null);
  const [webglError, setWebglError] = useState(false);

  const treeCount = Math.min(36, Math.max(1, Number(ecoDays || 0) + Number(treesPlanted || 0) * 2));
  const turbineCount = Math.min(10, Math.max(0, Number(earnedBadges || 0)));
  const cleanRatio = Math.min(1, Math.max(0, Number(smogClearedPct || 0) / 100));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    } catch {
      setWebglError(true);
      return undefined;
    }

    rendererRef.current = renderer;
    const width = container.clientWidth || 720;
    const height = container.clientHeight || 460;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new Scene();
    const skyColor = new Color().lerpColors(new Color(0x94a3b8), new Color(0xdbf4ff), cleanRatio);
    scene.background = skyColor;
    const fogDensity = 0.065 - cleanRatio * 0.048;
    scene.fog = new FogExp2(skyColor.getHex(), Math.max(0.012, fogDensity));

    const camera = new PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 5.2, 9.6);
    camera.lookAt(0, 0.6, 0);

    const ambient = new AmbientLight(0xffffff, 0.85);
    scene.add(ambient);
    const sun = new DirectionalLight(0xfffbeb, 1.35);
    sun.position.set(6, 10, 5);
    scene.add(sun);

    const world = new Group();
    scene.add(world);

    // Floating island base
    const grassMat = new MeshStandardMaterial({ color: cleanRatio > 0.4 ? 0x22c55e : 0x4d7c0f, roughness: 0.85 });
    const earthMat = new MeshStandardMaterial({ color: 0x78350f, roughness: 0.92 });
    const topCap = new Mesh(new CylinderGeometry(4.4, 4.15, 0.45, 32), grassMat);
    topCap.position.y = -0.2;
    world.add(topCap);

    const islandUnder = new Mesh(new ConeGeometry(4.15, 2.2, 24), earthMat);
    islandUnder.rotation.x = Math.PI;
    islandUnder.position.y = -1.52;
    world.add(islandUnder);

    // Eco pond
    const waterMat = new MeshStandardMaterial({
      color: cleanRatio > 0.3 ? 0x0ea5e9 : 0x64748b,
      roughness: 0.15,
      metalness: 0.35
    });
    const pond = new Mesh(new CylinderGeometry(1.05, 1.05, 0.06, 24), waterMat);
    pond.position.set(-0.8, 0.04, 0.6);
    world.add(pond);

    const interactiveMeshes = [];

    // Trees from eco-friendly days + planted milestones
    for (let i = 0; i < treeCount; i++) {
      const angle = pseudoRandom(i + 1) * Math.PI * 2;
      const radius = 1.25 + pseudoRandom(i + 101) * 2.55;
      const tx = Math.cos(angle) * radius;
      const tz = Math.sin(angle) * radius;
      if (Math.hypot(tx + 0.8, tz - 0.6) < 1.2) continue;

      const scale = 0.72 + pseudoRandom(i + 211) * 0.55;
      const tree = createTreeGroup(i, scale);
      tree.position.set(tx, 0.02, tz);
      tree.userData = {
        kind: 'tree',
        label: `Eco Tree #${i + 1}`,
        detail: i < ecoDays ? 'Grown from an active eco-logging day' : 'Grown from a verified tree-planting milestone'
      };
      world.add(tree);
      interactiveMeshes.push(tree);
    }

    // Wind turbines from earned badges
    const rotors = [];
    for (let j = 0; j < turbineCount; j++) {
      const angle = (j / Math.max(1, turbineCount)) * Math.PI * 2 + 0.4;
      const radius = 2.85 + (j % 2) * 0.65;
      const turbine = createWindTurbineGroup();
      turbine.position.set(Math.cos(angle) * radius, 0.02, Math.sin(angle) * radius);
      turbine.lookAt(0, 0.02, 0);
      turbine.userData.kind = 'turbine';
      turbine.userData.label = `Clean Wind Turbine #${j + 1}`;
      turbine.userData.detail = 'Unlocked by earning a Vayu sustainability badge';
      world.add(turbine);
      rotors.push(turbine.userData.rotor);
      interactiveMeshes.push(turbine);
    }

    // Solar panels when smogClearedPct >= 25
    if (smogClearedPct >= 25) {
      const solar = createSolarArray();
      solar.position.set(1.4, 0.03, -0.9);
      solar.userData = {
        kind: 'solar',
        label: 'Community Solar Array',
        detail: 'Unlocked by clearing 25%+ island haze'
      };
      world.add(solar);
      interactiveMeshes.push(solar);
    }

    // Smog puffs if smogClearedPct < 80
    const smogGroup = new Group();
    const smogCount = Math.max(0, Math.round((1 - cleanRatio) * 8));
    const smogMat = new MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.42, roughness: 1 });
    for (let s = 0; s < smogCount; s++) {
      const puff = new Mesh(new SphereGeometry(0.55 + pseudoRandom(s + 50) * 0.35, 10, 10), smogMat);
      const a = (s / Math.max(1, smogCount)) * Math.PI * 2;
      puff.position.set(Math.cos(a) * 2.6, 2.3 + pseudoRandom(s + 80) * 0.8, Math.sin(a) * 2.6);
      smogGroup.add(puff);
    }
    world.add(smogGroup);

    let isDragging = false;
    let prevX = 0;
    let targetRotY = 0.35;
    let dragDistance = 0;

    const raycaster = new Raycaster();
    const pointer = new Vector2();

    function onPointerDown(e) {
      isDragging = true;
      prevX = e.clientX;
      dragDistance = 0;
    }

    function onPointerMove(e) {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      prevX = e.clientX;
      dragDistance += Math.abs(dx);
      targetRotY += dx * 0.008;
    }

    function onPointerUp(e) {
      if (!isDragging) return;
      isDragging = false;
      if (dragDistance < 6 && onSelectItem) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(interactiveMeshes, true);
        if (hits.length > 0) {
          let obj = hits[0].object;
          while (obj && !obj.userData?.kind && obj.parent) {
            obj = obj.parent;
          }
          if (obj?.userData?.kind) {
            onSelectItem(obj.userData);
          }
        }
      }
    }

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    function handleResize() {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener('resize', handleResize);

    let animId = 0;
    let t = 0;
    function animate() {
      animId = requestAnimationFrame(animate);
      t += 0.016;
      if (!isDragging) {
        targetRotY += 0.0018;
      }
      world.rotation.y += (targetRotY - world.rotation.y) * 0.1;
      world.position.y = Math.sin(t * 1.1) * 0.07;
      smogGroup.rotation.y -= 0.0025;
      rotors.forEach((r) => {
        r.rotation.z -= 0.055;
      });
      renderer.render(scene, camera);
    }
    animate();

    return () => {
      cancelAnimationFrame(animId);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, [treeCount, turbineCount, cleanRatio, ecoDays, smogClearedPct, onSelectItem]);

  function handleSnapshot() {
    const canvas = rendererRef.current?.domElement;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vayu-eco-world.png';
    a.click();
  }

  if (webglError) {
    return (
      <div className="studio-panel" style={{ padding: '24px', textAlign: 'center' }}>
        <p style={{ margin: 0 }}>
          3D Eco-World preview is unavailable in this browser context ({treeCount} trees, {turbineCount} wind turbines).
        </p>
      </div>
    );
  }

  return (
    <div>
      <div
        ref={containerRef}
        aria-label="Interactive 3D Personal Eco-World"
        style={{
          width: '100%',
          height: '460px',
          borderRadius: '12px',
          overflow: 'hidden',
          border: '1px solid var(--color-border)',
          cursor: 'grab'
        }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', flexWrap: 'wrap', gap: '8px' }}>
        <span style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
          Drag to orbit your 3D island. Click any tree, turbine, or solar panel to inspect its milestone.
        </span>
        <button type="button" className="btn btn-secondary btn-sm" onClick={handleSnapshot}>
          Save 3D Island Snapshot (PNG)
        </button>
      </div>
    </div>
  );
}
