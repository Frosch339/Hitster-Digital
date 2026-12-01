import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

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
  renderer.toneMappingExposure = 1.0;
  container.appendChild(renderer.domElement);

  // Dezentere Bloom-Einstellung für kontrolliertes Neon-Glühen
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.38, // strength: deutlich angenehmer als vorher
    0.32, // radius: kompakterer Lichthof
    0.72  // threshold: erst ab klarer Helligkeit glühen
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);

  function createRadialTexture(innerColor, midColor, outerColor) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.55, midColor);
    grad.addColorStop(1, outerColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Farbspezifischer Boost, damit dunklere Farbtöne wie Violett nicht untergehen
  function createNeonSegmentMaterial(hexColor, boost = 1.65) {
    const base = new THREE.Color(hexColor);
    const boosted = base.clone().multiplyScalar(boost);
    return new THREE.MeshBasicMaterial({
      color: boosted,
      transparent: true,
      opacity: 1.0
    });
  }

  // 1. GEBÜRSTETES METALL FÜR DAS SPIELFELD
  function createBrushedMetalTexture() {
    const size = 2048;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");

    const baseGrad = ctx.createLinearGradient(0, 0, size, size);
    baseGrad.addColorStop(0.0, "#2b364b");
    baseGrad.addColorStop(0.28, "#3a4863");
    baseGrad.addColorStop(0.5, "#495978");
    baseGrad.addColorStop(0.75, "#323f57");
    baseGrad.addColorStop(1.0, "#222b3d");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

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

    const sheenGrad = ctx.createLinearGradient(0, size * 0.1, size, size * 0.9);
    sheenGrad.addColorStop(0.0, "rgba(220, 238, 255, 0.0)");
    sheenGrad.addColorStop(0.32, "rgba(220, 238, 255, 0.05)");
    sheenGrad.addColorStop(0.47, "rgba(245, 250, 255, 0.16)");
    sheenGrad.addColorStop(0.53, "rgba(190, 218, 255, 0.07)");
    sheenGrad.addColorStop(0.75, "rgba(220, 238, 255, 0.02)");
    sheenGrad.addColorStop(1.0, "rgba(220, 238, 255, 0.0)");
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(0, 0, size, size);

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

  // 2. HÖHERER METALL-RAND MIT INNENWAND
  const railThickness = 0.72;
  const railHeight = 0.62;

  const outerWallMat = new THREE.MeshBasicMaterial({ color: "#3d4b63" });
  const innerWallMat = new THREE.MeshBasicMaterial({ color: "#0a0f1a" });
  const topCapMat = new THREE.MeshBasicMaterial({ color: "#8da4c7" });

  function createHighWall(w, d, x, z, innerFaceAxis) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, railHeight, d), outerWallMat);
    wall.position.set(x, railHeight / 2, z);
    boardGroup.add(wall);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.02, 0.03, d + 0.02),
      topCapMat
    );
    cap.position.set(x, railHeight + 0.015, z);
    boardGroup.add(cap);

    if (innerFaceAxis === "z+") {
      const innerPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(w - 0.08, railHeight - 0.06),
        innerWallMat
      );
      innerPanel.position.set(x, railHeight / 2, z + d / 2 + 0.004);
      boardGroup.add(innerPanel);
    } else if (innerFaceAxis === "x+") {
      const innerPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(d - 0.08, railHeight - 0.06),
        innerWallMat
      );
      innerPanel.rotation.y = Math.PI / 2;
      innerPanel.position.set(x + w / 2 + 0.004, railHeight / 2, z);
      boardGroup.add(innerPanel);
    } else if (innerFaceAxis === "x-") {
      const innerPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(d - 0.08, railHeight - 0.06),
        innerWallMat
      );
      innerPanel.rotation.y = -Math.PI / 2;
      innerPanel.position.set(x - w / 2 - 0.004, railHeight / 2, z);
      boardGroup.add(innerPanel);
    }
  }

  createHighWall(
    boardWidth + railThickness * 2,
    railThickness,
    0,
    -boardDepth / 2 - railThickness / 2,
    "z+"
  );
  createHighWall(
    railThickness,
    boardDepth,
    -boardWidth / 2 - railThickness / 2,
    0,
    "x+"
  );
  createHighWall(
    railThickness,
    boardDepth,
    boardWidth / 2 + railThickness / 2,
    0,
    "x-"
  );

  // 3. LEUCHTENDER MITTEL-RING (OHNE KARTE DARIN)
  const centerRingGroup = new THREE.Group();
  centerRingGroup.scale.set(1.15, 1, 0.88);
  centerRingGroup.position.set(0, 0.035, 0);
  boardGroup.add(centerRingGroup);

  const outerGlowRing = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 2.02, 72),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#7dd3fc").multiplyScalar(1.25),
      transparent: true,
      opacity: 0.8,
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

  // 4. EQUALIZER-SEGMENTE IN DER INNENWAND + DEZENTE SPIEGELUNG AUF DEM METALL
  const eqColumns = [];
  const segmentsPerColumn = 5;
  const segGeo = new THREE.BoxGeometry(0.52, 0.055, 0.025);

  const paletteConfig = [
    { hex: "#ff2e9f", boost: 1.75 }, // Pink
    { hex: "#18d2ff", boost: 1.55 }, // Cyan
    { hex: "#39ff88", boost: 1.55 }, // Grün
    { hex: "#c05cff", boost: 2.15 }  // Violett etwas kräftiger gebündelt
  ];
  const activeMats = paletteConfig.map((cfg) =>
    createNeonSegmentMaterial(cfg.hex, cfg.boost)
  );
  const offMat = new THREE.MeshBasicMaterial({
    color: "#1a2438",
    transparent: true,
    opacity: 0.45
  });

  const metalGlowTex = createRadialTexture(
    "rgba(255, 255, 255, 0.72)",
    "rgba(190, 230, 255, 0.25)",
    "rgba(20, 60, 140, 0.0)"
  );

  function buildAlternatingColorIndices(count, seedOffset = 0) {
    const runLengths = [6, 2, 5, 3, 6, 2, 4, 5, 2, 6];
    const indices = [];
    let colorIdx = seedOffset % activeMats.length;
    let runPos = seedOffset % runLengths.length;
    let remainingInRun = runLengths[runPos];

    for (let i = 0; i < count; i++) {
      indices.push(colorIdx);
      remainingInRun--;
      if (remainingInRun <= 0) {
        colorIdx = (colorIdx + 1) % activeMats.length;
        runPos = (runPos + 1) % runLengths.length;
        remainingInRun = runLengths[runPos];
      }
    }
    return indices;
  }

  function addInnerWallEqualizerRow(
    startX,
    startZ,
    endX,
    endZ,
    count,
    wallSide,
    seedOffset = 0
  ) {
    const colorIndices = buildAlternatingColorIndices(count, seedOffset);

    for (let c = 0; c < count; c++) {
      const t = count === 1 ? 0.5 : c / (count - 1);
      const baseX = THREE.MathUtils.lerp(startX, endX, t);
      const baseZ = THREE.MathUtils.lerp(startZ, endZ, t);

      const colorIdx = colorIndices[c];
      const activeMat = activeMats[colorIdx];
      const activeColor = new THREE.Color(paletteConfig[colorIdx].hex);
      const cells = [];

      for (let s = 0; s < segmentsPerColumn; s++) {
        // Jedes Segment erhält ein eigenes Material-Klon, damit kein dunkles "Aus"-Material den aktiven Zustand blockiert
        const cell = new THREE.Mesh(segGeo, offMat.clone());
        const y = 0.11 + s * 0.095;

        if (wallSide === "back") {
          cell.position.set(baseX, y, -boardDepth / 2 + 0.012);
        } else if (wallSide === "left") {
          cell.position.set(-boardWidth / 2 + 0.012, y, baseZ);
          cell.rotation.y = Math.PI / 2;
        } else if (wallSide === "right") {
          cell.position.set(boardWidth / 2 - 0.012, y, baseZ);
          cell.rotation.y = -Math.PI / 2;
        }

        boardGroup.add(cell);
        cells.push(cell);
      }

      const spillMat = new THREE.MeshBasicMaterial({
        map: metalGlowTex,
        color: activeColor,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.35), spillMat);
      spill.rotation.x = -Math.PI / 2;

      if (wallSide === "back") {
        spill.position.set(baseX, 0.022, -boardDepth / 2 + 0.44);
      } else if (wallSide === "left") {
        spill.position.set(-boardWidth / 2 + 0.44, 0.022, baseZ);
      } else if (wallSide === "right") {
        spill.position.set(boardWidth / 2 - 0.44, 0.022, baseZ);
      }

      boardGroup.add(spill);

      eqColumns.push({
        cells,
        spillMat,
        activeMat,
        phase: c * 0.48 + seedOffset,
        speed: 2.3 + (c % 4) * 0.35,
        currentLevel: 0.5
      });
    }
  }

  addInnerWallEqualizerRow(-6.9, -boardDepth / 2, 6.9, -boardDepth / 2, 22, "back", 0);
  addInnerWallEqualizerRow(-boardWidth / 2, -4.3, -boardWidth / 2, 4.3, 11, "left", 2);
  addInnerWallEqualizerRow(boardWidth / 2, -4.3, boardWidth / 2, 4.3, 11, "right", 5);

  let externalAudioLevels = null;
  let lastExternalUpdate = 0;

  window.setBoardAudioLevels = function (levels) {
    if (Array.isArray(levels) && levels.length > 0) {
      externalAudioLevels = levels;
      lastExternalUpdate = performance.now();
    }
  };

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
    } catch (_) {}
  };

  // 5. ANIMATION LOOP
  const clock = new THREE.Clock();

  function animate() {
    currentAnimFrameId = requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.05);
    const time = clock.getElapsedTime();

    const ringPulse = 1 + Math.sin(time * 2.2) * 0.025;
    outerGlowRing.scale.set(ringPulse, ringPulse, 1);

    let hasLiveAudio = false;
    if (analyser && freqData) {
      analyser.getByteFrequencyData(freqData);
      hasLiveAudio = true;
    }
    const hasExternal =
      externalAudioLevels && performance.now() - lastExternalUpdate < 1500;

    for (let i = 0; i < eqColumns.length; i++) {
      const col = eqColumns[i];
      let targetLevel = 0.5;

      if (hasLiveAudio) {
        const binIdx = Math.min(
          Math.floor((i / eqColumns.length) * freqData.length * 0.75),
          freqData.length - 1
        );
        targetLevel = Math.max(0.22, freqData[binIdx] / 255);
      } else if (hasExternal) {
        const idx = Math.floor((i / eqColumns.length) * externalAudioLevels.length);
        targetLevel = THREE.MathUtils.clamp(
          Number(externalAudioLevels[idx]) || 0.22,
          0.22,
          1
        );
      } else {
        // Immer mindestens 1–2 Segmente aktiv, damit keine Säule komplett dunkel bleibt
        const beat = 0.5 + 0.5 * Math.sin(time * col.speed + col.phase);
        const pulseMod = 0.5 + 0.5 * Math.sin(time * 1.4 + i * 0.25);
        targetLevel = THREE.MathUtils.clamp(0.25 + beat * (0.45 + 0.3 * pulseMod), 0.25, 1);
      }

      col.currentLevel = THREE.MathUtils.lerp(col.currentLevel, targetLevel, delta * 14);
      const activeCount = Math.max(
        1,
        Math.round(col.currentLevel * segmentsPerColumn)
      );

      for (let s = 0; s < col.cells.length; s++) {
        const cell = col.cells[s];
        if (s < activeCount) {
          cell.material = col.activeMat;
        } else {
          cell.material.color.set("#1a2438");
          cell.material.opacity = 0.45;
        }
      }

      col.spillMat.opacity = 0.1 + col.currentLevel * 0.28;
    }

    composer.render();
  }
  animate();

  currentResizeHandler = function () {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
  };
  window.addEventListener("resize", currentResizeHandler);
};
