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

  // Dunkelblauer Nebel für den Blick ins Unendliche
  const fogColor = new THREE.Color("#050b18");
  const scene = new THREE.Scene();
  scene.background = fogColor.clone();
  scene.fog = new THREE.FogExp2(fogColor.getHex(), 0.022);

  // Mittige Ausrichtung auf (0, 0, 0)
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 160);
  camera.position.set(0, 14, 11);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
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

  // Exakte Form der ovalen Glasscheibe (PlaneGeometry 15.2 x 10.6, Radius 490/512)
  // Passend zum Screenshot liegt der Scheibenrand etwa bei x ≈ ±7.26 und z ≈ ±5.07
  const tableRadiusX = 7.26;
  const tableRadiusZ = 5.07;

  function getTableNormDist(x, z) {
    return Math.hypot(x / tableRadiusX, z / tableRadiusZ);
  }

  // 1. WEITER DUNKELBLAUER NEBEL-BODEN INS UNENDLICHE
  const groundGeo = new THREE.PlaneGeometry(260, 260, 64, 64);
  groundGeo.rotateX(-Math.PI / 2);

  const gPos = groundGeo.attributes.position;
  const gColors = new Float32Array(gPos.count * 3);
  const cDeepBlue = new THREE.Color("#09162e");
  const cFog = fogColor.clone();
  const tmpColor = new THREE.Color();

  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    const normDist = getTableNormDist(x, z);

    gPos.setY(
      i,
      normDist > 1.2
        ? -0.06 + Math.sin(x * 0.05) * Math.cos(z * 0.05) * 0.45
        : -0.06
    );

    const t = Math.min(Math.max((normDist - 1.0) / 3.5, 0), 1);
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

  // 2. LOW-POLY KRISTALL-FACETTEN STRIKT UNTER DER SCHEIBE (KEIN ÜBERSTEHEN)
  const facetBaseGeo = new THREE.PlaneGeometry(15.2, 10.6, 26, 20);
  facetBaseGeo.rotateX(-Math.PI / 2);

  const fBasePos = facetBaseGeo.attributes.position;
  for (let i = 0; i < fBasePos.count; i++) {
    const x = fBasePos.getX(i);
    const z = fBasePos.getZ(i);
    const normDist = getTableNormDist(x, z);

    if (normDist >= 0.999) {
      // Randpunkte exakt auf die Ellipse der Glasscheibe projizieren
      const angle = Math.atan2(z / tableRadiusZ, x / tableRadiusX);
      fBasePos.setX(i, Math.cos(angle) * tableRadiusX);
      fBasePos.setZ(i, Math.sin(angle) * tableRadiusZ);
      fBasePos.setY(i, 0);
    } else {
      // Innere Punkte leicht facettenartig verschieben, aber sicher innerhalb der Ellipse halten
      const jx = x + (Math.random() - 0.5) * 0.72;
      const jz = z + (Math.random() - 0.5) * 0.72;
      const jNorm = getTableNormDist(jx, jz);
      if (jNorm < 0.94) {
        fBasePos.setX(i, jx);
        fBasePos.setZ(i, jz);
      }
      fBasePos.setY(i, (Math.random() - 0.5) * 0.045);
    }
  }

  const facetGeo = facetBaseGeo.toNonIndexed();
  facetGeo.computeVertexNormals();

  const fPos = facetGeo.attributes.position;
  const fColors = new Float32Array(fPos.count * 3);
  const facetMeta = [];

  const colorCenter = new THREE.Color("#f59611");
  const colorMid = new THREE.Color("#d9260b");
  const colorEdge = new THREE.Color("#5c0610");

  for (let i = 0; i < fPos.count; i += 3) {
    const x0 = fPos.getX(i);
    const z0 = fPos.getZ(i);
    const x1 = fPos.getX(i + 1);
    const z1 = fPos.getZ(i + 1);
    const x2 = fPos.getX(i + 2);
    const z2 = fPos.getZ(i + 2);

    const cx = (x0 + x1 + x2) / 3;
    const cz = (z0 + z1 + z2) / 3;
    const centerDist = getTableNormDist(cx, cz);

    // Dreiecke, deren Mittelpunkt außerhalb der Scheibe liegt, ausblenden (auf 0 schrumpfen)
    const outside = centerDist > 1.005;
    if (outside) {
      fPos.setXYZ(i, cx, -0.2, cz);
      fPos.setXYZ(i + 1, cx, -0.2, cz);
      fPos.setXYZ(i + 2, cx, -0.2, cz);
    }

    const baseColor = new THREE.Color();
    if (centerDist < 0.56) {
      baseColor.lerpColors(colorCenter, colorMid, Math.pow(centerDist / 0.56, 1.3));
    } else {
      const t = Math.min((centerDist - 0.56) / 0.44, 1);
      baseColor.lerpColors(colorMid, colorEdge, t);
    }

    if (!outside) {
      baseColor.offsetHSL(0, 0, (Math.random() - 0.5) * 0.15);
    }

    facetMeta.push({
      baseColor: baseColor.clone(),
      phase: Math.random() * Math.PI * 2,
      speed: 0.7 + Math.random() * 1.2,
      insideTable: !outside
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

  // 3. WARMES ZENTRALES LICHT UNTER DEM TISCH
  const centerGlowTex = createRadialTexture(
    "rgba(255, 220, 125, 0.36)",
    "rgba(255, 135, 20, 0.15)",
    "rgba(255, 80, 0, 0)"
  );
  const centerGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(12.0, 9.0),
    new THREE.MeshBasicMaterial({
      map: centerGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  centerGlow.rotation.x = -Math.PI / 2;
  centerGlow.position.set(0, 0.04, 0);
  scene.add(centerGlow);

  // 4. RUHIGE GLASSCHEIBE IN DER MITTE (MIT SCHALLPLATTEN-RILLEN & KANTE)
  function createGlassTableTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    const cx = 512;
    const cy = 512;

    ctx.clearRect(0, 0, 1024, 1024);

    const glassBody = ctx.createRadialGradient(cx, cy, 40, cx, cy, 495);
    glassBody.addColorStop(0.0, "rgba(255, 248, 230, 0.05)");
    glassBody.addColorStop(0.75, "rgba(255, 240, 210, 0.08)");
    glassBody.addColorStop(0.96, "rgba(255, 235, 195, 0.14)");
    glassBody.addColorStop(1.0, "rgba(255, 235, 195, 0.0)");

    ctx.fillStyle = glassBody;
    ctx.beginPath();
    ctx.arc(cx, cy, 495, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    for (let r = 240; r <= 482; r += 5) {
      const norm = (r - 240) / (482 - 240);
      const fade = Math.sin(norm * Math.PI);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 242, 210, ${fade * 0.08})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 490, 0, Math.PI * 2);
    ctx.clip();

    const sheen = ctx.createLinearGradient(120, 120, 900, 900);
    sheen.addColorStop(0.0, "rgba(255, 255, 255, 0.0)");
    sheen.addColorStop(0.32, "rgba(255, 255, 255, 0.0)");
    sheen.addColorStop(0.42, "rgba(255, 252, 240, 0.08)");
    sheen.addColorStop(0.5, "rgba(255, 255, 255, 0.0)");
    sheen.addColorStop(0.58, "rgba(255, 252, 240, 0.05)");
    sheen.addColorStop(0.68, "rgba(255, 255, 255, 0.0)");
    sheen.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");

    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 1024, 1024);
    ctx.restore();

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

  // 5. MUSIK-DARSTELLUNG OHNE NOTEN: SANFTE EQUALIZER-BÄLKEN IN EINEM BOGEN HINTER DEM TISCH
  const eqBars = [];
  const barCount = 36;
  const barGeo = new THREE.BoxGeometry(0.22, 0.06, 0.14);

  for (let i = 0; i < barCount; i++) {
    const t = i / (barCount - 1);
    const angle = Math.PI * 0.15 + t * Math.PI * 0.7; // Halbbogen nach hinten in den Nebel
    const radiusX = 11.5;
    const radiusZ = 8.2;

    const barMat = new THREE.MeshBasicMaterial({
      color: "#3b82f6",
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const bar = new THREE.Mesh(barGeo, barMat);
    bar.position.set(
      Math.cos(angle) * radiusX,
      0.04,
      -Math.sin(angle) * radiusZ - 1.5
    );
    bar.rotation.y = angle - Math.PI / 2;
    scene.add(bar);

    eqBars.push({
      mesh: bar,
      phase: i * 0.35,
      speed: 1.6 + (i % 5) * 0.25
    });
  }

  // 6. SANFTE BOKEH-LICHTPUNKTE IM DUNKELBLAUEN NEBEL
  const bokehTex = createRadialTexture(
    "rgba(130, 190, 255, 0.28)",
    "rgba(56, 120, 220, 0.10)",
    "rgba(20, 50, 120, 0)"
  );
  const bokehParticles = [];
  for (let i = 0; i < 16; i++) {
    const size = 2.0 + Math.random() * 2.8;
    const pMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: bokehTex,
        transparent: true,
        opacity: 0.12 + Math.random() * 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    pMesh.rotation.x = -Math.PI / 2;
    pMesh.position.set(
      (Math.random() - 0.5) * 44,
      0.06 + Math.random() * 0.04,
      -28 + Math.random() * 38
    );
    scene.add(pMesh);
    bokehParticles.push({
      mesh: pMesh,
      vx: (Math.random() - 0.5) * 0.25,
      vz: (Math.random() - 0.5) * 0.18,
      phase: Math.random() * Math.PI * 2
    });
  }

  // 7. ANIMATION LOOP
  const clock = new THREE.Clock();
  const tempColor = new THREE.Color();

  function animate() {
    currentAnimFrameId = requestAnimationFrame(animate);
    const delta = clock.getDelta();
    const time = clock.getElapsedTime();

    glassTableMat.opacity = 0.88 + Math.sin(time * 1.8) * 0.06;

    const pulse = 1 + Math.sin(time * 2.0) * 0.03;
    centerGlow.scale.set(pulse, pulse, 1);

    // Low-Poly Kristall-Facetten unter der Scheibe schimmern lassen
    const colorAttr = facetGeo.attributes.color;
    for (let i = 0; i < facetMeta.length; i++) {
      const meta = facetMeta[i];
      if (!meta.insideTable) continue;
      const shimmer = Math.sin(time * meta.speed + meta.phase) * 0.038;
      tempColor.copy(meta.baseColor).offsetHSL(0, 0, shimmer);
      const idx = i * 3;
      colorAttr.setXYZ(idx, tempColor.r, tempColor.g, tempColor.b);
      colorAttr.setXYZ(idx + 1, tempColor.r, tempColor.g, tempColor.b);
      colorAttr.setXYZ(idx + 2, tempColor.r, tempColor.g, tempColor.b);
    }
    colorAttr.needsUpdate = true;

    // Equalizer-Balken sanft im Bogen bewegen
    for (let i = 0; i < eqBars.length; i++) {
      const b = eqBars[i];
      const wave = 0.35 + Math.abs(Math.sin(time * b.speed + b.phase)) * 1.35;
      b.mesh.scale.set(1, wave, 1);
      b.mesh.position.y = 0.02 + wave * 0.03;
      b.mesh.material.opacity = 0.14 + Math.min(wave * 0.12, 0.24);
    }

    // Bokeh im dunkelblauen Nebel treiben lassen
    for (let i = 0; i < bokehParticles.length; i++) {
      const p = bokehParticles[i];
      p.mesh.position.x += p.vx * delta;
      p.mesh.position.z += p.vz * delta;
      p.mesh.material.opacity = 0.1 + Math.sin(time * 1.0 + p.phase) * 0.06;
      if (p.mesh.position.x > 25) p.mesh.position.x = -25;
      if (p.mesh.position.x < -25) p.mesh.position.x = 25;
      if (p.mesh.position.z > 15) p.mesh.position.z = -30;
      if (p.mesh.position.z < -30) p.mesh.position.z = 15;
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
