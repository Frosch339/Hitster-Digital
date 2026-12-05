import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

let currentAnimFrameId = null;
let currentResizeHandler = null;

window.init3DBoard = function (container) {
  if (!container) return;

  if (container._boardInstance && container._boardInstance.isConnected()) {
    container._boardInstance.resize();
    return;
  }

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

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 180);
  camera.position.set(0, 9.2, 13.8);
  camera.lookAt(0, 0.0, 0.6);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.36,
    0.32,
    0.35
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

  function createBrushedRingTexture() {
    const size = 1024;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");

    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0.0, "#3b4963");
    grad.addColorStop(0.25, "#7e96ba");
    grad.addColorStop(0.5, "#b8cce8");
    grad.addColorStop(0.75, "#596c8c");
    grad.addColorStop(1.0, "#2d384d");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 2400; i++) {
      const y = Math.random() * size;
      const x = Math.random() * size;
      const len = 40 + Math.random() * 220;
      const bright = Math.random() > 0.45;
      ctx.strokeStyle = bright
        ? `rgba(245, 250, 255, ${0.04 + Math.random() * 0.08})`
        : `rgba(10, 15, 26, ${0.05 + Math.random() * 0.09})`;
      ctx.lineWidth = 0.8 + Math.random() * 1.0;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(Math.min(x + len, size), y);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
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

     const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }
  const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  // HIER kommt Schritt 1 (function createRealisticWoodTexture() { ... }) hin:
  function createRealisticWoodTexture() {
    const size = 2048;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");

    const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
    baseGrad.addColorStop(0.0, "#4a2c18");
    baseGrad.addColorStop(0.25, "#5d371e");
    baseGrad.addColorStop(0.5, "#693f23");
    baseGrad.addColorStop(0.75, "#56321a");
    baseGrad.addColorStop(1.0, "#3f2412");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    const ringCount = 46;
    for (let r = 0; r < ringCount; r++) {
      const baseY = (r / ringCount) * size + Math.sin(r * 1.7) * 18;
      const amp1 = 10 + (r % 5) * 4.5;
      const amp2 = 4 + (r % 3) * 3.0;
      const freq1 = 0.0022 + (r % 4) * 0.0004;
      const freq2 = 0.0075;
      const phase = r * 0.65;

      ctx.strokeStyle =
        r % 2 === 0
          ? "rgba(28, 13, 5, 0.14)"
          : "rgba(235, 185, 130, 0.07)";
      ctx.lineWidth = 2.5 + (r % 4) * 1.6;

      ctx.beginPath();
      for (let x = 0; x <= size; x += 16) {
        const y =
          baseY +
          Math.sin(x * freq1 + phase) * amp1 +
          Math.cos(x * freq2 + phase * 1.4) * amp2;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    for (let i = 0; i < 9000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const len = 18 + Math.random() * 95;
      const isHighlight = Math.random() > 0.56;

      ctx.strokeStyle = isHighlight
        ? `rgba(245, 205, 160, ${0.02 + Math.random() * 0.05})`
        : `rgba(18, 8, 3, ${0.03 + Math.random() * 0.07})`;
      ctx.lineWidth = 0.6 + Math.random() * 1.1;

      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(Math.min(x + len, size), y + (Math.random() - 0.5) * 2.2);
      ctx.stroke();
    }

    const planks = 4;
    const plankH = size / planks;
    for (let p = 1; p < planks; p++) {
      const py = Math.round(p * plankH);
      ctx.fillStyle = "rgba(15, 7, 3, 0.65)";
      ctx.fillRect(0, py - 2, size, 4);
      ctx.fillStyle = "rgba(255, 215, 170, 0.14)";
      ctx.fillRect(0, py + 2, size, 2);
    }

    const oilSheen = ctx.createLinearGradient(0, 0, size, size);
    oilSheen.addColorStop(0.0, "rgba(255, 225, 185, 0.05)");
    oilSheen.addColorStop(0.5, "rgba(255, 235, 205, 0.11)");
    oilSheen.addColorStop(1.0, "rgba(20, 10, 4, 0.12)");
    ctx.fillStyle = oilSheen;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  const boardGroup = new THREE.Group();
  scene.add(boardGroup);

  const rectTableGroup = new THREE.Group();
  boardGroup.add(rectTableGroup);

  const polygonTableGroup = new THREE.Group();
  boardGroup.add(polygonTableGroup);

  const boardWidth = 18.76;
  const boardDepth = 18.76;

  const boardSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(boardWidth, boardDepth),
    new THREE.MeshBasicMaterial({
      map: createBrushedMetalTexture()
    })
  );
  boardSurface.rotation.x = -Math.PI / 2;
  boardSurface.position.y = 0.01;
  rectTableGroup.add(boardSurface);

  // 2. GESCHLOSSENER METALL-RAND (4 WÄNDE + ECKSTÜCKE + ZIERLEISTE)
  const railThickness = 0.72;
  const railHeight = 0.62;

  const outerWallMat = new THREE.MeshBasicMaterial({ color: "#323f54" });
  const innerWallMat = new THREE.MeshBasicMaterial({ color: "#0a0f1a" });
  const grooveTrimMat = new THREE.MeshBasicMaterial({ color: "#111929" });
  const topCapMat = new THREE.MeshBasicMaterial({ color: "#4e6282" });
  const cornerCapMat = new THREE.MeshBasicMaterial({ color: "#62799e" });

const woodTex = createRealisticWoodTexture();
woodTex.repeat.set(2, 1);

const cozyRailMat = new THREE.MeshBasicMaterial({
  map: woodTex,
  color: 0xffffff
});

  function createHighWall(w, d, x, z, innerFaceAxis) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, railHeight, d), cozyRailMat);
    wall.position.set(x, railHeight / 2, z);
    rectTableGroup.add(wall);

    const groove = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.015, 0.025, d + 0.015),
      grooveTrimMat
    );
    groove.position.set(x, railHeight - 0.035, z);
    rectTableGroup.add(groove);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.025, 0.03, d + 0.025),
      cozyRailMat
    );
    cap.position.set(x, railHeight + 0.015, z);
    rectTableGroup.add(cap);

    if (innerFaceAxis === "z+") {
      const innerPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(w - 0.08, railHeight - 0.06),
        innerWallMat
      );
      innerPanel.position.set(x, railHeight / 2, z + d / 2 + 0.002);
     rectTableGroup.add(innerPanel);
    } else if (innerFaceAxis === "z-") {
      const innerPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(w - 0.08, railHeight - 0.06),
        innerWallMat
      );
      innerPanel.rotation.y = Math.PI;
      innerPanel.position.set(x, railHeight / 2, z - d / 2 - 0.002);
     rectTableGroup.add(innerPanel);
    } else if (innerFaceAxis === "x+") {
      const innerPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(d - 0.08, railHeight - 0.06),
        innerWallMat
      );
      innerPanel.rotation.y = Math.PI / 2;
      innerPanel.position.set(x + w / 2 + 0.002, railHeight / 2, z);
      rectTableGroup.add(innerPanel);
    } else if (innerFaceAxis === "x-") {
      const innerPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(d - 0.08, railHeight - 0.06),
        innerWallMat
      );
      innerPanel.rotation.y = -Math.PI / 2;
      innerPanel.position.set(x - w / 2 - 0.002, railHeight / 2, z);
     rectTableGroup.add(innerPanel);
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
    boardWidth + railThickness * 2,
    railThickness,
    0,
    boardDepth / 2 + railThickness / 2,
    "z-"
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

  const cornerSize = railThickness + 0.04;
  const cornerX = boardWidth / 2 + railThickness / 2;
  const cornerZ = boardDepth / 2 + railThickness / 2;
  const cornerCoords = [
    [-cornerX, -cornerZ],
    [cornerX, -cornerZ],
    [-cornerX, cornerZ],
    [cornerX, cornerZ]
  ];

  for (const [cx, cz] of cornerCoords) {
    const cornerBlock = new THREE.Mesh(
      new THREE.BoxGeometry(cornerSize, railHeight + 0.035, cornerSize),
      cozyRailMat
    );
    cornerBlock.position.set(cx, (railHeight + 0.035) / 2, cz);
    rectTableGroup.add(cornerBlock);

    const cornerTop = new THREE.Mesh(
      new THREE.BoxGeometry(cornerSize + 0.02, 0.035, cornerSize + 0.02),
      cozyRailMat
    );
    cornerTop.position.set(cx, railHeight + 0.045, cz);
    rectTableGroup.add(cornerTop);
  }

  // 3. MITTEL-RING: RÄUMLICHE METALLKANTE + SCHARFER LICHTRING + PLATEAU
  const centerRingGroup = new THREE.Group();
  centerRingGroup.scale.set(1.15, 1, 0.88);
  centerRingGroup.position.set(0, 0.015, 0);
  boardGroup.add(centerRingGroup);

  const metalRingTex = createBrushedRingTexture();

  const centerPlateau = new THREE.Mesh(
    new THREE.CylinderGeometry(1.46, 1.5, 0.08, 96, 1, false),
    new THREE.MeshBasicMaterial({
      map: metalRingTex,
      color: new THREE.Color("#7d95b8"),
      side: THREE.DoubleSide
    })
  );
  centerPlateau.position.y = 0.04;
  centerRingGroup.add(centerPlateau);

  const metalLipMesh = new THREE.Mesh(
    new THREE.TorusGeometry(1.5, 0.068, 28, 112),
    new THREE.MeshBasicMaterial({
      map: metalRingTex
    })
  );
  metalLipMesh.rotation.x = Math.PI / 2;
  metalLipMesh.scale.set(1, 1, 1.35);
  metalLipMesh.position.y = 0.082;
  centerRingGroup.add(metalLipMesh);

  const topSmallGlowRing = new THREE.Mesh(
    new THREE.RingGeometry(1.45, 1.54, 96),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#7dd3fc").multiplyScalar(1.55),
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  topSmallGlowRing.rotation.x = -Math.PI / 2;
  topSmallGlowRing.position.y = 0.148;
  centerRingGroup.add(topSmallGlowRing);

  const outerShadowGroove = new THREE.Mesh(
    new THREE.RingGeometry(1.86, 2.12, 112),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#070c17"),
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  outerShadowGroove.rotation.x = -Math.PI / 2;
  outerShadowGroove.position.y = 0.012;
  centerRingGroup.add(outerShadowGroove);

  const outerMetalBezel = new THREE.Mesh(
    new THREE.TorusGeometry(1.98, 0.055, 24, 112),
    new THREE.MeshBasicMaterial({
      map: metalRingTex,
      color: new THREE.Color("#b6cce8")
    })
  );
  outerMetalBezel.rotation.x = Math.PI / 2;
  outerMetalBezel.scale.set(1, 1, 3.2);
  outerMetalBezel.position.y = 0.028;
  centerRingGroup.add(outerMetalBezel);

  const recessedGlowRing = new THREE.Mesh(
    new THREE.RingGeometry(1.91, 2.04, 112),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color("#38bdf8").multiplyScalar(1.6),
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  recessedGlowRing.rotation.x = -Math.PI / 2;
  recessedGlowRing.position.y = 0.022;
  centerRingGroup.add(recessedGlowRing);

 // 4. EQUALIZER-SEGMENTE IN DER INNENWAND (FÜR RECHTECK UND POLYGON)
  const eqColumns = [];
  const activeEqColumns = [];
  const segmentsPerColumn = 5;
  const segGeo = new THREE.BoxGeometry(0.52, 0.055, 0.03);

  const paletteConfig = [
    { hex: "#ff2e9f", boost: 2.5 },
    { hex: "#18d2ff", boost: 1.75 },
    { hex: "#39ff88", boost: 1.2 },
    { hex: "#c05cff", boost: 2.25 }
  ];
  const activeColorsBoosted = paletteConfig.map((cfg) =>
    new THREE.Color(cfg.hex).multiplyScalar(cfg.boost)
  );
  const offColor = new THREE.Color("#1d283d");

  const metalGlowTex = createRadialTexture(
    "rgba(255, 255, 255, 0.72)",
    "rgba(190, 230, 255, 0.25)",
    "rgba(20, 60, 140, 0.0)"
  );

  function buildAlternatingColorIndices(count, seedOffset = 0) {
    const runLengths = [6, 2, 5, 3, 6, 2, 4, 5, 2, 6];
    const indices = [];
    let colorIdx = seedOffset % paletteConfig.length;
    let runPos = seedOffset % runLengths.length;
    let remainingInRun = runLengths[runPos];

    for (let i = 0; i < count; i++) {
      indices.push(colorIdx);
      remainingInRun--;
      if (remainingInRun <= 0) {
        colorIdx = (colorIdx + 1) % paletteConfig.length;
        runPos = (runPos + 1) % runLengths.length;
        remainingInRun = runLengths[runPos];
      }
    }
    return indices;
  }

  function addEqualizerAlongSegment(
    targetGroup,
    targetList,
    startX,
    startZ,
    endX,
    endZ,
    count,
    inwardNormalX,
    inwardNormalZ,
    seedOffset = 0
  ) {
    const colorIndices = buildAlternatingColorIndices(count, seedOffset);
    const yaw = Math.atan2(inwardNormalX, inwardNormalZ);

    for (let c = 0; c < count; c++) {
      const t = count === 1 ? 0.5 : c / (count - 1);
      const baseX = THREE.MathUtils.lerp(startX, endX, t);
      const baseZ = THREE.MathUtils.lerp(startZ, endZ, t);

      const colorIdx = colorIndices[c];
      const activeColorBoosted = activeColorsBoosted[colorIdx];
      const spillColor = new THREE.Color(paletteConfig[colorIdx].hex);
      const cells = [];

      for (let s = 0; s < segmentsPerColumn; s++) {
        const mat = new THREE.MeshBasicMaterial({
          color: offColor.clone()
        });
        const cell = new THREE.Mesh(segGeo, mat);
        const y = 0.11 + s * 0.095;

        cell.position.set(
          baseX + inwardNormalX * 0.025,
          y,
          baseZ + inwardNormalZ * 0.025
        );
        cell.rotation.y = yaw;

        targetGroup.add(cell);
        cells.push(cell);
      }

      const spillMat = new THREE.MeshBasicMaterial({
        map: metalGlowTex,
        color: spillColor,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.35), spillMat);
      spill.rotation.x = -Math.PI / 2;
      spill.position.set(
        baseX + inwardNormalX * 0.44,
        0.022,
        baseZ + inwardNormalZ * 0.44
      );

      targetGroup.add(spill);

      targetList.push({
        cells,
        spillMat,
        activeColorBoosted,
        phase: c * 0.48 + seedOffset,
        speed: 2.3 + (c % 4) * 0.35,
        currentLevel: 0.5
      });
    }
  }

 function buildRectEqualizers() {
    eqColumns.length = 0;
    const eqCount = 28;
    const step = 0.67; // 0.52 Segmentbreite + 0.15 Luftspalt
    const halfSpan = ((eqCount - 1) * step) / 2; // 9.045

    // Rückwand (-Z)
    addEqualizerAlongSegment(rectTableGroup, eqColumns, -halfSpan, -boardDepth / 2, halfSpan, -boardDepth / 2, eqCount, 0, 1, 0);
    // Linke Wand (-X)
    addEqualizerAlongSegment(rectTableGroup, eqColumns, -boardWidth / 2, -halfSpan, -boardWidth / 2, halfSpan, eqCount, 1, 0, 2);
    // Rechte Wand (+X)
    addEqualizerAlongSegment(rectTableGroup, eqColumns, boardWidth / 2, -halfSpan, boardWidth / 2, halfSpan, eqCount, -1, 0, 5);
    // Vorderwand (+Z)
    addEqualizerAlongSegment(rectTableGroup, eqColumns, -halfSpan, boardDepth / 2, halfSpan, boardDepth / 2, eqCount, 0, -1, 7);
  }

  buildRectEqualizers();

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

  // 6. DYNAMISCHE 3D-KARTEN OHNE SLOTS (FLÜSSIGES UMSORTIEREN PER KEY)
  const tableCardsGroup = new THREE.Group();
  boardGroup.add(tableCardsGroup);

  const cardWidth = 1.24;
  const cardHeight = 0.05;
  const cardDepth = 1.24;
  const cardGap = 0.26;
  const cardRowZ = 3.65;
  const baseCardY = 0.055;

  const cardColors = ["#f3c7d7", "#c8d8f4", "#c8e7d0", "#f4dfaa", "#d9c9f1"];
  const cardMapByKey = new Map();
  let activeCardEntries = [];
  let revealTimer = null;

  function createCardCanvasTexture(card = {}, forceRevealed = false) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    const isHidden = Boolean(card.hidden) && !forceRevealed;
    const colorHex = card.colorHex || cardColors[(card.colorIndex || 0) % cardColors.length];

    if (isHidden) {
      ctx.fillStyle = "#121722";
      ctx.fillRect(0, 0, 512, 512);

      const cx = 256;
      const cy = 256;
      const ringColors = ["#ff2e9f", "#18d2ff", "#39ff88", "#c05cff"];
      ringColors.forEach((col, idx) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(cx, cy, 78 + idx * 34, 0, Math.PI * 2);
        ctx.stroke();
      });

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(216, 216, 80, 80);
      ctx.fillStyle = "#121722";
      ctx.font = "bold 24px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("?", 256, 265);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 512, 512);
      grad.addColorStop(0, colorHex);
      grad.addColorStop(1, "#252f45");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);

      ctx.fillStyle = "#141b29";
      ctx.textAlign = "center";

      if (card.artist) {
        ctx.font = "bold 30px Arial, sans-serif";
        ctx.fillText(String(card.artist), 256, 98, 456);
      }
      if (card.year !== undefined && card.year !== null && card.year !== "") {
        ctx.font = "bold 98px Arial, sans-serif";
        ctx.fillText(String(card.year), 256, 286, 456);
      }
      if (card.title) {
        ctx.font = "bold 26px Arial, sans-serif";
        ctx.fillText(String(card.title), 256, 418, 456);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  function computeRowPosition(index, count) {
    const safeCount = Math.max(count, 1);
    const totalW = safeCount * cardWidth + (safeCount - 1) * cardGap;
    const startX = -totalW / 2 + cardWidth / 2;
    return {
      x: startX + index * (cardWidth + cardGap),
      y: baseCardY,
      z: cardRowZ
    };
  }

 function getCardKey(card, fallbackIdx) {
    if (card?.hidden) return "active-hidden-card";
    if (card?.id !== undefined && card?.id !== null) return `song-${String(card.id)}`;
    if (card?.title || card?.year) return `song-${String(card?.title || "")}-${String(card?.year || "")}`;
    return `card-${fallbackIdx}`;
  }

  function syncCardMeshes(cards = [], activeIndex = -1) {
    if (revealTimer) {
      clearTimeout(revealTimer);
      revealTimer = null;
    }

    const nextKeys = new Set();
    const orderedEntries = [];

    for (let i = 0; i < cards.length; i++) {
      const cardData = cards[i] || {};
      const key = getCardKey(cardData, i);
      nextKeys.add(key);

      const rowPos = computeRowPosition(i, cards.length);
      let entry = cardMapByKey.get(key);

      if (!entry) {
        const mat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(cardWidth, cardHeight, cardDepth),
          mat
        );
        mesh.position.set(rowPos.x, rowPos.y + 0.35, rowPos.z);
        tableCardsGroup.add(mesh);

        entry = {
          key,
          mesh,
          mat,
          signature: "",
          targetPos: new THREE.Vector3(rowPos.x, rowPos.y, rowPos.z),
          targetRotX: 0,
          targetRotY: 0,
          targetScale: 1,
          isInspecting: false
        };
        cardMapByKey.set(key, entry);
      }

      const nextSig = `${Boolean(cardData.hidden)}|${cardData.artist || ""}|${cardData.year || ""}|${cardData.title || ""}|${cardData.colorIndex ?? 0}`;
      if (entry.signature !== nextSig) {
        if (entry.mat.map) entry.mat.map.dispose();
        entry.mat.map = createCardCanvasTexture(cardData, false);
        entry.mat.needsUpdate = true;
        entry.signature = nextSig;
      }

      entry.isInspecting = false;
      const isActive = i === activeIndex;
      entry.targetPos.set(
        rowPos.x,
        isActive ? baseCardY + 0.14 : rowPos.y,
        rowPos.z
      );
      entry.targetRotX = 0;
      entry.targetRotY = 0;
      entry.targetScale = isActive ? 1.05 : 1.0;

      orderedEntries.push(entry);
    }

    for (const [key, entry] of cardMapByKey.entries()) {
      if (!nextKeys.has(key)) {
        tableCardsGroup.remove(entry.mesh);
        if (entry.mat.map) entry.mat.map.dispose();
        entry.mat.dispose();
        cardMapByKey.delete(key);
      }
    }

    activeCardEntries = orderedEntries;
  }

  window.setBoardCards = function (cards = [], activeIndex = -1) {
    syncCardMeshes(cards, activeIndex);
  };

  window.revealBoardCard = function (cardIndex, updatedCardData = null, holdMs = 2200) {
    const entry = activeCardEntries[cardIndex];
    if (!entry) return;

    if (revealTimer) {
      clearTimeout(revealTimer);
      revealTimer = null;
    }

    if (updatedCardData) {
      if (entry.mat.map) entry.mat.map.dispose();
      entry.mat.map = createCardCanvasTexture(updatedCardData, true);
      entry.mat.needsUpdate = true;
      entry.signature = `revealed|${updatedCardData.artist || ""}|${updatedCardData.year || ""}|${updatedCardData.title || ""}`;
    }

    const returnPos = entry.targetPos.clone();
    returnPos.y = baseCardY;

    entry.isInspecting = true;
    entry.targetPos.set(0, 2.25, 4.35);
    entry.targetRotX = -0.52;
    entry.targetRotY = 0;
    entry.targetScale = 1.65;

    revealTimer = setTimeout(() => {
      entry.isInspecting = false;
      entry.targetPos.copy(returnPos);
      entry.targetRotX = 0;
      entry.targetRotY = 0;
      entry.targetScale = 1.0;
    }, holdMs);
  };
  
  
let currentSides = 4;
  let cameraTargetPos = new THREE.Vector3(0, 9.2, 13.8);
  let cameraLookTarget = new THREE.Vector3(0, 0.0, 0.6);
  const cameraCurrentLook = new THREE.Vector3(0, 0.0, 0.6);
  let targetCameraAngle = 0;
  let currentCameraAngle = 0;
  let cameraAngleInitialized = false;

  const polygonWallMat = new THREE.MeshBasicMaterial({ color: "#323f54" });
  const polygonCapMat = new THREE.MeshBasicMaterial({ color: "#4e6282" });
  const polygonInnerMat = new THREE.MeshBasicMaterial({ color: "#0a0f1a" });

  function clearPolygonGroup() {
    activeEqColumns.length = 0;
    while (polygonTableGroup.children.length > 0) {
      const child = polygonTableGroup.children[0];
      polygonTableGroup.remove(child);
      if (child.geometry) child.geometry.dispose();
    }
  }

  function buildPolygonTable(sides) {
    clearPolygonGroup();

   const radius = Math.max(9.6, 7.2 + sides * 0.65);
    const edgeLen = 2 * radius * Math.sin(Math.PI / sides);
    const apothem = radius * Math.cos(Math.PI / sides);

    function createPolygonFloorGeometry(polyApothem, polySides, tileSpan = 18.76) {
      // Ecken liegen genau auf dem Schnittpunkt der benachbarten Wände (Radius = polyApothem / cos(pi / sides))
      const cornerRadius = polyApothem / Math.cos(Math.PI / polySides);
      const pos = [0, 0, 0];
      const uvs = [0.5, 0.5];
      const idx = [];

      for (let i = 0; i < polySides; i++) {
        // Wände liegen bei theta = (s * 2pi) / sides + pi / sides, Ecken liegen genau dazwischen bei (i * 2pi) / sides
        const angle = (i * Math.PI * 2) / polySides;
        const x = Math.sin(angle) * cornerRadius;
        const z = Math.cos(angle) * cornerRadius;
        pos.push(x, 0, z);
        uvs.push(0.5 + x / tileSpan, 0.5 - z / tileSpan);
      }

      for (let i = 0; i < polySides; i++) {
        const b = 1 + i;
        const c = 1 + ((i + 1) % polySides);
        idx.push(0, b, c);
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    }

    const metalTex = createBrushedMetalTexture();
    metalTex.wrapS = THREE.RepeatWrapping;
    metalTex.wrapT = THREE.RepeatWrapping;

    const surfaceGeo = createPolygonFloorGeometry(apothem, sides, boardWidth);
    const surfaceMat = new THREE.MeshBasicMaterial({
      map: metalTex,
      color: 0xffffff,
      side: THREE.DoubleSide
    });

    
    const surfaceMesh = new THREE.Mesh(surfaceGeo, surfaceMat);
    surfaceMesh.position.y = 0.012;
    surfaceMesh.renderOrder = 2;
    polygonTableGroup.add(surfaceMesh);

    for (let s = 0; s < sides; s++) {
      const theta = (s * Math.PI * 2) / sides + Math.PI / sides;
      const dirX = Math.sin(theta);
      const dirZ = Math.cos(theta);

      const wx = dirX * (apothem + railThickness / 2);
      const wz = dirZ * (apothem + railThickness / 2);

      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(edgeLen + railThickness * 0.65, railHeight, railThickness),
        cozyRailMat
      );
      wall.position.set(wx, railHeight / 2, wz);
      wall.rotation.y = theta;
      polygonTableGroup.add(wall);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(edgeLen + railThickness * 0.68, 0.03, railThickness + 0.025),
        cozyRailMat
      );
      cap.position.set(wx, railHeight + 0.015, wz);
      cap.rotation.y = theta;
      polygonTableGroup.add(cap);

      const innerPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.max(1, edgeLen - 0.16), railHeight - 0.06),
        polygonInnerMat
      );
      innerPanel.position.set(
        dirX * (apothem - 0.003),
        railHeight / 2,
        dirZ * (apothem - 0.003)
      );
      innerPanel.rotation.y = theta + Math.PI;
      polygonTableGroup.add(innerPanel);

      const tanX = Math.cos(theta);
      const tanZ = -Math.sin(theta);
      const halfSpan = Math.max(0.5, (edgeLen - 1.2) / 2);
      const centerWallX = dirX * apothem;
      const centerWallZ = dirZ * apothem;

      const eqCount = Math.max(4, Math.floor((edgeLen - 1.0) / 0.72));
      addEqualizerAlongSegment(
        polygonTableGroup,
        activeEqColumns,
        centerWallX - tanX * halfSpan,
        centerWallZ - tanZ * halfSpan,
        centerWallX + tanX * halfSpan,
        centerWallZ + tanZ * halfSpan,
        eqCount,
        -dirX,
        -dirZ,
        s
      );
    }
  }

  function applyTableShape(playerCount) {
    const safeCount = Math.max(1, Number(playerCount) || 1);
    const desiredSides = safeCount > 4 ? safeCount : 4;

    if (desiredSides <= 4) {
      rectTableGroup.visible = true;
      polygonTableGroup.visible = false;
      currentSides = 4;
      return;
    }

    rectTableGroup.visible = false;
    polygonTableGroup.visible = true;

    if (currentSides !== desiredSides) {
      currentSides = desiredSides;
      buildPolygonTable(desiredSides);
    }
  }
    window.setBoardTurnState = function ({ playerCount = 1, activePlayerIndex = 0 } = {}) {
    const count = Math.max(1, Number(playerCount) || 1);
    const idx = (((Number(activePlayerIndex) || 0) % count) + count) % count;

    applyTableShape(count);

    const radius = count > 4 ? Math.max(9.6, 7.2 + count * 0.65) : 7.5;
    const apothem = count > 4 ? radius * Math.cos(Math.PI / count) : 6.2;

    const sideIndex = idx % Math.max(count, 4);

    // <= 4 Spieler: Start bei 0 (+Z), dann gleichmäßig auf count verteilt im Uhrzeigersinn
    // >= 5 Spieler: Mitte der flachen Wandseite, im Uhrzeigersinn weitergeschaltet
   let desiredAngle;
    if (count > 4) {
      const baseAngle = Math.PI / count;
      const stepAngle = (Math.PI * 2) / count;
      desiredAngle = baseAngle - sideIndex * stepAngle;
    } else if (count === 2) {
      // 2 Spieler gegenüber: 0° und 180°
      desiredAngle = idx === 0 ? 0 : -Math.PI;
    } else {
      // 1, 3 oder 4 Spieler auf dem 4er-Tisch: 90°-Schritte im Uhrzeigersinn (3 Spieler = 3 von 4 Seiten)
      desiredAngle = -(idx * (Math.PI / 2));
    }

    if (!cameraAngleInitialized) {
      currentCameraAngle = desiredAngle;
      targetCameraAngle = desiredAngle;
      cameraAngleInitialized = true;
    } else {
      // Immer im Uhrzeigersinn (negative Winkelrichtung) auf desiredAngle laufen
      const twoPi = Math.PI * 2;
      let deltaCW = (((desiredAngle - currentCameraAngle) % twoPi) + twoPi) % twoPi;
      if (deltaCW > 0.0001) {
        deltaCW -= twoPi;
      }
      targetCameraAngle = currentCameraAngle + deltaCW;
    }

    const camDistance = count > 4 ? apothem + 6.4 : 13.8;
    const camHeight = count > 4 ? Math.min(13.5, 9.2 + (count - 4) * 0.55) : 9.2;

    cameraTargetPos.set(
      Math.sin(targetCameraAngle) * camDistance,
      camHeight,
      Math.cos(targetCameraAngle) * camDistance
    );

    cameraLookTarget.set(
      -Math.sin(targetCameraAngle) * 0.8,
      0.0,
      -Math.cos(targetCameraAngle) * 0.8
    );
    };
  
  // 5. ANIMATION LOOP
  const clock = new THREE.Clock();

  function animate() {
    currentAnimFrameId = requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.1);
    const time = clock.getElapsedTime();

    recessedGlowRing.scale.set(1, 1, 1);

    let hasLiveAudio = false;
    if (analyser && freqData) {
      analyser.getByteFrequencyData(freqData);
      hasLiveAudio = true;
    }
    const hasExternal =
      externalAudioLevels && performance.now() - lastExternalUpdate < 1500;

    const columnsToAnimate = polygonTableGroup.visible ? activeEqColumns : eqColumns;

    for (let i = 0; i < columnsToAnimate.length; i++) {
      const col = columnsToAnimate[i];
      let targetLevel = 0.5;

      if (hasLiveAudio) {
        const binIdx = Math.min(
          Math.floor((i / Math.max(1, columnsToAnimate.length)) * freqData.length * 0.75),
          freqData.length - 1
        );
        targetLevel = Math.max(0.25, freqData[binIdx] / 255);
      } else if (hasExternal) {
        const idx = Math.floor((i / Math.max(1, columnsToAnimate.length)) * externalAudioLevels.length);
        targetLevel = THREE.MathUtils.clamp(
          Number(externalAudioLevels[idx]) || 0.25,
          0.25,
          1
        );
      } else {
        const beat = 0.5 + 0.5 * Math.sin(time * col.speed + col.phase);
        const pulseMod = 0.5 + 0.5 * Math.sin(time * 1.4 + i * 0.25);
        targetLevel = THREE.MathUtils.clamp(0.25 + beat * (0.45 + 0.3 * pulseMod), 0.25, 1);
      }

      col.currentLevel = THREE.MathUtils.lerp(col.currentLevel, targetLevel, delta * 14);
      const activeCount = Math.max(
        2,
        Math.round(col.currentLevel * segmentsPerColumn)
      );

      for (let s = 0; s < col.cells.length; s++) {
        const cellMat = col.cells[s].material;
        if (s < activeCount) {
          cellMat.color.copy(col.activeColorBoosted);
        } else {
          cellMat.color.copy(offColor);
        }
      }

      col.spillMat.opacity = 0.1 + col.currentLevel * 0.28;
    }

     for (let i = 0; i < activeCardEntries.length; i++) {
      const entry = activeCardEntries[i];
      const moveFactor = 1 - Math.exp(-delta * 3.2);
      entry.mesh.position.x = THREE.MathUtils.lerp(entry.mesh.position.x, entry.targetPos.x, moveFactor);
      entry.mesh.position.y = THREE.MathUtils.lerp(entry.mesh.position.y, entry.targetPos.y, moveFactor);
      entry.mesh.position.z = THREE.MathUtils.lerp(entry.mesh.position.z, entry.targetPos.z, moveFactor);
      entry.mesh.rotation.x = THREE.MathUtils.lerp(entry.mesh.rotation.x, entry.targetRotX, moveFactor);
      entry.mesh.rotation.y = THREE.MathUtils.lerp(entry.mesh.rotation.y, entry.targetRotY, moveFactor);

      const nextScale = THREE.MathUtils.lerp(entry.mesh.scale.x, entry.targetScale, moveFactor);
      entry.mesh.scale.set(nextScale, nextScale, nextScale);
    }

   const camFactor = 1 - Math.exp(-delta * 3.0);
    const camDistanceActive = Math.hypot(cameraTargetPos.x, cameraTargetPos.z) || 13.8;
    currentCameraAngle += (targetCameraAngle - currentCameraAngle) * camFactor;

    camera.position.x = Math.sin(currentCameraAngle) * camDistanceActive;
    camera.position.z = Math.cos(currentCameraAngle) * camDistanceActive;
    camera.position.y += (cameraTargetPos.y - camera.position.y) * camFactor;

    cameraCurrentLook.lerp(cameraLookTarget, camFactor);
    camera.lookAt(cameraCurrentLook);
    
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

  container._boardInstance = {
    isConnected: () => container.isConnected && container.contains(renderer.domElement),
    resize: () => {
      if (currentResizeHandler) currentResizeHandler();
    }
  };
};
