import React, { useEffect, useRef, useState } from 'react';
import {
  Scene,
  PerspectiveCamera,
  WebGLRenderer,
  Color,
  FogExp2,
  Group,
  Mesh,
  BoxGeometry,
  CylinderGeometry,
  ConeGeometry,
  SphereGeometry,
  MeshStandardMaterial,
  AmbientLight,
  DirectionalLight,
  Raycaster,
  Vector2
} from 'three';

function createBuilding(w, h, d, color) {
  const mesh = new Mesh(
    new BoxGeometry(w, h, d),
    new MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.1 })
  );
  mesh.position.y = h / 2;
  return mesh;
}

function createSolarPanelMesh() {
  const panel = new Mesh(
    new BoxGeometry(0.55, 0.04, 0.36),
    new MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.7, roughness: 0.2 })
  );
  panel.rotation.x = 0.25;
  return panel;
}

function createTramGroup() {
  const tram = new Group();
  const body = new Mesh(
    new BoxGeometry(0.7, 0.28, 0.28),
    new MeshStandardMaterial({ color: 0x16a34a, roughness: 0.35 })
  );
  body.position.y = 0.16;
  tram.add(body);
  const roof = new Mesh(
    new BoxGeometry(0.55, 0.05, 0.24),
    new MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  );
  roof.position.y = 0.32;
  tram.add(roof);
  return tram;
}

function createParkTree(scale = 1) {
  const tree = new Group();
  const trunk = new Mesh(
    new CylinderGeometry(0.05 * scale, 0.07 * scale, 0.28 * scale, 6),
    new MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
  );
  trunk.position.y = 0.14 * scale;
  tree.add(trunk);
  const crown = new Mesh(
    new ConeGeometry(0.22 * scale, 0.48 * scale, 7),
    new MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7 })
  );
  crown.position.y = 0.44 * scale;
  tree.add(crown);
  return tree;
}

export default function VayuCityScene({
  tramCount = 1,
  solarCount = 1,
  parkCount = 1,
  hazeLevel = 0.2,
  onSelectFeature
}) {
  const containerRef = useRef(null);
  const rendererRef = useRef(null);
  const [webglError, setWebglError] = useState(false);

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
    const height = container.clientHeight || 450;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const clampedHaze = Math.max(0, Math.min(1, Number(hazeLevel || 0)));
    const skyColor = new Color().lerpColors(new Color(0xdbeafe), new Color(0x9ca3af), clampedHaze);

    const scene = new Scene();
    scene.background = skyColor;
    scene.fog = new FogExp2(skyColor.getHex(), 0.015 + clampedHaze * 0.065);

    const camera = new PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 6.0, 10.2);
    camera.lookAt(0, 0.6, 0);

    scene.add(new AmbientLight(0xffffff, 0.85));
    const sun = new DirectionalLight(0xfffbeb, 1.3);
    sun.position.set(7, 11, 6);
    scene.add(sun);

    const city = new Group();
    scene.add(city);

    // Base ground slab
    const ground = new Mesh(
      new BoxGeometry(8.8, 0.3, 8.8),
      new MeshStandardMaterial({ color: 0x334155, roughness: 0.9 })
    );
    ground.position.y = -0.15;
    city.add(ground);

    // Green bus/tram lane ring
    const lane = new Mesh(
      new BoxGeometry(7.2, 0.02, 0.65),
      new MeshStandardMaterial({ color: tramCount > 0 ? 0x15803d : 0x475569, roughness: 0.8 })
    );
    lane.position.set(0, 0.01, 2.35);
    city.add(lane);

    const buildingPositions = [
      [-2.8, -2.5, 1.1, 2.2, 1.1, 0x64748b],
      [-1.3, -2.6, 1.0, 3.0, 1.0, 0x475569],
      [0.3, -2.5, 1.2, 1.9, 1.1, 0x94a3b8],
      [2.1, -2.4, 1.1, 2.6, 1.1, 0x64748b],
      [-2.7, -0.5, 1.1, 1.7, 1.0, 0x94a3b8],
      [2.2, -0.4, 1.2, 2.1, 1.0, 0x475569],
      [-2.6, 1.0, 1.0, 1.4, 1.0, 0x64748b],
      [2.4, 1.0, 1.0, 1.6, 1.0, 0x94a3b8]
    ];

    const interactive = [];
    const safeSolar = Math.min(buildingPositions.length, Math.max(0, Number(solarCount || 0)));

    buildingPositions.forEach(([bx, bz, bw, bh, bd, col], idx) => {
      const b = createBuilding(bw, bh, bd, col);
      b.position.set(bx, 0, bz);
      b.userData = {
        kind: 'building',
        label: idx < safeSolar ? `Solar-Powered Building #${idx + 1}` : `City Block #${idx + 1}`,
        detail: idx < safeSolar
          ? 'Rooftop solar panels unlocked by your clean electricity & solar logs.'
          : 'Log electricity savings or solar power to add rooftop panels here.'
      };
      city.add(b);
      interactive.push(b);

      if (idx < safeSolar) {
        const panel = createSolarPanelMesh();
        panel.position.set(bx, bh + 0.06, bz);
        panel.userData = b.userData;
        city.add(panel);
        interactive.push(panel);
      }
    });

    // City parks from goal streaks
    const safeParks = Math.min(6, Math.max(0, Number(parkCount || 0)));
    for (let p = 0; p < safeParks; p++) {
      const park = new Group();
      const patch = new Mesh(
        new BoxGeometry(1.15, 0.04, 1.05),
        new MeshStandardMaterial({ color: 0x4ade80, roughness: 0.85 })
      );
      patch.position.y = 0.02;
      park.add(patch);
      const t1 = createParkTree(0.95);
      t1.position.set(-0.25, 0.04, -0.15);
      park.add(t1);
      const t2 = createParkTree(0.75);
      t2.position.set(0.25, 0.04, 0.2);
      park.add(t2);

      const px = -1.1 + (p % 3) * 1.1;
      const pz = p < 3 ? -0.45 : 0.85;
      park.position.set(px, 0, pz);
      park.userData = {
        kind: 'park',
        label: `Streak Park #${p + 1}`,
        detail: 'Green urban park added from your active logging & goal streak.'
      };
      city.add(park);
      interactive.push(park);
    }

    // Animated trams from Metro / Rail / Bus logs
    const safeTrams = Math.min(4, Math.max(0, Number(tramCount || 0)));
    const trams = [];
    for (let i = 0; i < safeTrams; i++) {
      const tram = createTramGroup();
      tram.position.set(-3.2 + i * 2.0, 0.02, 2.35);
      tram.userData = {
        kind: 'tram',
        label: `Clean Transit Tram #${i + 1}`,
        detail: 'Added from your Metro, Rail, or Bus commute logs.'
      };
      city.add(tram);
      trams.push({ mesh: tram, offset: i * 1.8 });
      interactive.push(tram);
    }

    // Car haze puffs over skyline
    const hazeGroup = new Group();
    const puffCount = Math.round(clampedHaze * 7);
    const puffMat = new MeshStandardMaterial({ color: 0x64748b, transparent: true, opacity: 0.38, roughness: 1 });
    for (let h = 0; h < puffCount; h++) {
      const puff = new Mesh(new SphereGeometry(0.55, 8, 8), puffMat);
      puff.position.set(-2.5 + h * 0.9, 3.3 + (h % 2) * 0.4, -1.5 + (h % 3) * 0.9);
      hazeGroup.add(puff);
    }
    city.add(hazeGroup);

    let dragging = false;
    let prevX = 0;
    let dragDist = 0;
    let targetRotY = -0.35;
    const raycaster = new Raycaster();
    const pointer = new Vector2();

    function onDown(e) {
      dragging = true;
      prevX = e.clientX;
      dragDist = 0;
    }
    function onMove(e) {
      if (!dragging) return;
      const dx = e.clientX - prevX;
      prevX = e.clientX;
      dragDist += Math.abs(dx);
      targetRotY += dx * 0.008;
    }
    function onUp(e) {
      if (!dragging) return;
      dragging = false;
      if (dragDist < 6 && onSelectFeature) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(interactive, true);
        if (hits.length > 0) {
          let obj = hits[0].object;
          while (obj && !obj.userData?.kind && obj.parent) obj = obj.parent;
          if (obj?.userData?.kind) onSelectFeature(obj.userData);
        }
      }
    }

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    function onResize() {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 450;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener('resize', onResize);

    let animId = 0;
    let t = 0;
    function animate() {
      animId = requestAnimationFrame(animate);
      t += 0.016;
      if (!dragging) targetRotY += 0.0014;
      city.rotation.y += (targetRotY - city.rotation.y) * 0.1;
      trams.forEach((tr) => {
        const span = 6.6;
        const pos = ((t * 1.1 + tr.offset) % span) - span / 2;
        tr.mesh.position.x = pos;
      });
      renderer.render(scene, camera);
    }
    animate();

    return () => {
      cancelAnimationFrame(animId);
      domEl.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [tramCount, solarCount, parkCount, hazeLevel, onSelectFeature]);

  function handleSnapshot() {
    const canvas = rendererRef.current?.domElement;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'vayu-city-3d.png';
    a.click();
  }

  if (webglError) {
    return (
      <div className="studio-panel" style={{ padding: '24px', textAlign: 'center' }}>
        <p style={{ margin: 0 }}>
          Vayu City 3D preview is unavailable in this browser context ({tramCount} trams, {solarCount} solar roofs, {parkCount} parks).
        </p>
      </div>
    );
  }

  return (
    <div>
      <div
        ref={containerRef}
        aria-label="Vayu City 3D"
        style={{
          width: '100%',
          height: '450px',
          borderRadius: '12px',
          overflow: 'hidden',
          border: '1px solid var(--color-border)',
          cursor: 'grab'
        }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', flexWrap: 'wrap', gap: '8px' }}>
        <span style={{ fontSize: '12.5px', color: 'var(--color-text-muted)' }}>
          Drag to orbit Vayu City. Click any building, tram, or park to inspect how your habits shaped it.
        </span>
        <button type="button" className="btn btn-secondary btn-sm" onClick={handleSnapshot}>
          Save City Snapshot (PNG)
        </button>
      </div>
    </div>
  );
}
