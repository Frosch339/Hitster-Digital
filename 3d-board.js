import * as THREE from "three";

let currentAnimFrameId = null;
let currentResizeHandler = null;

window.init3DBoard = function (container) {
  if (!container) return;

  if (currentAnimFrameId !== null) {
    cancelAnimationFrame(currentAnimFrameId);
    currentAnimFrameId = null;
  }
  if (currentResizeHandler) {
    window.removeEventListener("resize", currentResizeHandler);
    currentResizeHandler = null;
  }

  container.innerHTML = "";

  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);

  const fogColor = new THREE.Color("#050914");
  const scene = new THREE.Scene();
  scene.background = fogColor.clone();
  scene.fog = new THREE.FogExp2(fogColor.getHex(), 0.02);

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 160);
  camera.position.set(0, 14.5, 11.5);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  container.appendChild(renderer.domElement);

  // 1. REALISTISCHERES GEBÜRSTETES METALL FÜR DAS SPIELFELD
  function createBrushedMetalTexture() {
    const size = 1024;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");

    // Dunkler Metall-Grundton
    const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
    baseGrad.addColorStop(0.0, "#19202e");
    baseGrad.addColorStop(0.5, "#1f2738");
    baseGrad.addColorStop(1.0, "#121722");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    // Viele feine Bürst-Striche mit variierender Länge und Helligkeit
    for (let i = 0; i < 2600; i++) {
      const y = Math.random() * size;
      const x = Math.random() * size;
      const len = 45 + Math.random() * 240;
      const bright = Math.random() > 0.45;

      ctx.strokeStyle = bright
        ? `rgba(215, 230, 255, ${0.015 + Math.random() * 0.035})`
        : `rgba(4, 7, 13, ${0.03 + Math.random() * 0.05})`;
      ctx.lineWidth = 0.7 + Math.random() * 1.1;

      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(Math.min(x + len, size), y);
      ctx.stroke();
    }

    // Sanfter metallischer Lichtreflex (Sheen) quer über das gebürstete Metall
    const sheenGrad = ctx.createLinearGradient(0, size * 0.15, size, size * 0.85);
    sheenGrad.addColorStop(0.0, "rgba(180, 210, 255, 0.0)");
    sheenGrad.addColorStop(0.28, "rgba(180, 210, 255, 0.03)");
    sheenGrad.addColorStop(0.46, "rgba(225, 238, 255, 0.085)");
    sheenGrad.addColorStop(0.54, "rgba(140, 180, 240, 0.035)");
    sheenGrad.addColorStop(0.75, "rgba(180, 210, 255, 0.015)");
    sheenGrad.addColorStop(1.0, "rgba(180, 210, 255, 0.0)");

    ctx.fillStyle = sheenGrad;
    ctx.fillRect(0, 0, size, size);

    // Feine gefräste Raster-Fugen mit subtiler Kanten-Spiegelung
    const cells = 4;
    const step = size / cells;
    for (let i = 1; i < cells; i++) {
      const pos = Math.round(i * step);

      // Vertikale Fuge + feiner Glanzstreifen daneben
      ctx.fillStyle = "rgba(3, 5, 10, 0.55)";
      ctx.fillRect(pos - 1, 0, 2, size);
      ctx.fillStyle = "rgba(210, 228, 255, 0.07)";
      ctx.fillRect(pos + 1, 0, 1.5, size);

      // Horizontale Fuge + feiner Glanzstreifen darunter
      ctx.fillStyle = "rgba(3, 5, 10, 0.55)";
      ctx.fillRect(0, pos - 1, size, 2);
      ctx.fillStyle = "rgba(210, 228, 255, 0.07)";
      ctx.fillRect(0, pos + 1, size, 1.5);
    }

    // Eingefasster Metall-Rahmen auf der Oberfläche
    ctx.strokeStyle = "rgba(205, 225, 255, 0.22)";
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, size - 40, size - 40);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    return tex;
  }

  const boardGroup = new THREE.Group();
  scene.add(boardGroup);

  const boardWidth = 15.6;
  const boardDepth = 10.6;

  const boardSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(boardWidth, boardDepth),
    new THREE.MeshBasicMaterial({
      map: createBrushedMetalTexture()
    })
  );
  boardSurface.rotation.x = -Math.PI / 2;
  boardSurface.position.y = 0.01;
  boardGroup.add(boardSurface);

  // Äußerer metallischer Randrahmen
  const frameMat = new THREE.MeshBasicMaterial({ color: "#283246" });
  const railThickness = 0.35;
  const railHeight = 0.14;

  const topRail = new THREE.Mesh(
    new THREE.BoxGeometry(boardWidth + railThickness * 2, railHeight, railThickness),
    frameMat
  );
  topRail.position.set(0, railHeight / 2, -boardDepth / 2 - railThickness / 2);
  boardGroup.add(topRail);

  const bottomRail = new THREE.Mesh(
    new THREE.BoxGeometry(boardWidth + railThickness * 2, railHeight, railThickness),
    frameMat
  );
  bottomRail.position.set(0, railHeight / 2, boardDepth / 2 + railThickness / 2);
  boardGroup.add(bottomRail);

  const leftRail = new THREE.Mesh(
    new THREE.BoxGeometry(railThickness, railHeight, boardDepth),
    frameMat
  );
  leftRail.position.set(-boardWidth / 2 - railThickness / 2, railHeight / 2, 0);
  boardGroup.add(leftRail);

  const rightRail = new THREE.Mesh(
    new THREE.BoxGeometry(railThickness, railHeight, boardDepth),
    frameMat
  );
  rightRail.position.set(boardWidth / 2 + railThickness / 2, railHeight / 2, 0);
  boardGroup.add(rightRail);

  // 2. LEUCHTENDER MITTEL-RING (OHNE KARTE DARIN)
  const centerRingGroup = new THREE.Group();
  centerRingGroup.scale.set(1.15, 1, 0.88);
  centerRingGroup.position.set(0, 0.035, 0);
  boardGroup.add(centerRingGroup);

  const outerGlowRing = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 2.02, 72),
    new THREE.MeshBasicMaterial({
      color: "#7dd3fc",
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  outerGlowRing.rotation.x = -Math.PI / 2;
  centerRingGroup.add(outerGlowRing);

  const innerGrooveRing = new THREE.Mesh(
    new THREE.RingGeometry(1.25, 1.38, 72),
    new THREE.MeshBasicMaterial({
      color: "#38bdf8",
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  innerGrooveRing.rotation.x = -Math.PI / 2;
  centerRingGroup.add(innerGrooveRing);

  // 3. EQUALIZER-BÄLKEN ENTLANG DER TISCHKANTEN
  const eqBars = [];
  const barGeo = new THREE.BoxGeometry(0.18, 0.06, 0.22);
  const palette = [
    new THREE.Color("#f472b6"),
    new THREE.Color("#38bdf8"),
    new THREE.Color("#a78bfa"),
    new THREE.Color("#4ade80")
  ];

  function addEqualizerRow(startX, startZ, endX, endZ, count, colorOffset = 0) {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const x = THREE.MathUtils.lerp(startX, endX, t);
      const z = THREE.MathUtils.lerp(startZ, endZ, t);
      const col = palette[(i + colorOffset) % palette.length];

      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const bar = new THREE.Mesh(barGeo, mat);
      bar.position.set(x, 0.05, z);
      boardGroup.add(bar);

      eqBars.push({
        mesh: bar,
        phase: i * 0.42 + colorOffset,
        speed: 2.2 + (i % 4) * 0.35
      });
    }
  }

  addEqualizerRow(-6.8, -4.85, 6.8, -4.85, 38, 0);
  addEqualizerRow(-7.35, -4.2, -7.35, 3.5, 18, 1);
  addEqualizerRow(7.35, -4.2, 7.35, 3.5, 18, 2);

  // 4. ANIMATION LOOP
  const clock = new THREE.Clock();

  function animate() {
    currentAnimFrameId = requestAnimationFrame(animate);
    const time = clock.getElapsedTime();

    const ringPulse = 1 + Math.sin(time * 2.2) * 0.025;
    outerGlowRing.scale.set(ringPulse, ringPulse, 1);
    outerGlowRing.material.opacity = 0.65 + Math.sin(time * 2.2) * 0.15;

    for (let i = 0; i < eqBars.length; i++) {
      const b = eqBars[i];
      const level = 0.35 + Math.abs(Math.sin(time * b.speed + b.phase)) * 1.9;
      b.mesh.scale.set(1, level, 1);
      b.mesh.position.y = 0.02 + level * 0.03;
      b.mesh.material.opacity = 0.45 + Math.min(level * 0.2, 0.45);
    }

    renderer.render(scene, camera);
  }
  animate();

  currentResizeHandler = function () {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener("resize", currentResizeHandler);
};
