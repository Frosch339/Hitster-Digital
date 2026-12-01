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

  // Ovale Scheiben-Geometrie (etwas großzügiger, damit oben rechts nichts fehlt)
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

  // 2. GESCHLOSSENE LOW-POLY-FACETTEN UNTER DEM TISCH:
  // Nach außen hin immer leichter (heller/zarter), ohne Lücken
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
  const colorLightOuter = new THREE.Color("#ff9e5e"); // Leichter, warmer Außenrand unter dem Tisch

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
    if (centerDist < 0.5) {
      baseColor.lerpColors(colorCenter, colorMid, centerDist / 0.5);
    } else {
      // Nach außen hin heller/leichter werdend statt schwer und dunkel
      const outerT = Math.pow((centerDist - 0.5) / 0.5, 0.85);
      baseColor.lerpColors(colorMid, colorLightOuter, outerT * 0.65);
      baseColor.offsetHSL(0, -outerT * 0.25, outerT * 0.16);
    }

    // Kontrast/Schattierung nach außen sanft reduzieren ("immer leichter")
    const shadeStrength = 0.16 * (1 - centerDist * 0.65);
    baseColor.offsetHSL(0, 0, (Math.random() - 0.5) * shadeStrength);

    facetMeta.push({
      baseColor: baseColor.clone(),
      phase: Math.random() * Math.PI * 2,
      speed: 0.7 + Math.random() * 1.1,
      shimmerAmp: 0.04 * (1 - centerDist * 0.55)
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

  // 3. WEICHES ZENTRALES LICHT UNTER DEM TISCH
  const centerGlowTex = createRadialTexture(
    "rgba(255, 225, 140, 0.36)",
    "rgba(255, 145, 45, 0.15)",
    "rgba(255, 90, 20, 0)"
  );
  const centerGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(12.5, 9.5),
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

  // 4. RUHIGE GLASSCHEIBE IN DER MITTE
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

  // 5. NEBEL-WOLKEN & SANFTE LICHTPUNKTE (WIE IM VIDEO, IN THREE.JS)
  const mistCloudTex = createRadialTexture(
    "rgba(58, 125, 235, 0.24)",
    "rgba(24, 68, 155, 0.10)",
    "rgba(6, 16, 36, 0)"
  );
  const mistClouds = [];
  for (let i = 0; i < 14; i++) {
    const size = 12 + Math.random() * 14;
    const cloud = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size * 0.75),
      new THREE.MeshBasicMaterial({
        map: mistCloudTex,
        transparent: true,
        opacity: 0.22 + Math.random() * 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    cloud.rotation.x = -Math.PI / 2;
    cloud.position.set(
      (Math.random() - 0.5) * 38,
      0.03 + (i % 3) * 0.02,
      -24 + Math.random() * 34
    );
    scene.add(cloud);
    mistClouds.push({
      mesh: cloud,
      vx: (Math.random() - 0.5) * 0.22,
      vz: (Math.random() - 0.5) * 0.16,
      phase: Math.random() * Math.PI * 2
    });
  }

  // Feine, weiche Licht-/Bokeh-Funken wie im Video
  const sparkTex = createRadialTexture(
    "rgba(180, 225, 255, 0.65)",
    "rgba(70, 145, 255, 0.22)",
    "rgba(10, 40, 120, 0)"
  );
  const sparks = [];
  for (let i = 0; i < 22; i++) {
    const size = 0.6 + Math.random() * 1.3;
    const spark = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: sparkTex,
        transparent: true,
        opacity: 0.18 + Math.random() * 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    spark.rotation.x = -Math.PI / 2;
    spark.position.set(
      (Math.random() - 0.5) * 36,
      0.08 + Math.random() * 0.05,
      -22 + Math.random() * 32
    );
    scene.add(spark);
    sparks.push({
      mesh: spark,
      vx: (Math.random() - 0.5) * 0.32,
      vz: (Math.random() - 0.5) * 0.24,
      phase: Math.random() * Math.PI * 2
    });
  }

  // 6. ANIMATION LOOP
  const clock = new THREE.Clock();
  const tempColor = new THREE.Color();

  function animate() {
    currentAnimFrameId = requestAnimationFrame(animate);
    const delta = clock.getDelta();
    const time = clock.getElapsedTime();

    glassTableMat.opacity = 0.88 + Math.sin(time * 1.8) * 0.06;

    const pulse = 1 + Math.sin(time * 2.0) * 0.03;
    centerGlow.scale.set(pulse, pulse, 1);

    // Low-Poly-Facetten weich schimmern lassen
    const colorAttr = facetGeo.attributes.color;
    for (let i = 0; i < facetMeta.length; i++) {
      const meta = facetMeta[i];
      const shimmer = Math.sin(time * meta.speed + meta.phase) * meta.shimmerAmp;
      tempColor.copy(meta.baseColor).offsetHSL(0, 0, shimmer);
      const idx = i * 3;
      colorAttr.setXYZ(idx, tempColor.r, tempColor.g, tempColor.b);
      colorAttr.setXYZ(idx + 1, tempColor.r, tempColor.g, tempColor.b);
      colorAttr.setXYZ(idx + 2, tempColor.r, tempColor.g, tempColor.b);
    }
    colorAttr.needsUpdate = true;

    // Nebelwolken langsam ziehen lassen
    for (let i = 0; i < mistClouds.length; i++) {
      const c = mistClouds[i];
      c.mesh.position.x += c.vx * delta;
      c.mesh.position.z += c.vz * delta;
      c.mesh.material.opacity = 0.18 + Math.sin(time * 0.7 + c.phase) * 0.06;
      if (c.mesh.position.x > 24) c.mesh.position.x = -24;
      if (c.mesh.position.x < -24) c.mesh.position.x = 24;
      if (c.mesh.position.z > 14) c.mesh.position.z = -28;
      if (c.mesh.position.z < -28) c.mesh.position.z = 14;
    }

    // Sanfte Lichtpunkte treiben lassen
    for (let i = 0; i < sparks.length; i++) {
      const s = sparks[i];
      s.mesh.position.x += s.vx * delta;
      s.mesh.position.z += s.vz * delta;
      s.mesh.material.opacity = 0.14 + Math.sin(time * 1.4 + s.phase) * 0.14;
      if (s.mesh.position.x > 22) s.mesh.position.x = -22;
      if (s.mesh.position.x < -22) s.mesh.position.x = 22;
      if (s.mesh.position.z > 12) s.mesh.position.z = -26;
      if (s.mesh.position.z < -26) s.mesh.position.z = 12;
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
