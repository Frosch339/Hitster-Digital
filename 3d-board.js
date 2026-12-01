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

  // Dunkelblauer Raum mit weichem Nebel ins Unendliche
  const fogColor = new THREE.Color("#061024");
  const scene = new THREE.Scene();
  scene.background = fogColor.clone();
  scene.fog = new THREE.FogExp2(fogColor.getHex(), 0.024);

  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 160);
  camera.position.set(0, 14, 11);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  container.appendChild(renderer.domElement);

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

  // Ovale Scheiben-Geometrie unter dem Tisch
  const tableRadiusX = 7.45;
  const tableRadiusZ = 5.22;

  function getTableNormDist(x, z) {
    return Math.hypot(x / tableRadiusX, z / tableRadiusZ);
  }

  // 1. WEITER BODEN IM DUNKELBLAUEN NEBEL
  const groundGeo = new THREE.PlaneGeometry(260, 260, 64, 64);
  groundGeo.rotateX(-Math.PI / 2);

  const gPos = groundGeo.attributes.position;
  const gColors = new Float32Array(gPos.count * 3);
  const cDeepBlue = new THREE.Color("#0a1936");
  const cFog = fogColor.clone();
  const tmpColor = new THREE.Color();

  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    const normDist = getTableNormDist(x, z);

    gPos.setY(
      i,
      normDist > 1.25
        ? -0.06 + Math.sin(x * 0.05) * Math.cos(z * 0.05) * 0.5
        : -0.06
    );

    const t = Math.min(Math.max((normDist - 1.0) / 3.2, 0), 1);
    tmpColor.lerpColors(cDeepBlue, cFog, t);

    gColors[i * 3] = tmpColor.r;
    gColors[i * 3 + 1] = tmpColor.g;
    gColors[i * 3 + 2] = tmpColor.b;
  }
  groundGeo.setAttribute("color", new THREE.BufferAttribute(gColors, 3));

  const groundMesh = new THREE.Mesh(
    groundGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true })
  );
  scene.add(groundMesh);

  // 2. DEZENTE LOW-POLY-FACETTEN UNTER DEM TISCH
  const facetBaseGeo = new THREE.PlaneGeometry(15.6, 11.0, 28, 22);
  facetBaseGeo.rotateX(-Math.PI / 2);

  const fBasePos = facetBaseGeo.attributes.position;
  for (let i = 0; i < fBasePos.count; i++) {
    const x = fBasePos.getX(i);
    const z = fBasePos.getZ(i);
    const normDist = getTableNormDist(x, z);

    if (normDist >= 0.99) {
      const angle = Math.atan2(z / tableRadiusZ, x / tableRadiusX);
      fBasePos.setX(i, Math.cos(angle) * tableRadiusX);
      fBasePos.setZ(i, Math.sin(angle) * tableRadiusZ);
      fBasePos.setY(i, 0);
    } else {
      const jx = x + (Math.random() - 0.5) * 0.65;
      const jz = z + (Math.random() - 0.5) * 0.65;
      if (getTableNormDist(jx, jz) < 0.96) {
        fBasePos.setX(i, jx);
        fBasePos.setZ(i, jz);
      }
      fBasePos.setY(i, (Math.random() - 0.5) * 0.04);
    }
  }

  const facetGeo = facetBaseGeo.toNonIndexed();
  facetGeo.computeVertexNormals();

  const fPos = facetGeo.attributes.position;
  const fColors = new Float32Array(fPos.count * 3);
  const facetMeta = [];

  const colorCenter = new THREE.Color("#f59611");
  const colorMid = new THREE.Color("#d9260b");
  const colorMistBlend = new THREE.Color("#14223d");

  for (let i = 0; i < fPos.count; i += 3) {
    const x0 = fPos.getX(i);
    const z0 = fPos.getZ(i);
    const x1 = fPos.getX(i + 1);
    const z1 = fPos.getZ(i + 1);
    const x2 = fPos.getX(i + 2);
    const z2 = fPos.getZ(i + 2);

    const cx = (x0 + x1 + x2) / 3;
    const cz = (z0 + z1 + z2) / 3;
    const centerDist = Math.min(getTableNormDist(cx, cz), 1.0);

    const baseColor = new THREE.Color();
    if (centerDist < 0.48) {
      baseColor.lerpColors(colorCenter, colorMid, Math.pow(centerDist / 0.48, 1.2));
    } else {
      baseColor.copy(colorMid);
    }

    const blendT = Math.pow(Math.min(Math.max((centerDist - 0.45) / 0.55, 0), 1), 1.35);
    const shadeAmount = 0.14 * (1 - blendT * 0.92);
    baseColor.offsetHSL(0, 0, (Math.random() - 0.5) * shadeAmount);
    baseColor.lerp(colorMistBlend, blendT * 0.85);

    facetMeta.push({
      baseColor: baseColor.clone(),
      phase: Math.random() * Math.PI * 2,
      speed: 0.7 + Math.random() * 1.1,
      shimmerAmp: 0.03 * (1 - blendT * 0.9)
    });

    for (let v = 0; v < 3; v++) {
      fColors[(i + v) * 3] = baseColor.r;
      fColors[(i + v) * 3 + 1] = baseColor.g;
      fColors[(i + v) * 3 + 2] = baseColor.b;
    }
  }
  facetGeo.setAttribute("color", new THREE.BufferAttribute(fColors, 3));

  const boardMesh = new THREE.Mesh(
    facetGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true })
  );
  boardMesh.position.y = 0.01;
  scene.add(boardMesh);

  // 3. DREHENDE SCHALLPLATTE IN DER MITTE
  function createVinylTexture() {
    const size = 1024;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    const cx = size / 2;
    const cy = size / 2;
    const outerR = 490;

    ctx.clearRect(0, 0, size, size);

    // Dunkles Vinyl
    const vinylGrad = ctx.createRadialGradient(cx, cy, 120, cx, cy, outerR);
    vinylGrad.addColorStop(0.0, "#151821");
    vinylGrad.addColorStop(0.5, "#0b0d13");
    vinylGrad.addColorStop(1.0, "#141824");

    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fillStyle = vinylGrad;
    ctx.fill();

    // Feine Schallplatten-Rillen
    for (let r = 175; r < outerR - 14; r += 5) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle =
        r % 10 === 0
          ? "rgba(255, 255, 255, 0.055)"
          : "rgba(0, 0, 0, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Glanz-Sektor auf der Schallplatte (damit die Drehung klar erkennbar ist)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.arc(0, 0, outerR - 6, 0, Math.PI * 2);
    ctx.clip();

    const sheen1 = ctx.createLinearGradient(-450, -450, 450, 450);
    sheen1.addColorStop(0.0, "rgba(255, 255, 255, 0.0)");
    sheen1.addColorStop(0.36, "rgba(255, 255, 255, 0.0)");
    sheen1.addColorStop(0.48, "rgba(175, 215, 255, 0.14)");
    sheen1.addColorStop(0.52, "rgba(255, 240, 195, 0.18)");
    sheen1.addColorStop(0.64, "rgba(255, 255, 255, 0.0)");
    sheen1.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
    ctx.fillStyle = sheen1;
    ctx.fillRect(-512, -512, 1024, 1024);

    // Marker-Linie / Markierung auf dem Vinyl für sichtbare Rotation
    ctx.rotate(0.4);
    ctx.strokeStyle = "rgba(255, 200, 95, 0.38)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(175, 0);
    ctx.lineTo(outerR - 18, 0);
    ctx.stroke();
    ctx.restore();

    // Mittleres Label (warmes Gold/Rot)
    const labelGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 165);
    labelGrad.addColorStop(0.0, "#f59611");
    labelGrad.addColorStop(0.75, "#d9260b");
    labelGrad.addColorStop(1.0, "#7a0912");

    ctx.beginPath();
    ctx.arc(cx, cy, 165, 0, Math.PI * 2);
    ctx.fillStyle = labelGrad;
    ctx.fill();

    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(255, 235, 180, 0.45)";
    ctx.stroke();

    // Spindel-Loch in der Mitte
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fillStyle = "#061024";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const vinylGroup = new THREE.Group();
  vinylGroup.scale.set(1.18, 1, 0.92);
  vinylGroup.position.set(0, 0.06, 0);
  scene.add(vinylGroup);

  const vinylMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(8.2, 8.2),
    new THREE.MeshBasicMaterial({
      map: createVinylTexture(),
      transparent: true,
      opacity: 0.92,
      depthWrite: false
    })
  );
  vinylMesh.rotation.x = -Math.PI / 2;
  vinylGroup.add(vinylMesh);

  // 4. RUHIGE GLASSCHEIBE DARÜBER
  function createGlassTableTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    const cx = 512;
    const cy = 512;

    ctx.clearRect(0, 0, 1024, 1024);

    const glassBody = ctx.createRadialGradient(cx, cy, 40, cx, cy, 495);
    glassBody.addColorStop(0.0, "rgba(255, 248, 230, 0.03)");
    glassBody.addColorStop(0.75, "rgba(255, 240, 210, 0.06)");
    glassBody.addColorStop(0.96, "rgba(255, 235, 195, 0.12)");
    glassBody.addColorStop(1.0, "rgba(255, 235, 195, 0.0)");

    ctx.fillStyle = glassBody;
    ctx.beginPath();
    ctx.arc(cx, cy, 495, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 490, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 248, 225, 0.42)";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 484, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 210, 130, 0.22)";
    ctx.lineWidth = 2.0;
    ctx.stroke();
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const glassTableGroup = new THREE.Group();
  glassTableGroup.position.set(0, 0.11, 0);
  scene.add(glassTableGroup);

  const glassTableMat = new THREE.MeshBasicMaterial({
    map: createGlassTableTexture(),
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const glassTableMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(15.2, 10.6),
    glassTableMat
  );
  glassTableMesh.rotation.x = -Math.PI / 2;
  glassTableGroup.add(glassTableMesh);

  // 5. NEBEL-WOLKEN IM HINTERGRUND
  const mistCloudTex = createRadialTexture(
    "rgba(58, 125, 235, 0.22)",
    "rgba(24, 68, 155, 0.09)",
    "rgba(6, 16, 36, 0)"
  );
  const mistClouds = [];
  for (let i = 0; i < 14; i++) {
    const size = 13 + Math.random() * 14;
    const cloud = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size * 0.75),
      new THREE.MeshBasicMaterial({
        map: mistCloudTex,
        transparent: true,
        opacity: 0.2 + Math.random() * 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    cloud.rotation.x = -Math.PI / 2;
    cloud.position.set(
      (Math.random() - 0.5) * 40,
      0.03 + (i % 3) * 0.02,
      -26 + Math.random() * 36
    );
    scene.add(cloud);
    mistClouds.push({
      mesh: cloud,
      vx: (Math.random() - 0.5) * 0.2,
      vz: (Math.random() - 0.5) * 0.14,
      phase: Math.random() * Math.PI * 2
    });
  }

  // 6. SCHÄRFERE, GLÄNZENDE 3D-PLÄTTCHEN NUR NEBEN / AUSSERHALB DER SPIELFLÄCHE
  function createGlossyPlateTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 256, 256);

    const glow = ctx.createRadialGradient(128, 128, 16, 128, 128, 92);
    glow.addColorStop(0.0, "rgba(225, 245, 255, 0.42)");
    glow.addColorStop(0.55, "rgba(110, 175, 255, 0.14)");
    glow.addColorStop(1.0, "rgba(15, 45, 110, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 256, 256);

    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(-0.18);

    const r = 38;
    const rad = 8;

    const bodyGrad = ctx.createLinearGradient(-r, -r, r, r);
    bodyGrad.addColorStop(0.0, "rgba(255, 255, 255, 0.98)");
    bodyGrad.addColorStop(0.45, "rgba(195, 228, 255, 0.86)");
    bodyGrad.addColorStop(1.0, "rgba(105, 165, 245, 0.72)");

    ctx.beginPath();
    ctx.moveTo(-r + rad, -r);
    ctx.lineTo(r - rad, -r);
    ctx.quadraticCurveTo(r, -r, r, -r + rad);
    ctx.lineTo(r, r - rad);
    ctx.quadraticCurveTo(r, r, r - rad, r);
    ctx.lineTo(-r + rad, r);
    ctx.quadraticCurveTo(-r, r, -r, r - rad);
    ctx.lineTo(-r, -r + rad);
    ctx.quadraticCurveTo(-r, -r, -r + rad, -r);
    ctx.closePath();

    ctx.fillStyle = bodyGrad;
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 1)";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.beginPath();
    ctx.roundRect(-r + 7, -r + 7, r * 2 - 14, 11, 5);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(-14, -14, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function placeOutsideTable(plate) {
    let x = 0;
    let z = 0;
    let guard = 0;
    do {
      const side = Math.random();
      if (side < 0.42) {
        x = (Math.random() < 0.5 ? -1 : 1) * (9.5 + Math.random() * 14);
        z = -18 + Math.random() * 26;
      } else {
        x = (Math.random() - 0.5) * 34
