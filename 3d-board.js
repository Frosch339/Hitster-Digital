import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { HorizontalBlurShader } from "three/examples/jsm/shaders/HorizontalBlurShader.js";
import { VerticalBlurShader } from "three/examples/jsm/shaders/VerticalBlurShader.js";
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

const ambientLight = new THREE.AmbientLight("#fff3e4", 0.65);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight("#ffe8cc", 1.25);
keyLight.position.set(10, 18, 12);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight("#b8d4ff", 0.45);
fillLight.position.set(-12, 10, -10);
scene.add(fillLight);
const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 180);
camera.position.set(0, 14.5, 20.5);
camera.lookAt(0, 0.0, 0.0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
 const targetPixelRatio = Math.min(Math.max(window.devicePixelRatio || 1, 2), 2.5);
  renderer.setPixelRatio(targetPixelRatio);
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
const hBlurPass = new ShaderPass(HorizontalBlurShader);
  const vBlurPass = new ShaderPass(VerticalBlurShader);
  hBlurPass.uniforms.h.value = 0;
  vBlurPass.uniforms.v.value = 0;
  hBlurPass.enabled = false;
  vBlurPass.enabled = false;
  composer.addPass(hBlurPass);
  composer.addPass(vBlurPass);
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
 
  function createRealisticWoodTexture() {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
  baseGrad.addColorStop(0.0, "#5c3820");
  baseGrad.addColorStop(0.5, "#75492b");
  baseGrad.addColorStop(1.0, "#4e2e19");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 900; i++) {
    const y = (i / 900) * size + (Math.random() - 0.5) * 5;
    const amp = 2.5 + Math.random() * 5;
    const freq = 0.003 + Math.random() * 0.003;
    const phase = Math.random() * Math.PI * 2;
    const isLight = Math.random() > 0.5;

    ctx.strokeStyle = isLight
      ? `rgba(245, 205, 160, ${0.02 + Math.random() * 0.035})`
      : `rgba(20, 10, 4, ${0.025 + Math.random() * 0.05})`;
    ctx.lineWidth = 0.7 + Math.random() * 1.2;

    ctx.beginPath();
    for (let x = 0; x <= size; x += 24) {
      const wy = y + Math.sin(x * freq + phase) * amp;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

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

  /// 2. DURCHGEHENDER ABGERUNDETER HOLZRAND (1-4 SPIELER)
const railThickness = 0.72;
const railHeight = 0.62;
const innerWallMat = new THREE.MeshBasicMaterial({ color: "#0a0f1a" });

const woodTex = createRealisticWoodTexture();
woodTex.repeat.set(0.22, 0.22);

const cozyRailMat = new THREE.MeshStandardMaterial({
  map: woodTex,
  roughness: 0.56,
  metalness: 0.05
});

function createRoundedRectFrameGeometry(innerW, innerD, thickness, height, radius) {
  const outerW = innerW + thickness * 2;
  const outerD = innerD + thickness * 2;
  const hw = outerW / 2;
  const hd = outerD / 2;
  const r = Math.min(radius, hw * 0.45, hd * 0.45);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const ihw = innerW / 2;
  const ihd = innerD / 2;
  const ir = Math.max(0.15, r - thickness * 0.5);
  const hole = new THREE.Path();
  hole.moveTo(-ihw + ir, -ihd);
  hole.lineTo(ihw - ir, -ihd);
  hole.quadraticCurveTo(ihw, -ihd, ihw, -ihd + ir);
  hole.lineTo(ihw, ihd - ir);
  hole.quadraticCurveTo(ihw, ihd, ihw - ir, ihd);
  hole.lineTo(-ihw + ir, ihd);
  hole.quadraticCurveTo(-ihw, ihd, -ihw, ihd - ir);
  hole.lineTo(-ihw, -ihd + ir);
  hole.quadraticCurveTo(-ihw, -ihd, -ihw + ir, -ihd);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 3,
    curveSegments: 24
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, height, 0);
  return geo;
}

const rectFrameGeo = createRoundedRectFrameGeometry(
  boardWidth,
  boardDepth,
  railThickness,
  railHeight,
  1.15
);
const rectFrameMesh = new THREE.Mesh(rectFrameGeo, cozyRailMat);
rectTableGroup.add(rectFrameMesh);

  // 3. MITTEL-RING: RÄUMLICHE METALLKANTE + SCHARFER LICHTRING + PLATEAU
  const centerRingGroup = new THREE.Group();
  centerRingGroup.scale.set(1.15, 1, 0.88);
  centerRingGroup.position.set(0, 0.015, 0);
  centerRingGroup.visible = false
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

  const cardWidth = 1.14;
  const cardHeight = 0.045;
  const cardDepth = 1.39;
  const cardGap = 0.14;
  const cardRowZ = 7.75;
  const baseCardY = 0.055;

  const cardColors = ["#ff2e9f", "#18d2ff", "#39ff88", "#c05cff", "#f59e0b"];
  const cardMapByKey = new Map();
  const loadedCoverImages = new Map();
  let activeCardEntries = [];
  let revealTimer = null;

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    const radius = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function createRoundedCardGeometry(w, d, h, radius = 0.14) {
    const hw = w / 2;
    const hd = d / 2;
    const r = Math.min(radius, hw * 0.4, hd * 0.4);

    const shape = new THREE.Shape();
    shape.moveTo(-hw + r, -hd);
    shape.lineTo(hw - r, -hd);
    shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
    shape.lineTo(hw, hd - r);
    shape.quadraticCurveTo(hw, hd, hw - r, hd);
    shape.lineTo(-hw + r, hd);
    shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
    shape.lineTo(-hw, -hd + r);
    shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: h,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.004,
      bevelSegments: 2,
      curveSegments: 32
    });
    geo.rotateX(Math.PI / 2);
    geo.translate(0, h, 0);

    // UVs auf 0..1 normieren, damit die Textur vollflächig und richtig herum auf der Karte liegt
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const u = THREE.MathUtils.clamp((x + hw) / w, 0, 1);
      const v = THREE.MathUtils.clamp(1 - (z + hd) / d, 0, 1);
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;

    return geo;
  }

  const sharedCardGeo = createRoundedCardGeometry(cardWidth, cardDepth, cardHeight, 0.14);

  function drawFallbackArtwork(ctx, x, y, size, accentHex, seedStr = "") {
    const artGrad = ctx.createLinearGradient(x, y, x + size, y + size);
    artGrad.addColorStop(0, "#1e293b");
    artGrad.addColorStop(0.5, "#0f172a");
    artGrad.addColorStop(1, accentHex);
    ctx.fillStyle = artGrad;
    ctx.fillRect(x, y, size, size);

    const cx = x + size / 2;
    const cy = y + size / 2;
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
    for (let i = 1; i <= 4; i++) {
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, i * 26, 0.2 * seedStr.length, Math.PI * 1.65);
      ctx.stroke();
    }
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

 function createCardCanvasTexture(card = {}, _forceRevealed = false, coverImg = null) {
    const w = 1024;
    const h = 1360;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    const accentHex = card.colorHex || cardColors[(card.colorIndex || 0) % cardColors.length];

    ctx.save();
    drawRoundedRectPath(ctx, 18, 18, w - 36, h - 36, 68);
    ctx.clip();

    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, "#1c2740");
    bgGrad.addColorStop(0.55, "#0f172a");
    bgGrad.addColorStop(1, "#070b14");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Kräftiger Farbstreifen oben
       ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Jahreszahl riesig und extrem kontrastreich oben
    if (card.year !== undefined && card.year !== null && card.year !== "") {
      ctx.fillStyle = "#ffffff";
      ctx.font = "italic 900 220px Arial, sans-serif";
      ctx.fillText(String(card.year), w / 2, 185, w - 80);
    }

    // Kompaktes Cover in der Mitte (lässt mehr Platz für große Texte)
    const artSize = 440;
    const artX = (w - artSize) / 2;
    const artY = 325;

    ctx.save();
    drawRoundedRectPath(ctx, artX, artY, artSize, artSize, 32);
    ctx.clip();

    if (coverImg) {
      ctx.drawImage(coverImg, artX, artY, artSize, artSize);
    } else {
      drawFallbackArtwork(
        ctx,
        artX,
        artY,
        artSize,
        accentHex,
        `${card.title || ""}${card.artist || ""}`
      );
    }
    ctx.restore();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
    ctx.lineWidth = 6;
    drawRoundedRectPath(ctx, artX, artY, artSize, artSize, 32);
    ctx.stroke();

    // Songtitel sehr groß unten
    if (card.title) {
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 92px Arial, sans-serif";
      ctx.fillText(String(card.title), w / 2, 915, w - 72);
    }

    // Interpret klar und gut lesbar darunter
    if (card.artist) {
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 74px Arial, sans-serif";
      ctx.fillText(String(card.artist), w / 2, 1055, w - 72);
    }

    ctx.restore();

   ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
    ctx.lineWidth = 14;
    drawRoundedRectPath(ctx, 8, 8, w - 16, h - 16, 74);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  function refreshCardTexture(entry, cardData, forceRevealed = false) {
    const coverUrl = cardData.coverUrl || "";
    let coverImg = null;

    if (coverUrl) {
      if (loadedCoverImages.has(coverUrl)) {
        coverImg = loadedCoverImages.get(coverUrl);
      } else {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          loadedCoverImages.set(coverUrl, img);
          if (entry && entry.mat && !entry.mat.disposed) {
            if (entry.mat.map) entry.mat.map.dispose();
            entry.mat.map = createCardCanvasTexture(cardData, forceRevealed, img);
            entry.mat.needsUpdate = true;
          }
        };
        img.src = coverUrl;
      }
    }

    if (entry.mat.map) entry.mat.map.dispose();
    entry.mat.map = createCardCanvasTexture(cardData, forceRevealed, coverImg);
    entry.mat.needsUpdate = true;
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

  function getSeatAngleAndEdge(seatIndex, playerCount, rowOffsetFromEdge) {
    const count = Math.max(1, Number(playerCount) || 1);
    const safeSeat = (((Number(seatIndex) || 0) % count) + count) % count;

    let wallAngle;
    if (count > 4) {
      wallAngle = Math.PI / count - safeSeat * ((Math.PI * 2) / count);
    } else if (count === 2) {
      wallAngle = safeSeat === 0 ? 0 : Math.PI;
    } else {
      // 1, 3 oder 4 Spieler: 0 = unten, 1 = links, 2 = oben, 3 = rechts
      wallAngle = -(safeSeat * (Math.PI / 2));
    }

    const currentRadius =
      count > 4 ? Math.max(9.6, 7.2 + count * 0.65) : 7.5;
    const currentApothem =
      count > 4 ? currentRadius * Math.cos(Math.PI / count) : 6.2;
    const halfBoard = Math.max(boardWidth, boardDepth) / 2;

    const edgeDistance =
      count > 4
        ? Math.max(3.5, currentApothem - rowOffsetFromEdge)
        : Math.max(3.5, halfBoard - rowOffsetFromEdge);

    const outX = Math.sin(wallAngle);
    const outZ = Math.cos(wallAngle);
    const rightX = Math.cos(wallAngle);
    const rightZ = -Math.sin(wallAngle);
    const rotY = Math.atan2(outX, outZ);

    return { outX, outZ, rightX, rightZ, edgeDistance, rotY };
  }

  function syncCardMeshes(cards = [], activeIndex = -1, playerCount = 4) {
    if (revealTimer) {
      clearTimeout(revealTimer);
      revealTimer = null;
    }

    const count = Math.max(1, Number(playerCount) || 1);
    const groupedBySeat = new Map();

    for (let i = 0; i < cards.length; i++) {
      const cardData = cards[i] || {};
      const rawSeat = cardData.playerIndex ?? cardData.sideIndex ?? (i % count);
      const seatIndex = (((Number(rawSeat) || 0) % count) + count) % count;

      if (!groupedBySeat.has(seatIndex)) {
        groupedBySeat.set(seatIndex, []);
      }
      groupedBySeat.get(seatIndex).push({ cardData, globalIndex: i });
    }

    const nextKeys = new Set();
    const orderedEntries = [];
    const rowOffsetFromEdge = Math.max(2.6, Math.max(boardWidth, boardDepth) / 2 - cardRowZ);

    for (const [seatIndex, seatCards] of groupedBySeat.entries()) {
      const totalInRow = seatCards.length;
      const span = Math.max(0, totalInRow - 1) * (cardWidth + cardGap);
      const seatGeom = getSeatAngleAndEdge(seatIndex, count, rowOffsetFromEdge);

      for (let idxInRow = 0; idxInRow < totalInRow; idxInRow++) {
        const { cardData, globalIndex } = seatCards[idxInRow];
        const key = getCardKey(cardData, globalIndex);
        nextKeys.add(key);

        const along = -span / 2 + idxInRow * (cardWidth + cardGap);
        const posX = seatGeom.outX * seatGeom.edgeDistance + seatGeom.rightX * along;
        const posZ = seatGeom.outZ * seatGeom.edgeDistance + seatGeom.rightZ * along;
        const isActive = globalIndex === activeIndex;
        const posY = isActive ? baseCardY + 0.14 : baseCardY;

        let entry = cardMapByKey.get(key);

        if (!entry) {
          const mat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
          const mesh = new THREE.Mesh(sharedCardGeo, mat);
          mesh.position.set(posX, posY + 0.35, posZ);
          mesh.rotation.y = seatGeom.rotY;
          tableCardsGroup.add(mesh);

          entry = {
            key,
            mesh,
            mat,
            signature: "",
            targetPos: new THREE.Vector3(posX, posY, posZ),
            targetRotX: 0,
            targetRotY: seatGeom.rotY,
            targetScale: 1,
            isInspecting: false
          };
          cardMapByKey.set(key, entry);
        }

        
        entry.cardData = cardData;
        entry.handIdx = idxInRow;
        entry.handTotal = totalInRow;
       

        const nextSig = `${cardData.artist || ""}|${cardData.year || ""}|${cardData.title || ""}|${cardData.colorIndex ?? 0}|${cardData.coverUrl || ""}`;
        if (entry.signature !== nextSig) {
          refreshCardTexture(entry, cardData, false);
          entry.signature = nextSig;
        }

        entry.isInspecting = false;
        entry.targetPos.set(posX, posY, posZ);
        entry.targetRotX = 0;
        entry.targetRotY = seatGeom.rotY;
        entry.targetScale = isActive ? 1.05 : 1.0;

        orderedEntries[globalIndex] = entry;
      }
    }

    for (const [key, entry] of cardMapByKey.entries()) {
      if (!nextKeys.has(key)) {
        tableCardsGroup.remove(entry.mesh);
        if (entry.mat.map) entry.mat.map.dispose();
        entry.mat.dispose();
        cardMapByKey.delete(key);
      }
    }

    activeCardEntries = orderedEntries.filter(Boolean);
  }

  let guessCardFlyTarget = null;
  let pedestalTargetY = -0.35;

  window.dealCardFromCenter = function (
    cardData = {},
    targetPlayerIndex = 0,
    openFocusWithTimeline = true
  ) {
    const count = Math.max(1, currentPlayerCount);
    const idx = (((Number(targetPlayerIndex) || 0) % count) + count) % count;
    const seatGeom = getSeatAngleAndEdge(idx, count, 2.8);

    if (typeof centerPedestalGroup !== "undefined") {
      centerPedestalGroup.rotation.y = seatGeom.rotY;
    }

    currentGuessCard = { ...cardData, playerIndex: idx, sideIndex: idx };
    guessCardRevealed = false;
    guessCardMesh.visible = true;
    guessCardMesh.position.set(0, 0.48, 0);
    guessCardMesh.rotation.set(0, seatGeom.rotY, 0);
    guessCardMesh.scale.setScalar(0.95);

    const flyDist = Math.min(seatGeom.edgeDistance || 3.4, 3.8);
    guessCardFlyTarget = {
      x: seatGeom.outX * flyDist,
      y: 0.22,
      z: seatGeom.outZ * flyDist,
      rotY: seatGeom.rotY
    };

    if (guessCardMat.map) guessCardMat.map.dispose();
    guessCardMat.map = createCardCanvasTexture(cardData, false, null);
    guessCardMat.opacity = 1;
    guessCardMat.needsUpdate = true;

    if (openFocusWithTimeline) {
      currentActivePlayerIndex = idx;
      handFocusEnabled = true;
    }
  };

  let isDealingStartCards = false;

  window.dealStartingCardsFromCenter = function (cardsList = [], playerCount = 1, onComplete = null) {
    if (isDealingStartCards) {
      return;
    }

    const count = Math.max(1, Number(playerCount) || 1);
    const rawQueue = Array.isArray(cardsList) ? [...cardsList] : [];
    const queue = rawQueue;
    isDealingStartCards = true;

    // Zu Beginn noch keine fertigen Handkarten anzeigen, bis sie nacheinander verteilt werden
    if (typeof window.setBoardCards === "function") {
      window.setBoardCards([], -1, count);
    }

    pedestalTargetY = 0.25;
    if (typeof setPedestalFlapOpen === "function") {
      setPedestalFlapOpen(false);
    }

    if (queue.length === 0) {
      if (typeof onComplete === "function") onComplete();
      return;
    }

    const dealtCards = [];
    let step = 0;

    function waitUntilPedestalReady(callback) {
      const startTime = performance.now();
      function check() {
        const currentY =
          typeof centerPedestalGroup !== "undefined" ? centerPedestalGroup.position.y : pedestalTargetY;
        const reachedTop = Math.abs(pedestalTargetY - currentY) < 0.03;
        const timedOut = performance.now() - startTime > 3200;
        if (reachedTop || timedOut) {
          callback();
        } else {
          requestAnimationFrame(check);
        }
      }
      requestAnimationFrame(check);
    }

   function dealNext() {
      if (step >= queue.length) {
        isDealingStartCards = false;
        guessCardMesh.visible = false;
        guessCardFlyTarget = null;
        pedestalTargetY = -0.35;
        if (typeof setPedestalFlapOpen === "function") {
          setPedestalFlapOpen(false);
        }
        if (typeof window.setBoardCards === "function") {
          window.setBoardCards(dealtCards, -1, count);
        }
        if (typeof onComplete === "function") onComplete();
        return;
      }

      const item = queue[step];
      const rawIdx = Number(item?.playerIndex ?? step);
      const targetIdx = (((rawIdx % count) + count) % count);
      const normalizedItem = { ...item, playerIndex: targetIdx, sideIndex: targetIdx };
      const seatGeom = getSeatAngleAndEdge(targetIdx, count, 2.8);

      if (typeof centerPedestalGroup !== "undefined") {
        centerPedestalGroup.rotation.y = seatGeom.rotY;
      }
      if (typeof setPedestalFlapOpen === "function") {
        setPedestalFlapOpen(true);
      }

      if (typeof window.dealCardFromCenter === "function") {
        window.dealCardFromCenter(normalizedItem, targetIdx, false);
      }

      const flyDist = Math.min(seatGeom.edgeDistance || 3.4, 3.8);
      guessCardFlyTarget = {
        x: seatGeom.outX * flyDist,
        y: 0.22,
        z: seatGeom.outZ * flyDist,
        rotY: seatGeom.rotY
      };
      handFocusEnabled = false;

      // Nach dem Flug die Karte in die dauerhafte Spielerreihe übernehmen
     dealtCards.push(normalizedItem);

      setTimeout(() => {
        guessCardMesh.visible = false;
        if (typeof setPedestalFlapOpen === "function") {
          setPedestalFlapOpen(false);
        }
      }, 750);

      step++;
      setTimeout(dealNext, 1150);
    }

    waitUntilPedestalReady(() => {
      setTimeout(dealNext, 250);
    });
    };
  window.setBoardCards = function (cards = [], activeIndex = -1, playerCount = 4) {
    syncCardMeshes(cards, activeIndex, playerCount);
  };
  window.dealRandomStartCards = function (playerCount = 4, cardsPerPlayer = 1) {
    const count = Math.max(1, Number(playerCount) || 4);
    const perPlayer = Math.max(1, Number(cardsPerPlayer) || 1);
    const pool = Array.isArray(window.songs) ? window.songs : [];

    if (!pool.length) {
      console.warn("window.songs ist leer oder nicht geladen.");
      return;
    }

    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const startCards = [];
    let poolCursor = 0;

    for (let p = 0; p < count; p++) {
      for (let c = 0; c < perPlayer; c++) {
        const song = shuffled[poolCursor % shuffled.length];
        poolCursor++;

        startCards.push({
          id: song.id ?? `start-p${p}-${c}-${Math.random().toString(36).slice(2, 7)}`,
          playerIndex: p,
          sideIndex: p,
          year: song.year ?? "",
          title: song.title ?? "",
          artist: song.artist ?? "",
          spotifyId: song.spotifyId ?? "",
          colorIndex: (Number(song.id) || (p + c)) % cardColors.length
        });
      }
    }

    window.setBoardTurnState({ playerCount: count, activePlayerIndex: 0 });
    window.setBoardCards(startCards, -1, count);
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
  // 1) Zu ratende Karte auf dem Tisch erscheinen lassen (z. B. nach Kamera-Drehung)
  window.showGuessCardOnTable = function (cardData = {}) {
    currentGuessCard = cardData;
    guessCardRevealed = false;
    guessCardMesh.visible = true;
    guessCardMesh.position.set(0, 0.35, 0);
    guessCardMesh.rotation.set(0, currentCameraAngle, 0);
    guessCardMesh.scale.setScalar(0.9);
    guessCardMat.opacity = 1;

    if (guessCardMat.map) guessCardMat.map.dispose();
    guessCardMat.map = createCardCanvasTexture(
      { ...cardData, title: "?", artist: "Zu raten", year: "?" },
      false,
      null
    );
    guessCardMat.needsUpdate = true;
  };

  // 2) Handkarten des aktiven Spielers + zu ratende Karte zur Kamera holen
  window.openHandFocusWithGuessCard = function (cardData = null) {
    if (cardData) {
      currentGuessCard = cardData;
    }
    if (currentGuessCard && !guessCardMesh.visible) {
      window.showGuessCardOnTable(currentGuessCard);
    }
    turnPhase = "guessing";
    handFocusEnabled = true;
  };

  // 3) Spieler sortiert Karte über Smartphone in Lücke `insertIndex` ein
  window.placeGuessCardInSlot = function (insertIndex = 0, cardData = null) {
    const activeData = cardData || currentGuessCard || {};
    placedCardInsertIndex = Math.max(0, Number(insertIndex) || 0);
    placedCardRevealed = false;
    turnPhase = "placing";

    // Alte Platzierungs-Karte falls vorhanden entfernen
    if (placedCardEntry) {
      tableCardsGroup.remove(placedCardEntry.mesh);
      if (placedCardEntry.mat.map) placedCardEntry.mat.map.dispose();
      placedCardEntry.mat.dispose();
      placedCardEntry = null;
    }

    const mat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
    const mesh = new THREE.Mesh(sharedCardGeo, mat);
    mesh.position.copy(guessCardMesh.visible ? guessCardMesh.position : new THREE.Vector3(0, 1.5, 0));
    mesh.rotation.copy(guessCardMesh.rotation);
    mesh.scale.copy(guessCardMesh.scale);
    tableCardsGroup.add(mesh);

    mat.map = createCardCanvasTexture(
      { ...activeData, title: "?", artist: "Eingesetzt", year: "?" },
      false,
      null
    );
    mat.needsUpdate = true;

    placedCardEntry = {
      mesh,
      mat,
      cardData: activeData,
      insertIndex: placedCardInsertIndex,
      targetPos: new THREE.Vector3(),
      targetRotX: 0,
      targetRotY: 0,
      targetScale: 1
    };

    // Zu ratende Fokus-Karte ausblenden, da sie jetzt in die Reihe fliegt
     guessCardMesh.visible = false;
  };
  // 4) Spieler klickt am Smartphone auf "Auflösen" (isCorrect = true/false)
  window.resolvePlacedCard = function (isCorrect = true, revealedCardData = null) {
    const finalData = revealedCardData || placedCardEntry?.cardData || currentGuessCard || {};
    turnPhase = "revealing";

    if (placedCardEntry && isCorrect) {
      placedCardRevealed = true;
      if (placedCardEntry.mat.map) placedCardEntry.mat.map.dispose();
      placedCardEntry.mat.map = createCardCanvasTexture(finalData, true, null);
      placedCardEntry.mat.needsUpdate = true;

      // Nach kurzem Moment alle Karten wieder auf den Tisch senken
      setTimeout(() => {
        if (placedCardEntry) {
          tableCardsGroup.remove(placedCardEntry.mesh);
          if (placedCardEntry.mat.map) placedCardEntry.mat.map.dispose();
          placedCardEntry.mat.dispose();
          placedCardEntry = null;
        }
        currentGuessCard = null;
        placedCardInsertIndex = null;
        turnPhase = "idle";
        handFocusEnabled = false;
      }, 1300);
    } else {
      // Falsch: Karte verschwindet und alle Karten senken sich wieder auf den Tisch
      if (placedCardEntry) {
        tableCardsGroup.remove(placedCardEntry.mesh);
        if (placedCardEntry.mat.map) placedCardEntry.mat.map.dispose();
        placedCardEntry.mat.dispose();
        placedCardEntry = null;
      }
      currentGuessCard = null;
      placedCardInsertIndex = null;
      turnPhase = "idle";
      handFocusEnabled = false;
    }
  };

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

    function createRoundedPolygonFrameGeometry(polyApothem, polySides, thickness, height, cornerRoundness = 0.85) {
      const cornerRadius = polyApothem / Math.cos(Math.PI / polySides);
      const outerApothem = polyApothem + thickness;
      const outerCornerRadius = outerApothem / Math.cos(Math.PI / polySides);

      const buildPolyPath = (target, rad, rRound) => {
        const pts = [];
        for (let i = 0; i < polySides; i++) {
          const angle = (i * Math.PI * 2) / polySides;
          pts.push(new THREE.Vector2(Math.sin(angle) * rad, Math.cos(angle) * rad));
        }
        for (let i = 0; i < polySides; i++) {
          const prev = pts[(i - 1 + polySides) % polySides];
          const curr = pts[i];
          const next = pts[(i + 1) % polySides];

          const v1 = prev.clone().sub(curr).normalize();
          const v2 = next.clone().sub(curr).normalize();
          const pStart = curr.clone().addScaledVector(v1, rRound);
          const pEnd = curr.clone().addScaledVector(v2, rRound);

          if (i === 0) target.moveTo(pStart.x, pStart.y);
          else target.lineTo(pStart.x, pStart.y);
          target.quadraticCurveTo(curr.x, curr.y, pEnd.x, pEnd.y);
        }
        target.closePath();
      };

      const shape = new THREE.Shape();
      buildPolyPath(shape, outerCornerRadius, cornerRoundness + thickness * 0.4);

      const hole = new THREE.Path();
      buildPolyPath(hole, cornerRadius, Math.max(0.2, cornerRoundness - thickness * 0.25));
      shape.holes.push(hole);

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: height,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.02,
        bevelSegments: 3,
        curveSegments: 20
      });
      geo.rotateX(Math.PI / 2);
      geo.translate(0, height, 0);
      return geo;
    }

    const polyFrameGeo = createRoundedPolygonFrameGeometry(
      apothem,
      sides,
      railThickness,
      railHeight,
      0.85
    );
    const polyFrameMesh = new THREE.Mesh(polyFrameGeo, cozyRailMat);
    polygonTableGroup.add(polyFrameMesh);

    for (let s = 0; s < sides; s++) {
      const theta = (s * Math.PI * 2) / sides + Math.PI / sides;
      const dirX = Math.sin(theta);
      const dirZ = Math.cos(theta);

  
    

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
  let currentPlayerCount = 1;
  let currentActivePlayerIndex = 0;
  let turnPhase = "idle"; // "idle" | "guessing" | "placing" | "revealing"
  let currentGuessCard = null;
  let guessCardRevealed = false;
  let placedCardEntry = null;
  let placedCardInsertIndex = null;
  let placedCardRevealed = false;
  let handFocusEnabled = false;
  let handFocusTimer = null;

  const guessCardMat = new THREE.MeshBasicMaterial({
    color: "#ffffff",
    transparent: true,
    opacity: 0
  });
 const guessCardMesh = new THREE.Mesh(sharedCardGeo, guessCardMat);
  guessCardMesh.visible = false;
  guessCardMesh.scale.setScalar(0.85);
  tableCardsGroup.add(guessCardMesh);

 // Erhöhung (Podest) in der Tischmitte – einmal anlegen
  const centerPedestalGroup = new THREE.Group();
  centerPedestalGroup.position.set(0, -0.35, 0);
  tableCardsGroup.add(centerPedestalGroup);

  const pedestalGeo = new THREE.CylinderGeometry(1.15, 1.35, 0.28, 32);
  const pedestalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.65
  });
  const pedestalMesh = new THREE.Mesh(pedestalGeo, pedestalMat);
  pedestalMesh.position.y = 0.14;
  centerPedestalGroup.add(pedestalMesh);

  const pedestalTopGeo = new THREE.CylinderGeometry(1.12, 1.12, 0.04, 32);
  const pedestalTopMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.25
  });
  const pedestalTopMesh = new THREE.Mesh(pedestalTopGeo, pedestalTopMat);
  pedestalTopMesh.position.y = 0.29;
  centerPedestalGroup.add(pedestalTopMesh);

  const flapPivot = new THREE.Group();
  flapPivot.position.set(0, 0.14, 1.24);
  centerPedestalGroup.add(flapPivot);

  const flapGeo = new THREE.BoxGeometry(0.95, 0.2, 0.06);
  const flapMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    roughness: 0.3
  });
  const flapMesh = new THREE.Mesh(flapGeo, flapMat);
  flapMesh.position.set(0, -0.06, 0.03);
  flapPivot.add(flapMesh);

  function setPedestalFlapOpen(open = true) {
    flapPivot.rotation.x = open ? -Math.PI * 0.42 : 0;
  }

 

  // Startkarten nacheinander aus der Mitte für jeden Spieler ausgeben
 window.dealStartingCardsFromCenter = function (cardsList = [], playerCount = 1, onComplete = null) {
    const count = Math.max(1, Number(playerCount) || 1);
    const queue = Array.isArray(cardsList) ? [...cardsList] : [];
    console.log("dealStartingCardsFromCenter aufgerufen:", {
      playerCount: count,
      cardsLength: queue.length,
      playerIndices: queue.map((c) => c?.playerIndex)
    });

    pedestalTargetY = 0.25;
    setPedestalFlapOpen(false);

   if (queue.length === 0) {
      isDealingStartCards = false;
      if (typeof onComplete === "function") onComplete();
      return;
    }

    let step = 0;

    function dealNext() {
      if (step >= queue.length) {
        guessCardFlyTarget = null;
        guessCardMesh.visible = false;
        pedestalTargetY = -0.35;
        if (typeof setPedestalFlapOpen === "function") {
          setPedestalFlapOpen(false);
        }
        if (typeof onComplete === "function") onComplete();
        return;
      }

      const item = queue[step];
      const targetIdx = Number(item?.playerIndex ?? step) % count;
      const seatGeom = getSeatAngleAndEdge(targetIdx, count, 2.8);

      centerPedestalGroup.rotation.y = seatGeom.rotY;
      setPedestalFlapOpen(true);

      if (typeof window.dealCardFromCenter === "function") {
        window.dealCardFromCenter(item, targetIdx, false);
      }

      setTimeout(() => {
        setPedestalFlapOpen(false);
      }, 750);

      step++;
      setTimeout(dealNext, 1150);
    }

    setTimeout(dealNext, 450);
  };
  

  window.setBoardTurnState = function ({ playerCount = 1, activePlayerIndex = 0 } = {}) {
    const count = Math.max(1, Number(playerCount) || 1);
    const idx = (((Number(activePlayerIndex) || 0) % count) + count) % count;

    currentPlayerCount = count;
    currentActivePlayerIndex = idx;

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

    const rectSpan = Math.max(boardWidth, boardDepth);
    const camDistance = count > 4 ? apothem + 8.0 : rectSpan * 0.85;
    const camHeight = count > 4 ? Math.min(17.5, 13.5 + (count - 4) * 0.6) : rectSpan * 0.87;

    cameraTargetPos.set(
      Math.sin(targetCameraAngle) * camDistance,
      camHeight,
      Math.cos(targetCameraAngle) * camDistance
    );
    const lookForwardOffset = 1.8;
    cameraLookTarget.set(
      Math.sin(desiredAngle) * lookForwardOffset,
      -0.8,
      Math.cos(desiredAngle) * lookForwardOffset
    );
  };

  window.setBoardHandFocus = function (enabled = true) {
    handFocusEnabled = Boolean(enabled);
    if (handFocusEnabled && turnPhase === "idle") {
      turnPhase = "guessing";
    } else if (!handFocusEnabled && turnPhase === "guessing") {
      turnPhase = "idle";
    }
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

    const moveFactor = 1 - Math.exp(-delta * 4.5);
    const forwardX = Math.sin(currentCameraAngle);
    const forwardZ = Math.cos(currentCameraAngle);
    const rightX = Math.cos(currentCameraAngle);
    const rightZ = -Math.sin(currentCameraAngle);

   // Podest sanft aus dem Boden auf pedestalTargetY fahren
   const pedestalFactor = 1 - Math.exp(-delta * 0.75);
    centerPedestalGroup.position.y = THREE.MathUtils.lerp(
      centerPedestalGroup.position.y,
      pedestalTargetY,
      pedestalFactor
    );

    // Zu ratende Karte: im Fokus, im Flug zum Spieler oder in der Mitte
   if (guessCardMesh.visible) {
      if (guessCardFlyTarget) {
        guessCardMesh.position.x = THREE.MathUtils.lerp(guessCardMesh.position.x, guessCardFlyTarget.x, moveFactor);
        guessCardMesh.position.y = THREE.MathUtils.lerp(guessCardMesh.position.y, guessCardFlyTarget.y, moveFactor);
        guessCardMesh.position.z = THREE.MathUtils.lerp(guessCardMesh.position.z, guessCardFlyTarget.z, moveFactor);
        guessCardMesh.rotation.x = THREE.MathUtils.lerp(guessCardMesh.rotation.x, 0, moveFactor);
        guessCardMesh.rotation.y = THREE.MathUtils.lerp(guessCardMesh.rotation.y, guessCardFlyTarget.rotY ?? currentCameraAngle, moveFactor);
        const s = THREE.MathUtils.lerp(guessCardMesh.scale.x, 0.95, moveFactor);
        guessCardMesh.scale.setScalar(s);
      } else if (handFocusEnabled && (turnPhase === "guessing" || turnPhase === "idle")) {
        const focusGuessX = camera.position.x - forwardX * 6.0;
        const focusGuessZ = camera.position.z - forwardZ * 6.0;
        const focusGuessY = camera.position.y - 1.55;

        guessCardMesh.position.x = THREE.MathUtils.lerp(guessCardMesh.position.x, focusGuessX, moveFactor);
        guessCardMesh.position.y = THREE.MathUtils.lerp(guessCardMesh.position.y, focusGuessY, moveFactor);
        guessCardMesh.position.z = THREE.MathUtils.lerp(guessCardMesh.position.z, focusGuessZ, moveFactor);
        guessCardMesh.rotation.x = THREE.MathUtils.lerp(guessCardMesh.rotation.x, -0.45, moveFactor);
        guessCardMesh.rotation.y = THREE.MathUtils.lerp(guessCardMesh.rotation.y, currentCameraAngle + Math.PI, moveFactor);
        const s = THREE.MathUtils.lerp(guessCardMesh.scale.x, 1.25, moveFactor);
        guessCardMesh.scale.setScalar(s);
      } else {
        guessCardMesh.position.x = THREE.MathUtils.lerp(guessCardMesh.position.x, 0, moveFactor);
        guessCardMesh.position.y = THREE.MathUtils.lerp(guessCardMesh.position.y, 0.22, moveFactor);
        guessCardMesh.position.z = THREE.MathUtils.lerp(guessCardMesh.position.z, 0, moveFactor);
        guessCardMesh.rotation.x = THREE.MathUtils.lerp(guessCardMesh.rotation.x, 0, moveFactor);
        guessCardMesh.rotation.y = THREE.MathUtils.lerp(guessCardMesh.rotation.y, currentCameraAngle, moveFactor);
        const s = THREE.MathUtils.lerp(guessCardMesh.scale.x, 0.95, moveFactor);
        guessCardMesh.scale.setScalar(s);
      }
    }

    // Eingesetzte Karte: in die gewählte Lücke der aktiven Spielerreihe fliegen
    if (placedCardEntry) {
      const rowOffsetFromEdge = Math.max(2.6, Math.max(boardWidth, boardDepth) / 2 - cardRowZ);
      const seatGeom = getSeatAngleAndEdge(currentActivePlayerIndex, currentPlayerCount, rowOffsetFromEdge);
      const activeHandCards = activeCardEntries.filter(
        (e) => Number(e.cardData?.playerIndex ?? e.cardData?.sideIndex ?? -1) === currentActivePlayerIndex
      );
      const totalWithInserted = activeHandCards.length + 1;
      const spanWithInserted = Math.max(0, totalWithInserted - 1) * (cardWidth + cardGap);
      const clampedSlot = Math.min(Math.max(0, placedCardInsertIndex ?? 0), totalWithInserted - 1);
      const along = -spanWithInserted / 2 + clampedSlot * (cardWidth + cardGap);

      const slotX = seatGeom.outX * seatGeom.edgeDistance + seatGeom.rightX * along;
      const slotZ = seatGeom.outZ * seatGeom.edgeDistance + seatGeom.rightZ * along;
      const slotY = turnPhase === "revealing" ? baseCardY : baseCardY + 0.28;

      placedCardEntry.mesh.position.x = THREE.MathUtils.lerp(placedCardEntry.mesh.position.x, slotX, moveFactor);
      placedCardEntry.mesh.position.y = THREE.MathUtils.lerp(placedCardEntry.mesh.position.y, slotY, moveFactor);
      placedCardEntry.mesh.position.z = THREE.MathUtils.lerp(placedCardEntry.mesh.position.z, slotZ, moveFactor);
      placedCardEntry.mesh.rotation.x = THREE.MathUtils.lerp(placedCardEntry.mesh.rotation.x, 0, moveFactor);
      placedCardEntry.mesh.rotation.y = THREE.MathUtils.lerp(placedCardEntry.mesh.rotation.y, seatGeom.rotY, moveFactor);
      const ps = THREE.MathUtils.lerp(placedCardEntry.mesh.scale.x, 1.0, moveFactor);
      placedCardEntry.mesh.scale.setScalar(ps);
    }

    for (let i = 0; i < activeCardEntries.length; i++) {
      const entry = activeCardEntries[i];
      const cardSeat = Number(entry.cardData?.playerIndex ?? entry.cardData?.sideIndex ?? -1);
      const isCurrentTurnCard =
        handFocusEnabled &&
        (turnPhase === "guessing" || turnPhase === "idle") &&
        !entry.isInspecting &&
        cardSeat === currentActivePlayerIndex;

      if (isCurrentTurnCard) {
       const handCount = Math.max(1, entry.handTotal || 1);
        const overflow = Math.max(0, handCount - 4);
        const fanSpread = THREE.MathUtils.lerp(0.88, 0.42, Math.min(overflow / 6, 1));
        const targetHandScale = THREE.MathUtils.lerp(1.35, 0.88, Math.min(overflow / 6, 1));
        const offsetAlong = (entry.handIdx - (entry.handTotal - 1) / 2) * fanSpread;
        const lookDir = new THREE.Vector3()
          .subVectors(cameraCurrentLook, camera.position)
          .normalize();
        const distAlongRay = 6.2;
        const dropBelowRay = 0.25;

        const focusX =
          camera.position.x + lookDir.x * distAlongRay + rightX * offsetAlong;
        const focusY =
          camera.position.y + lookDir.y * distAlongRay - dropBelowRay;
        const focusZ =
          camera.position.z + lookDir.z * distAlongRay + rightZ * offsetAlong;

        entry.mesh.position.x = THREE.MathUtils.lerp(entry.mesh.position.x, focusX, moveFactor);
        entry.mesh.position.y = THREE.MathUtils.lerp(entry.mesh.position.y, focusY, moveFactor);
        entry.mesh.position.z = THREE.MathUtils.lerp(entry.mesh.position.z, focusZ, moveFactor);

      const camQuat = camera.quaternion.clone();
        const tiltToCamera = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(Math.PI / 2, 0, 0)
        );
        camQuat.multiply(tiltToCamera);
        entry.mesh.quaternion.slerp(camQuat, moveFactor);

        const nextScale = THREE.MathUtils.lerp(entry.mesh.scale.x, 1.35, moveFactor);
        entry.mesh.scale.set(nextScale, nextScale, nextScale);
      } else {
        // Wenn eine Karte eingesetzt wird, rücken Karten ab insertIndex einen Platz weiter
        let adjIdx = entry.handIdx;
        let adjTotal = entry.handTotal;
        if (
          placedCardEntry &&
          cardSeat === currentActivePlayerIndex &&
          placedCardInsertIndex !== null
        ) {
          adjTotal = entry.handTotal + 1;
          if (entry.handIdx >= placedCardInsertIndex) {
            adjIdx = entry.handIdx + 1;
          }
        }

        const rowOffsetFromEdge = Math.max(2.6, Math.max(boardWidth, boardDepth) / 2 - cardRowZ);
        const seatGeom = getSeatAngleAndEdge(
          cardSeat >= 0 ? cardSeat : 0,
          currentPlayerCount,
          rowOffsetFromEdge
        );
        const span = Math.max(0, adjTotal - 1) * (cardWidth + cardGap);
        const along = -span / 2 + adjIdx * (cardWidth + cardGap);

        const targetX = seatGeom.outX * seatGeom.edgeDistance + seatGeom.rightX * along;
        const targetZ = seatGeom.outZ * seatGeom.edgeDistance + seatGeom.rightZ * along;
        const targetY = turnPhase === "idle" ? entry.targetPos.y : entry.targetPos.y + 0.12;

        entry.mesh.position.x = THREE.MathUtils.lerp(entry.mesh.position.x, targetX, moveFactor);
        entry.mesh.position.y = THREE.MathUtils.lerp(entry.mesh.position.y, targetY, moveFactor);
        entry.mesh.position.z = THREE.MathUtils.lerp(entry.mesh.position.z, targetZ, moveFactor);
        entry.mesh.rotation.x = THREE.MathUtils.lerp(entry.mesh.rotation.x, entry.targetRotX, moveFactor);
        entry.mesh.rotation.y = THREE.MathUtils.lerp(entry.mesh.rotation.y, seatGeom.rotY, moveFactor);

        const nextScale = THREE.MathUtils.lerp(entry.mesh.scale.x, entry.targetScale, moveFactor);
        entry.mesh.scale.set(nextScale, nextScale, nextScale);
      }
    }

   const camFactor = 1 - Math.exp(-delta * 3.0);
    const camDistanceActive = Math.hypot(cameraTargetPos.x, cameraTargetPos.z) || 13.8;
    currentCameraAngle += (targetCameraAngle - currentCameraAngle) * camFactor;

    camera.position.x = Math.sin(currentCameraAngle) * camDistanceActive;
    camera.position.z = Math.cos(currentCameraAngle) * camDistanceActive;
    camera.position.y += (cameraTargetPos.y - camera.position.y) * camFactor;

    cameraCurrentLook.lerp(cameraLookTarget, camFactor);
    camera.lookAt(cameraCurrentLook);
   const targetBlurStrength = handFocusEnabled ? 0 : 0;
    const blurFactor = 1 - Math.exp(-delta * 6.0);
    const nextH = THREE.MathUtils.lerp(hBlurPass.uniforms.h.value, targetBlurStrength, blurFactor);
    const nextV = THREE.MathUtils.lerp(vBlurPass.uniforms.v.value, targetBlurStrength, blurFactor);
    hBlurPass.uniforms.h.value = nextH;
    vBlurPass.uniforms.v.value = nextV;
    hBlurPass.enabled = nextH > 0.00002;
    vBlurPass.enabled = nextV > 0.00002;

    composer.render();
  }
  animate();

  currentResizeHandler = function () {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    const pr = Math.min(Math.max(window.devicePixelRatio || 1, 2), 2.5);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr);
    composer.setPixelRatio(pr);
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
    if (hBlurPass.setSize) hBlurPass.setSize(w, h);
    if (vBlurPass.setSize) vBlurPass.setSize(w, h);
  };
  window.addEventListener("resize", currentResizeHandler);

  container._boardInstance = {
    isConnected: () => container.isConnected && container.contains(renderer.domElement),
    resize: () => {
      if (currentResizeHandler) currentResizeHandler();
    }
  };
};
