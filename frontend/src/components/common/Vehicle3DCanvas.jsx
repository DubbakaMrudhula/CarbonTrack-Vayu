import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/**
 * Check whether WebGL context is available in current environment.
 * Gracefully handles jsdom / test environments where WebGL is absent.
 */
function isWebGLAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * High-performance procedural 3D Vehicle Canvas powered by Three.js.
 * Renders an animated moving Train (on rails), Plane (through clouds), or Car (on road)
 * with 60 FPS animation, realistic lighting, and interactive camera orbit.
 */
export default function Vehicle3DCanvas({
  type = 'train',
  interactive = true,
  className = ''
}) {
  const mountRef = useRef(null);
  const [webglSupported, setWebglSupported] = useState(true);

  useEffect(() => {
    if (!isWebGLAvailable()) {
      setWebglSupported(false);
      return;
    }

    const container = mountRef.current;
    if (!container) return;

    // Dimensions
    const width = container.clientWidth || 320;
    const height = container.clientHeight || 180;

    // Scene & Camera
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);

    // Renderer
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
    } catch {
      setWebglSupported(false);
      return;
    }

    const canvas = renderer.domElement;
    canvas.className = 'vehicle-3d-canvas-element';
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    // Common Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.95);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xffffff, 1.4);
    sunLight.position.set(6, 10, 8);
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
    fillLight.position.set(-6, 4, -4);
    scene.add(fillLight);

    // Disposable tracking
    const disposableGeometries = [];
    const disposableMaterials = [];

    function track(geom, mat) {
      if (geom) disposableGeometries.push(geom);
      if (mat) disposableMaterials.push(mat);
    }

    // Vehicle & Environment objects to update each frame
    let animId = null;
    let updateFn = () => {};

    // Base materials
    const vayuGreenMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      roughness: 0.25,
      metalness: 0.3
    });
    const whiteBodyMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.2,
      metalness: 0.15
    });
    const darkGlassMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.1,
      metalness: 0.8
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.3,
      metalness: 0.85
    });
    const darkChassisMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.5,
      metalness: 0.4
    });
    const lightGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const redGlowMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    disposableMaterials.push(
      vayuGreenMat,
      whiteBodyMat,
      darkGlassMat,
      metalMat,
      darkChassisMat,
      lightGlowMat,
      redGlowMat
    );

    // -------------------------------------------------------------
    // SCENE 1: TRAIN
    // -------------------------------------------------------------
    if (type === 'train') {
      camera.position.set(3.8, 2.2, 5.0);
      camera.lookAt(0, 0.5, 0);

      const trainGroup = new THREE.Group();
      trainGroup.position.set(0, 0.42, 0);
      scene.add(trainGroup);

      // Main carriage body
      const bodyGeom = new THREE.BoxGeometry(1.3, 0.9, 4.4);
      track(bodyGeom);
      const bodyMesh = new THREE.Mesh(bodyGeom, whiteBodyMat);
      bodyMesh.position.set(0, 0.45, 0);
      trainGroup.add(bodyMesh);

      // Aerodynamic bullet nose
      const noseGeom = new THREE.CylinderGeometry(0.05, 0.65, 1.2, 16);
      track(noseGeom);
      const noseMesh = new THREE.Mesh(noseGeom, whiteBodyMat);
      noseMesh.rotation.x = Math.PI / 2;
      noseMesh.position.set(0, 0.45, 2.8);
      trainGroup.add(noseMesh);

      // Emerald green livery stripe
      const stripeGeom = new THREE.BoxGeometry(1.32, 0.16, 4.6);
      track(stripeGeom);
      const stripeMesh = new THREE.Mesh(stripeGeom, vayuGreenMat);
      stripeMesh.position.set(0, 0.38, 0.1);
      trainGroup.add(stripeMesh);

      // Tinted window ribbons
      const winGeom = new THREE.BoxGeometry(1.32, 0.22, 3.8);
      track(winGeom);
      const winMesh = new THREE.Mesh(winGeom, darkGlassMat);
      winMesh.position.set(0, 0.62, -0.2);
      trainGroup.add(winMesh);

      // Windscreen
      const frontWinGeom = new THREE.BoxGeometry(0.9, 0.28, 0.3);
      track(frontWinGeom);
      const frontWinMesh = new THREE.Mesh(frontWinGeom, darkGlassMat);
      frontWinMesh.position.set(0, 0.64, 2.4);
      frontWinMesh.rotation.x = -0.35;
      trainGroup.add(frontWinMesh);

      // Roof details (pantograph)
      const pantoBaseGeom = new THREE.BoxGeometry(0.6, 0.08, 0.8);
      track(pantoBaseGeom);
      const pantoBase = new THREE.Mesh(pantoBaseGeom, darkChassisMat);
      pantoBase.position.set(0, 0.94, -1.0);
      trainGroup.add(pantoBase);

      const arm1Geom = new THREE.CylinderGeometry(0.02, 0.02, 0.65);
      track(arm1Geom);
      const arm1 = new THREE.Mesh(arm1Geom, metalMat);
      arm1.position.set(0, 1.22, -1.15);
      arm1.rotation.x = 0.55;
      trainGroup.add(arm1);

      const arm2Geom = new THREE.CylinderGeometry(0.02, 0.02, 0.65);
      track(arm2Geom);
      const arm2 = new THREE.Mesh(arm2Geom, metalMat);
      arm2.position.set(0, 1.22, -0.85);
      arm2.rotation.x = -0.55;
      trainGroup.add(arm2);

      const pantoHeadGeom = new THREE.BoxGeometry(0.8, 0.04, 0.12);
      track(pantoHeadGeom);
      const pantoHead = new THREE.Mesh(pantoHeadGeom, metalMat);
      pantoHead.position.set(0, 1.48, -1.0);
      trainGroup.add(pantoHead);

      // Front headlights
      const headLGeom = new THREE.SphereGeometry(0.08, 12, 12);
      track(headLGeom);
      const headL = new THREE.Mesh(headLGeom, lightGlowMat);
      headL.position.set(-0.35, 0.28, 3.2);
      trainGroup.add(headL);

      const headR = headL.clone();
      headR.position.x = 0.35;
      trainGroup.add(headR);

      // Rotating Train Wheels
      const wheelGeom = new THREE.CylinderGeometry(0.2, 0.2, 0.1, 16);
      track(wheelGeom);
      const wheels = [];
      const wheelZOffsets = [-1.6, -1.0, 1.0, 1.6];
      wheelZOffsets.forEach((z) => {
        const wLeft = new THREE.Mesh(wheelGeom, metalMat);
        wLeft.rotation.z = Math.PI / 2;
        wLeft.position.set(-0.62, 0.2, z);
        trainGroup.add(wLeft);
        wheels.push(wLeft);

        const wRight = new THREE.Mesh(wheelGeom, metalMat);
        wRight.rotation.z = Math.PI / 2;
        wRight.position.set(0.62, 0.2, z);
        trainGroup.add(wRight);
        wheels.push(wRight);
      });

      // Continuous Tracks (Rails)
      const railGeom = new THREE.BoxGeometry(0.08, 0.08, 30);
      track(railGeom);
      const railLeft = new THREE.Mesh(railGeom, metalMat);
      railLeft.position.set(-0.62, 0.2, 0);
      scene.add(railLeft);

      const railRight = new THREE.Mesh(railGeom, metalMat);
      railRight.position.set(0.62, 0.2, 0);
      scene.add(railRight);

      // Track Sleepers (Ties)
      const sleeperGeom = new THREE.BoxGeometry(2.0, 0.08, 0.3);
      track(sleeperGeom);
      const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 });
      disposableMaterials.push(sleeperMat);
      const sleepers = [];
      const sleeperCount = 18;
      const sleeperSpacing = 1.4;
      for (let i = 0; i < sleeperCount; i += 1) {
        const s = new THREE.Mesh(sleeperGeom, sleeperMat);
        s.position.set(0, 0.12, (i - 9) * sleeperSpacing);
        scene.add(s);
        sleepers.push(s);
      }

      // Overhead Catenary Poles
      const poleGeom = new THREE.CylinderGeometry(0.06, 0.06, 3.2, 12);
      const armGeom = new THREE.BoxGeometry(1.8, 0.08, 0.08);
      track(poleGeom, armGeom);
      const poles = [];
      const poleCount = 4;
      const poleSpacing = 6.5;
      for (let i = 0; i < poleCount; i += 1) {
        const pGroup = new THREE.Group();
        const pMast = new THREE.Mesh(poleGeom, metalMat);
        pMast.position.set(0, 1.6, 0);
        pGroup.add(pMast);

        const pArm = new THREE.Mesh(armGeom, metalMat);
        pArm.position.set(0.85, 2.9, 0);
        pGroup.add(pArm);

        pGroup.position.set(-2.0, 0, (i - 2) * poleSpacing);
        scene.add(pGroup);
        poles.push(pGroup);
      }

      // Animation Loop for Train
      updateFn = (time, delta) => {
        const speed = delta * 12.0;

        // Rotate wheels
        wheels.forEach((w) => {
          w.rotation.x -= speed * 2.0;
        });

        // Scroll track sleepers
        sleepers.forEach((s) => {
          s.position.z -= speed;
          if (s.position.z < -12) {
            s.position.z += sleeperCount * sleeperSpacing;
          }
        });

        // Scroll catenary poles
        poles.forEach((p) => {
          p.position.z -= speed;
          if (p.position.z < -12) {
            p.position.z += poleCount * poleSpacing;
          }
        });

        // Subtle train chassis suspension rumble
        trainGroup.position.y = 0.42 + Math.sin(time * 22) * 0.015;
        trainGroup.rotation.z = Math.sin(time * 6) * 0.008;
      };
    }

    // -------------------------------------------------------------
    // SCENE 2: PLANE
    // -------------------------------------------------------------
    else if (type === 'plane') {
      camera.position.set(4.2, 2.0, 5.2);
      camera.lookAt(0, 0.2, 0);

      const planeGroup = new THREE.Group();
      scene.add(planeGroup);

      // Aircraft Fuselage
      const fuseGeom = new THREE.CylinderGeometry(0.55, 0.55, 4.4, 20);
      track(fuseGeom);
      const fuselage = new THREE.Mesh(fuseGeom, whiteBodyMat);
      fuselage.rotation.x = Math.PI / 2;
      planeGroup.add(fuselage);

      // Nose Cone
      const noseGeom = new THREE.SphereGeometry(0.55, 20, 16);
      track(noseGeom);
      const nose = new THREE.Mesh(noseGeom, whiteBodyMat);
      nose.position.set(0, 0, 2.2);
      planeGroup.add(nose);

      // Tail Cone
      const tailGeom = new THREE.ConeGeometry(0.55, 1.4, 20);
      track(tailGeom);
      const tailCone = new THREE.Mesh(tailGeom, whiteBodyMat);
      tailCone.rotation.x = -Math.PI / 2;
      tailCone.position.set(0, 0, -2.9);
      planeGroup.add(tailCone);

      // Swept-Back Main Wings
      const wingGeom = new THREE.BoxGeometry(6.4, 0.08, 1.1);
      track(wingGeom);
      const wings = new THREE.Mesh(wingGeom, whiteBodyMat);
      wings.position.set(0, -0.05, 0.2);
      wings.rotation.y = 0.05;
      planeGroup.add(wings);

      // Green Winglets at tips
      const wingletGeom = new THREE.BoxGeometry(0.08, 0.4, 0.5);
      track(wingletGeom);
      const wLeft = new THREE.Mesh(wingletGeom, vayuGreenMat);
      wLeft.position.set(-3.2, 0.16, 0.2);
      planeGroup.add(wLeft);

      const wRight = new THREE.Mesh(wingletGeom, vayuGreenMat);
      wRight.position.set(3.2, 0.16, 0.2);
      planeGroup.add(wRight);

      // Vertical Tail Fin
      const finGeom = new THREE.BoxGeometry(0.08, 1.3, 0.9);
      track(finGeom);
      const fin = new THREE.Mesh(finGeom, vayuGreenMat);
      fin.position.set(0, 0.8, -2.6);
      fin.rotation.x = -0.35;
      planeGroup.add(fin);

      // Horizontal Stabilizers
      const hStabGeom = new THREE.BoxGeometry(2.2, 0.06, 0.6);
      track(hStabGeom);
      const hStab = new THREE.Mesh(hStabGeom, whiteBodyMat);
      hStab.position.set(0, 0.2, -2.8);
      planeGroup.add(hStab);

      // Twin Jet Engines
      const engineGeom = new THREE.CylinderGeometry(0.32, 0.32, 1.1, 16);
      track(engineGeom);
      const engMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3 });
      disposableMaterials.push(engMat);

      const engLeft = new THREE.Mesh(engineGeom, engMat);
      engLeft.rotation.x = Math.PI / 2;
      engLeft.position.set(-1.4, -0.45, 0.1);
      planeGroup.add(engLeft);

      const engRight = new THREE.Mesh(engineGeom, engMat);
      engRight.rotation.x = Math.PI / 2;
      engRight.position.set(1.4, -0.45, 0.1);
      planeGroup.add(engRight);

      // Cockpit Windshield
      const cockpitGeom = new THREE.BoxGeometry(0.65, 0.24, 0.45);
      track(cockpitGeom);
      const cockpit = new THREE.Mesh(cockpitGeom, darkGlassMat);
      cockpit.position.set(0, 0.32, 1.75);
      cockpit.rotation.x = -0.3;
      planeGroup.add(cockpit);

      // Nav beacons
      const beaconLGeom = new THREE.SphereGeometry(0.06, 8, 8);
      track(beaconLGeom);
      const beaconL = new THREE.Mesh(beaconLGeom, redGlowMat);
      beaconL.position.set(-3.22, 0.35, 0.2);
      planeGroup.add(beaconL);

      const beaconR = new THREE.Mesh(beaconLGeom, lightGlowMat);
      beaconR.position.set(3.22, 0.35, 0.2);
      planeGroup.add(beaconR);

      // 3D Volumetric Floating Clouds
      const cloudPuffs = [];
      const cloudCount = 14;
      const cloudMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.82,
        roughness: 0.95
      });
      disposableMaterials.push(cloudMat);

      for (let i = 0; i < cloudCount; i += 1) {
        const puffGroup = new THREE.Group();
        const sphereCount = 4 + Math.floor(Math.random() * 3);
        for (let j = 0; j < sphereCount; j += 1) {
          const r = 0.5 + Math.random() * 0.7;
          const sGeom = new THREE.SphereGeometry(r, 8, 8);
          track(sGeom);
          const s = new THREE.Mesh(sGeom, cloudMat);
          s.position.set(
            (Math.random() - 0.5) * 1.5,
            (Math.random() - 0.5) * 0.7,
            (Math.random() - 0.5) * 1.2
          );
          puffGroup.add(s);
        }
        puffGroup.position.set(
          (Math.random() - 0.5) * 12.0,
          -1.5 + (Math.random() - 0.5) * 4.0,
          (i / cloudCount) * 24.0 - 12.0
        );
        scene.add(puffGroup);
        cloudPuffs.push(puffGroup);
      }

      // Animation Loop for Plane
      updateFn = (time, delta) => {
        const cloudSpeed = delta * 14.0;

        // Stream clouds backwards
        cloudPuffs.forEach((c) => {
          c.position.z -= cloudSpeed;
          if (c.position.z < -14) {
            c.position.z += 28.0;
            c.position.x = (Math.random() - 0.5) * 12.0;
            c.position.y = -1.5 + (Math.random() - 0.5) * 4.0;
          }
        });

        // Graceful aircraft banking and gentle climb/dive
        planeGroup.rotation.z = Math.sin(time * 1.5) * 0.14;
        planeGroup.rotation.x = Math.sin(time * 1.8) * 0.04;
        planeGroup.position.y = Math.sin(time * 1.2) * 0.16;
      };
    }

    // -------------------------------------------------------------
    // SCENE 3: CAR
    // -------------------------------------------------------------
    else if (type === 'car') {
      camera.position.set(3.6, 2.0, 4.8);
      camera.lookAt(0, 0.4, 0);

      const carGroup = new THREE.Group();
      carGroup.position.set(0, 0.35, 0);
      scene.add(carGroup);

      // Lower Car Chassis
      const chassisGeom = new THREE.BoxGeometry(1.5, 0.52, 3.6);
      track(chassisGeom);
      const chassis = new THREE.Mesh(chassisGeom, vayuGreenMat);
      chassis.position.set(0, 0.36, 0);
      carGroup.add(chassis);

      // Cabin / Greenhouse Roof
      const cabinGeom = new THREE.BoxGeometry(1.28, 0.46, 1.8);
      track(cabinGeom);
      const cabin = new THREE.Mesh(cabinGeom, whiteBodyMat);
      cabin.position.set(0, 0.78, -0.15);
      carGroup.add(cabin);

      // Tinted Windshield
      const windGeom = new THREE.BoxGeometry(1.24, 0.42, 0.5);
      track(windGeom);
      const wind = new THREE.Mesh(windGeom, darkGlassMat);
      wind.position.set(0, 0.72, 0.85);
      wind.rotation.x = -0.55;
      carGroup.add(wind);

      // Rear Glass
      const rearGlassGeom = new THREE.BoxGeometry(1.24, 0.38, 0.5);
      track(rearGlassGeom);
      const rearGlass = new THREE.Mesh(rearGlassGeom, darkGlassMat);
      rearGlass.position.set(0, 0.72, -1.05);
      rearGlass.rotation.x = 0.55;
      carGroup.add(rearGlass);

      // Side Windows
      const sideGlassGeom = new THREE.BoxGeometry(1.32, 0.32, 1.6);
      track(sideGlassGeom);
      const sideGlass = new THREE.Mesh(sideGlassGeom, darkGlassMat);
      sideGlass.position.set(0, 0.78, -0.15);
      carGroup.add(sideGlass);

      // Headlights
      const headLGeom = new THREE.BoxGeometry(0.3, 0.12, 0.1);
      track(headLGeom);
      const headL = new THREE.Mesh(headLGeom, lightGlowMat);
      headL.position.set(-0.52, 0.38, 1.8);
      carGroup.add(headL);

      const headR = headL.clone();
      headR.position.x = 0.52;
      carGroup.add(headR);

      // Taillight bar
      const tailGeom = new THREE.BoxGeometry(1.3, 0.08, 0.08);
      track(tailGeom);
      const tail = new THREE.Mesh(tailGeom, redGlowMat);
      tail.position.set(0, 0.46, -1.8);
      carGroup.add(tail);

      // 4 Wheels
      const tireGeom = new THREE.CylinderGeometry(0.36, 0.36, 0.22, 18);
      const rimGeom = new THREE.CylinderGeometry(0.24, 0.24, 0.24, 18);
      track(tireGeom, rimGeom);

      const carWheels = [];
      const wheelPositions = [
        [-0.78, 0.35, 1.15],
        [0.78, 0.35, 1.15],
        [-0.78, 0.35, -1.15],
        [0.78, 0.35, -1.15]
      ];

      wheelPositions.forEach(([x, y, z]) => {
        const wheelObj = new THREE.Group();
        const tire = new THREE.Mesh(tireGeom, darkChassisMat);
        tire.rotation.z = Math.PI / 2;
        wheelObj.add(tire);

        const rim = new THREE.Mesh(rimGeom, metalMat);
        rim.rotation.z = Math.PI / 2;
        wheelObj.add(rim);

        wheelObj.position.set(x, y, z);
        carGroup.add(wheelObj);
        carWheels.push(wheelObj);
      });

      // Asphalt Road
      const roadGeom = new THREE.BoxGeometry(3.6, 0.06, 24);
      track(roadGeom);
      const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
      disposableMaterials.push(roadMat);
      const road = new THREE.Mesh(roadGeom, roadMat);
      road.position.set(0, 0.02, 0);
      scene.add(road);

      // Dashed Center Lane Markings
      const dashGeom = new THREE.BoxGeometry(0.12, 0.02, 1.1);
      track(dashGeom);
      const dashMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      disposableMaterials.push(dashMat);
      const dashes = [];
      const dashCount = 12;
      const dashSpacing = 2.0;

      for (let i = 0; i < dashCount; i += 1) {
        const d = new THREE.Mesh(dashGeom, dashMat);
        d.position.set(0, 0.06, (i - 6) * dashSpacing);
        scene.add(d);
        dashes.push(d);
      }

      // Animation Loop for Car
      updateFn = (time, delta) => {
        const speed = delta * 14.0;

        // Rotate wheels
        carWheels.forEach((w) => {
          w.rotation.x -= speed * 2.2;
        });

        // Stream dashed lane lines backwards
        dashes.forEach((d) => {
          d.position.z -= speed;
          if (d.position.z < -10) {
            d.position.z += dashCount * dashSpacing;
          }
        });

        // Driving suspension vibration & micro pitch
        carGroup.position.y = 0.35 + Math.sin(time * 26) * 0.012;
        carGroup.rotation.x = Math.sin(time * 14) * 0.006;
        carGroup.rotation.y = Math.sin(time * 1.8) * 0.015;
      };
    }

    // -------------------------------------------------------------
    // Interactive Mouse / Touch Drag Orbit
    // -------------------------------------------------------------
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;
    let orbitX = 0;
    let orbitY = 0;

    function handlePointerDown(e) {
      if (!interactive) return;
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    }

    function handlePointerMove(e) {
      if (!isDragging || !interactive) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;

      orbitY += dx * 0.008;
      orbitX = Math.max(-0.4, Math.min(0.6, orbitX + dy * 0.008));
    }

    function handlePointerUp() {
      isDragging = false;
    }

    canvas.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    // Resize Observer for flawless responsiveness
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const newW = entry.contentRect.width;
        const newH = entry.contentRect.height;
        if (newW > 0 && newH > 0) {
          camera.aspect = newW / newH;
          camera.updateProjectionMatrix();
          renderer.setSize(newW, newH);
        }
      }
    });
    resizeObserver.observe(container);

    // Clock and Master Animation Loop
    const clock = new THREE.Clock();
    const baseCamPos = camera.position.clone();

    function animate() {
      animId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const elapsed = clock.getElapsedTime();

      // Camera orbit interpolation
      if (!isDragging) {
        orbitX *= 0.95;
        orbitY *= 0.95;
      }
      camera.position.x = baseCamPos.x * Math.cos(orbitY) + baseCamPos.z * Math.sin(orbitY);
      camera.position.z = baseCamPos.z * Math.cos(orbitY) - baseCamPos.x * Math.sin(orbitY);
      camera.position.y = baseCamPos.y + orbitX * 2.0;
      camera.lookAt(0, type === 'plane' ? 0.2 : 0.45, 0);

      // Execute vehicle animation
      updateFn(elapsed, delta);

      renderer.render(scene, camera);
    }
    animate();

    // Cleanup on unmount or type switch
    return () => {
      if (animId) cancelAnimationFrame(animId);
      resizeObserver.disconnect();

      canvas.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);

      disposableGeometries.forEach((g) => g.dispose());
      disposableMaterials.forEach((m) => m.dispose());
      renderer.dispose();

      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [type, interactive]);

  // Graceful Fallback if WebGL is unavailable
  if (!webglSupported) {
    return (
      <div className={`vehicle-3d-fallback ${className}`} role="img" aria-label={`3D ${type} visual`}>
        <div className="vehicle-fallback-icon">
          {type === 'train' && '🚆'}
          {type === 'plane' && '✈️'}
          {type === 'car' && '🚗'}
        </div>
        <span className="vehicle-fallback-label">
          {type === 'train' && 'Train in motion on rails'}
          {type === 'plane' && 'Aircraft in flight through clouds'}
          {type === 'car' && 'Vehicle in motion on road'}
        </span>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`vehicle-3d-canvas-wrap ${className}`}
      role="img"
      aria-label={`Interactive 3D animated moving ${type}`}
      title="Click and drag to rotate the 3D perspective"
    />
  );
}
