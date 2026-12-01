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

  const fogColor = new THREE.Color("#060b18");
  const scene = new THREE.Scene();
  scene.background = fogColor.clone();
  scene.fog = new THREE.FogExp2(fogColor.getHex(), 0.018);

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 160);
  camera.position.set(0, 14.5, 11.5);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  container.appendChild(renderer.domElement);

  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);

  // 1. HELLERES, SCHÄRFERES GEBÜRSTETES METALL FÜR DAS SPIELFELD
  function createBrushedMetalTexture() {
    const size = 2048;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");

    // Hellerer silbrig-grauer Metallgrundton mit kräftigem Glanzverlauf
    const baseGrad = ctx.createLinearGradient(0, 0, size, size);
    baseGrad.addColorStop(0.0, "#2b364b");
    baseGrad.addColorStop(0.28, "#3a4863");
    baseGrad.addColorStop(0.5, "#495978");
    baseGrad.addColorStop(0.75, "#323f57");
    baseGrad.addColorStop(1.0, "#222b3d");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    // Scharfe, helle und dunkle Bürstfasern über die gesamte Fläche
    for (let i = 0; i < 6500; i++) {
      const y = Math.random() * size;
      const x = Math.random() * size;
      const len = 60 + Math.random() * 420;
      const bright = Math.random() > 0.42;

      ctx.strokeStyle = bright
        ? `rgba(235, 245, 255, ${0.03 + Math.random() * 0.075})`
        : `rgba(8, 12, 22, ${0.04 + Math.random() * 0.08})`;
      ctx.lineWidth = 0.8 + Math.random() * 1.1;

      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(Math.min(x + len, size), y);
      ctx.stroke();
    }

    // Klarer metallischer Lichtreflex (Sheen)
    const sheenGrad = ctx.createLinearGradient(0, size * 0.1, size, size * 0.9);
    sheenGrad.addColorStop(0.0, "rgba(220, 238, 255, 0.0)");
    sheenGrad.addColorStop(0.32, "rgba(220, 238, 255, 0.05)");
    sheenGrad.addColorStop(0.47, "rgba(245, 250, 255, 0.16)");
    sheenGrad.addColorStop(0.53, "rgba(190, 218, 255, 0.07)");
    sheenGrad.addColorStop(0.75, "rgba(220, 238, 255, 0.02)");
    sheenGrad.addColorStop(1.0, "rgba(220, 238, 255, 0.0)");
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(0, 0, size, size);

    // Scharf gefräste Kachel-Fugen + helle Facettenkante
    const cells = 4;
    const step = size / cells;
    for (let i = 1; i < cells; i++) {
      const pos = Math.round(i * step);

      ctx.fillStyle = "rgba(5, 8, 16, 0.72)";
      ctx.fillRect(pos - 2, 0, 3, size);
      ctx.fillStyle = "rgba(230, 242, 255, 0.16)";
      ctx.fillRect(pos + 1, 0, 2, size);

      ctx.fillStyle = "rgba(5, 8, 16, 0.72)";
      ctx.fillRect(0, pos - 2, size, 3);
      ctx.fillStyle = "rgba(230, 242, 255, 0.16)";
      ctx.fillRect(0, pos + 1, size, 2);
    }

    // Scharfe innere Metall-Einfassung
    ctx.strokeStyle = "rgba(225, 240, 255, 0.36)";
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, size - 56, size - 56);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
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

  // 2. HELLERER METALL-RANDRAHMEN MIT EINGELASSENER EQUALIZER-WAND/RINNE
  const outerFrameMat = new THREE.MeshBasicMaterial({ color: "#47556e" });
  const recessMat = new THREE.MeshBasicMaterial({ color: "#0b101b" });
  const trimMat = new THREE.MeshBasicMaterial({ color: "#93a8c9" });

  const railThickness = 0.65;
  const railHeight = 0.22;

  function createWallSection(w, d, x, z) {
    // Äußere helle Metallwand
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, railHeight, d), outerFrameMat);
    wall.position.set(x, railHeight / 2, z);
    boardGroup.add(wall);

    // Scharfe obere Glanzkante
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.03, 0.02, d + 0.03),
      trimMat
    );
    trim.position.set(x, railHeight + 0.005, z);
    boardGroup.add(trim);
  }

  // Hintere Wand (oben), linke Wand und rechte Wand
  createWallSection(
    boardWidth + railThickness * 2,
    railThickness,
    0,
    -boardDepth / 2 - railThickness / 2
  );
  createWallSection(
    railThickness,
    boardDepth,
    -boardWidth / 2 - railThickness / 2,
    0
  );
  createWallSection(
    railThickness,
    boardDepth,
    boardWidth / 2 + railThickness / 2,
    0
  );

  // Dunkle Einlass-Leiste direkt auf/in der Wandfläche für die Equalizer-Segmente
  const backRecess = new THREE.Mesh(
    new THREE.BoxGeometry(boardWidth - 0.6, 0.02, 0.36),
    recessMat
  );
  backRecess.position.set(0, railHeight + 0.012, -boardDepth / 2 - railThickness / 2);
  boardGroup.add(backRecess);

  const leftRecess = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.02, boardDepth - 1.2),
    recessMat
  );
  leftRecess.position.set(-boardWidth / 2 - railThickness / 2, railHeight + 0.012, -0.3);
  boardGroup.add(leftRecess);

  const rightRecess = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.02, boardDepth - 1.2),
    recessMat
  );
  rightRecess.position.set(boardWidth / 2 + railThickness / 2, railHeight + 0.012, -0.3);
  boardGroup.add(rightRecess);

  // 3. LEUCHTENDER MITTEL-RING (OHNE KARTE DARIN)
  const centerRingGroup = new THREE.Group();
  centerRingGroup.scale.set(1.15, 1, 0.88);
  centerRingGroup.position.set(0, 0.035, 0);
  boardGroup.add(centerRingGroup);

  const outerGlowRing = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 2.02, 72),
    new THREE.MeshBasicMaterial({
      color: "#7dd3fc",
      transparent: true,
      opacity: 0.78,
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

  // 4. SEGMENTIERTE EQUALIZER-FELDER FEST IN DER WAND
  // Jede Säule besteht aus einzelnen gestapelten Segment-Kacheln (keine skalierten Vollbalken)
  const eqColumns = [];
  const segmentsPerColumn = 4;
  const segGeo = new THREE.BoxGeometry(0.24, 0.024, 0.055);
  const segOffColor = new THREE.Color("#182236");

  const palette = [
    new THREE.Color("#f472b6"), // Pink
    new THREE.Color("#38bdf8"), // Cyan
    new THREE.Color("#a78bfa"), // Violett
    new THREE.Color("#4ade80")  // Grün
  ];

  function addSegmentedEqualizerRow(
    startX,
    startZ,
    endX,
    endZ,
    count,
    orientAlongZ = false,
    colorOffset = 0
  ) {
    for (let c = 0; c < count; c++) {
      const t = count === 1 ? 0.5 : c / (count - 1);
      const baseX = THREE.MathUtils.lerp(startX, endX, t);
      const baseZ = THREE.MathUtils.lerp(startZ, endZ, t);
      const activeColor = palette[(c + colorOffset) % palette.length];
      const cells = [];

      for (let s = 0; s < segmentsPerColumn; s++) {
        const mat = new THREE.MeshBasicMaterial({
          color: segOffColor.clone(),
          transparent: true,
          opacity: 0.32,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });

        const cell = new THREE.Mesh(segGeo, mat);
        const stepOffset = (s - (segmentsPerColumn - 1) / 2) * 0.075;

        if (orientAlongZ) {
          cell.position.set(baseX + stepOffset, railHeight + 0.026, baseZ);
          cell.rotation.y = Math.PI / 2;
        } else {
          cell.position.set(baseX, railHeight + 0.026, baseZ + stepOffset);
        }

        boardGroup.add(cell);
        cells.push(cell);
      }

      eqColumns.push({
        cells,
        activeColor,
        phase: c * 0.42 + colorOffset,
        speed: 2.4 + (c % 5) * 0.35,
        currentLevel: 0.25
      });
    }
  }

  // Fest in der hinteren, linken und rechten Randwand verankert
  addSegmentedEqualizerRow(
    -7.1,
    -boardDepth / 2 - railThickness / 2,
    7.1,
    -boardDepth / 2 - railThickness / 2,
    40,
    false,
    0
  );
  addSegmentedEqualizerRow(
    -boardWidth / 2 - railThickness / 2,
    -4.4,
    -boardWidth / 2 - railThickness / 2,
    3.8,
    20,
    true,
    1
  );
  addSegmentedEqualizerRow(
    boardWidth / 2 + railThickness / 2,
    -4.4,
    boardWidth / 2 + railThickness / 2,
    3.8,
    20,
    true,
    2
  );

  // Optionale API für echte Musikdaten (Array mit Werten zwischen 0 und 1)
  let externalAudioLevels = null;
  let lastExternalUpdate = 0;

  window.setBoardAudioLevels = function (levels) {
    if (Array.isArray(levels) && levels.length > 0) {
      externalAudioLevels = levels;
      lastExternalUpdate = performance.now();
    }
  };

  // Optionales Hilfs-Binding für ein HTML-<audio>-Element über Web Audio API
  let audioCtx = null;
  let analyser = null;
  let freqData = null;

  window.connectBoardAudioElement = function (audioElement) {
    if (!audioElement) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!audioCtx) {
        audioCtx = new AudioContextClass();
        const source = audioCtx.createMediaElementSource(audioElement);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        freqData = new Uint8Array(analyser.frequencyBinCount);
        source.connect(analyser);
        analyser.connect(audioCtx.destination);
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }
    } catch (_) {
      // Falls bereits verbunden oder CORS blockiert, sanft auf Fallback bleiben
    }
  };

  // 5. ANIMATION LOOP
  const clock = new THREE.Clock();

  function animate() {
    currentAnimFrameId = requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.05);
    const time = clock.getElapsedTime();

    const ringPulse = 1 + Math.sin(time * 2.2) * 0.025;
    outerGlowRing.scale.set(ringPulse, ringPulse, 1);
    outerGlowRing.material.opacity = 0.68 + Math.sin(time * 2.2) * 0.14;

    // Frequenzdaten lesen, falls vorhanden
    let hasLiveAudio = false;
    if (analyser && freqData) {
      analyser.getByteFrequencyData(freqData);
      hasLiveAudio = true;
    }
    const hasExternal =
      externalAudioLevels && performance.now() - lastExternalUpdate < 1500;

    for (let i = 0; i < eqColumns.length; i++) {
      const col = eqColumns[i];
      let targetLevel = 0.25;

      if (hasLiveAudio) {
        const binIdx = Math.min(
          Math.floor((i / eqColumns.length) * freqData.length * 0.75),
          freqData.length - 1
        );
        targetLevel = freqData[binIdx] / 255;
      } else if (hasExternal) {
        const idx = Math.floor((i / eqColumns.length) * externalAudioLevels.length);
        targetLevel = THREE.MathUtils.clamp(Number(externalAudioLevels[idx]) || 0, 0, 1);
      } else {
        // Rhythmische Wellenbewegung als Fallback ohne Audioquelle
        const beat = 0.5 + 0.5 * Math.sin(time * col.speed + col.phase);
        const pulseMod = 0.5 + 0.5 * Math.sin(time * 1.4 + i * 0.25);
        targetLevel = THREE.MathUtils.clamp(beat * (0.45 + 0.55 * pulseMod), 0.08, 1);
      }

      col.currentLevel = THREE.MathUtils.lerp(col.currentLevel, targetLevel, delta * 14);
      const activeCount = Math.max(
        1,
        Math.round(col.currentLevel * segmentsPerColumn)
      );

      for (let s = 0; s < col.cells.length; s++) {
        const cellMat = col.cells[s].material;
        if (s < activeCount) {
          cellMat.color.copy(col.activeColor);
          cellMat.opacity = 0.55 + (s / segmentsPerColumn) * 0.42;
        } else {
          cellMat.color.copy(segOffColor);
          cellMat.opacity = 0.25;
        }
      }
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
