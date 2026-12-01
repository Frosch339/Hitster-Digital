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

  const fogColor = new THREE.Color("#1f0308");
  const scene = new THREE.Scene();
  scene.background = fogColor.clone();
  scene.fog = new THREE.FogExp2(fogColor.getHex(), 0.02);

  // Mittige Ausrichtung auf (0, 0, 0)
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 150);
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

  // 1. WEITER NEBEL-BODEN AUSSERHALB / INS UNENDLICHE
  const groundGeo = new THREE.PlaneGeometry(220, 220, 64, 64);
  groundGeo.rotateX(-Math.PI / 2);

  const gPos = groundGeo.attributes.position;
  const gColors = new Float32Array(gPos.count * 3);
  const cOuterRed = new THREE.Color("#45040d");
  const cFog = fogColor.clone();
  const tmpColor = new THREE.Color();

  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    const dist = Math.hypot(x * 0.85, z * 1.1);

    if (dist > 9) {
      gPos.setY(i, -0.04 + Math.sin(x * 0.06) * Math.cos(z * 0.06) * 0.4);
    } else {
      gPos.setY(i, -0.04);
    }

    const t = Math.min(Math.max((dist - 7) / 28, 0), 1);
    tmpColor.lerpColors(cOuterRed, cFog, t);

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

  // 2. LOW-POLY KRISTALL-FACETTEN NUR IN DER MITTE UNTER DEM TISCH
  const facetBaseGeo = new THREE.PlaneGeometry(22, 16, 16, 12);
  facetBaseGeo.rotateX(-Math.PI / 2);

  const fBasePos = facetBaseGeo.attributes.position;
  for (let i = 0; i < fBasePos.count; i++) {
    const x = fBasePos.getX(i);
    const z = fBasePos.getZ(i);
    // Äußere Randpunkte ungestört lassen, damit der Übergang weich bleibt
    if (Math.abs(x) < 9.8 && Math.abs(z) < 6.8) {
      fBasePos.setX(i, x + (Math.random() - 0.5) * 1.25);
      fBasePos.setZ(i, z + (Math.random() - 0.5) * 1.25);
      fBasePos.setY(i, (Math.random() - 0.5) * 0.07);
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
    const cx = (fPos.getX(i) + fPos.getX(i + 1) + fPos.getX(i + 2)) / 3;
    const cz = (fPos.getZ(i) + fPos.getZ(i + 1) + fPos.getZ(i + 2)) / 3;
    const dist = Math.hypot(cx * 0.85, cz * 1.2);

    const baseColor = new THREE.Color();
    if (dist < 5.6) {
      baseColor.lerpColors(colorCenter, colorMid, Math.pow(dist / 5.6, 1.3));
    } else {
      const t = Math.min((dist - 5.6) / 6.5, 1);
      baseColor.lerpColors(colorMid, colorEdge, t);
    }

    const shadeOffset = (Math.random() - 0.5) * 0.16;
    baseColor.offsetHSL(0, 0, shadeOffset);

    facetMeta.push({
      baseColor: baseColor.clone(),
      phase: Math.random() * Math.PI * 2,
      speed: 0.7 + Math.random() * 1.2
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
    "rgba(255, 220, 125, 0.38)",
    "rgba(255, 135, 20, 0.16)",
    "rgba(255, 80, 0, 0)"
  );
  const centerGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(13.0, 10.0),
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

  // 4. ROTIERENDER RICHTUNGSRING MIT ZWEI PFEILEN
  function createDirectionRingTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    const cx = 512;
    const cy = 512;
    const radius = 365;

    ctx.clearRect(0, 0, 1024, 1024);

    for (let i = 0; i < 2; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(i * Math.PI);

      const segments = 50;
      const startAngle = -0.35 * Math.PI;
      const endAngle = 0.38 * Math.PI;

      for (let s = 0; s < segments; s++) {
        const t1 = s / segments;
        const t2 = (s + 1) / segments;
        const a1 = startAngle + (endAngle - startAngle) * t1;
        const a2 = startAngle + (endAngle - startAngle) * t2;

        ctx.beginPath();
        ctx.arc(0, 0, radius, a1, a2 + 0.015);
        ctx.strokeStyle = `rgba(255, 250, 225, ${0.06 + t1 * 0.68})`;
        ctx.lineWidth = 26;
        ctx.lineCap = "butt";
        ctx.stroke();
      }

      const tipX = Math.cos(endAngle) * radius;
      const tipY = Math.sin(endAngle) * radius;
      ctx.save();
      ctx.translate(tipX, tipY);
      ctx.rotate(endAngle + Math.PI / 2);

      ctx.shadowColor = "rgba(255, 225, 130, 0.9)";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "rgba(255, 252, 235, 0.9)";
      ctx.beginPath();
      ctx.moveTo(34, 0);
      ctx.lineTo(-18, -32);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-18, 32);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const ringGroup = new THREE.Group();
  ringGroup.scale.set(1.18, 1, 0.92);
  ringGroup.position.set(0, 0.07, 0);
  scene.add(ringGroup);

  const ringMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(9.6, 9.6),
    new THREE.MeshBasicMaterial({
      map: createDirectionRingTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringGroup.add(ringMesh);

  let turnDirection = -1;
  window.setBoardDirection = function (clockwise = true) {
    turnDirection = clockwise ? -1 : 1;
    ringMesh.scale.x = clockwise ? 1 : -1;
  };

  // 5. RUHIGE GLASSCHEIBE IN DER MITTE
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
    for (let r = 270; r <= 482; r += 5) {
      const norm = (r - 270) / (482 - 270);
      const fade = Math.sin(norm * Math.PI);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 242, 210, ${fade * 0.075})`;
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

  // 6. MUSIK-SCHALLWELLEN & SCHWEBENDE NOTEN IM NEBEL AUSSERHALB
  const soundWaves = [];
  for (let i = 0; i < 3; i++) {
    const waveRing = new THREE.Mesh(
      new THREE.RingGeometry(8.2, 8.34, 96),
      new THREE.MeshBasicMaterial({
        color: "#ff9b38",
        transparent: true,
        opacity: 0.09,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    waveRing.rotation.x = -Math.PI / 2;
    waveRing.scale.set(1.18, 0.92, 1);
    waveRing.position.set(0, 0.03, 0);
    scene.add(waveRing);
    soundWaves.push({ mesh: waveRing, offset: i / 3 });
  }

  function createNoteTexture(glyph) {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 128, 128);
    ctx.font = "600 72px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255, 224, 175, 0.55)";
    ctx.fillText(glyph, 64, 68);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const noteTextures = [
    createNoteTexture("♪"),
    createNoteTexture("♫")
  ];

  const musicNotes = [];
  for (let i = 0; i < 16; i++) {
    const mat = new THREE.SpriteMaterial({
      map: noteTextures[i % noteTextures.length],
      transparent: true,
      opacity: 0.11 + Math.random() * 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(mat);

    const angle = (i / 16) * Math.PI * 2 + Math.random() * 0.35;
    const radius = 12 + Math.random() * 28;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius - 6;
    const y = 1.2 + Math.random() * 5.0;

    sprite.position.set(x, y, z);
    const s = 1.1 + Math.random() * 1.4;
    sprite.scale.set(s, s, 1);

    scene.add(sprite);
    musicNotes.push({
      sprite,
      baseY: y,
      speedY: 0.2 + Math.random() * 0.25,
      driftX: (Math.random() - 0.5) * 0.2,
      phase: Math.random() * Math.PI * 2
    });
  }

  // 7. AKTIVER SPIELER SPOTLIGHT
  const playerSpots = [
    { x: -7.5, z: -3.8 },
    { x: 5.5, z: -4.2 },
    { x: 8.2, z: -2.2 },
    { x: -6.5, z: 4.5 }
  ];

  const spotlightTex = createRadialTexture(
    "rgba(255, 245, 190, 0.72)",
    "rgba(255, 180, 50, 0.26)",
    "rgba(255, 110, 0, 0)"
  );
  const activeSpotMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7.5, 6.5),
    new THREE.MeshBasicMaterial({
      map: spotlightTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  activeSpotMesh.rotation.x = -Math.PI / 2;
  activeSpotMesh.position.set(playerSpots[0].x, 0.06, playerSpots[0].z);
  scene.add(activeSpotMesh);

  const targetSpot = new THREE.Vector3(playerSpots[0].x, 0.06, playerSpots[0].z);
  window.setActivePlayerSpot = function (playerIndex) {
    const spot = playerSpots[playerIndex % playerSpots.length];
    targetSpot.set(spot.x, 0.06, spot.z);
  };

  // 8. SANFTE BOKEH-PARTIKEL
  const bokehTex = createRadialTexture(
    "rgba(255, 225, 165, 0.36)",
    "rgba(255, 130, 50, 0.12)",
    "rgba(255, 70, 15, 0)"
  );
  const bokehParticles = [];
  for (let i = 0; i < 18; i++) {
    const size = 1.6 + Math.random() * 2.5;
    const pMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: bokehTex,
        transparent: true,
        opacity: 0.12 + Math.random() * 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    pMesh.rotation.x = -Math.PI / 2;
    pMesh.position.set(
      (Math.random() - 0.5) * 42,
      0.08 + Math.random() * 0.04,
      -26 + Math.random() * 36
    );
    scene.add(pMesh);
    bokehParticles.push({
      mesh: pMesh,
      vx: (Math.random() - 0.5) * 0.3,
      vz: (Math.random() - 0.5) * 0.2,
      phase: Math.random() * Math.PI * 2
    });
  }

  // 9. ANIMATION LOOP
  const clock = new THREE.Clock();
  let lastAutoSwitch = 0;
  let currentAutoPlayer = 0;
  const tempColor = new THREE.Color();

  function animate() {
    currentAnimFrameId = requestAnimationFrame(animate);
    const delta = clock.getDelta();
    const time = clock.getElapsedTime();

    ringMesh.rotation.z += turnDirection * delta * 0.42;
    glassTableMat.opacity = 0.86 + Math.sin(time * 1.8) * 0.08;

    const pulse = 1 + Math.sin(time * 2.0) * 0.03;
    centerGlow.scale.set(pulse, pulse, 1);

    // Low-Poly Kristall-Dreiecke unter dem Tisch schimmern lassen
    const colorAttr = facetGeo.attributes.color;
    for (let i = 0; i < facetMeta.length; i++) {
      const meta = facetMeta[i];
      const shimmer = Math.sin(time * meta.speed + meta.phase) * 0.038;
      tempColor.copy(meta.baseColor).offsetHSL(0, 0, shimmer);
      const idx = i * 3;
      colorAttr.setXYZ(idx, tempColor.r, tempColor.g, tempColor.b);
      colorAttr.setXYZ(idx + 1, tempColor.r, tempColor.g, tempColor.b);
      colorAttr.setXYZ(idx + 2, tempColor.r, tempColor.g, tempColor.b);
    }
    colorAttr.needsUpdate = true;

    for (let i = 0; i < soundWaves.length; i++) {
      const w = soundWaves[i];
      const progress = (time * 0.1 + w.offset) % 1;
      const scaleXY = 1 + progress * 2.6;
      w.mesh.scale.set(1.18 * scaleXY, 0.92 * scaleXY, 1);
      w.mesh.material.opacity = (1 - progress) * 0.11;
    }

    for (let i = 0; i < musicNotes.length; i++) {
      const n = musicNotes[i];
      n.sprite.position.y = n.baseY + Math.sin(time * n.speedY + n.phase) * 0.45;
      n.sprite.position.x += n.driftX * delta;
      if (n.sprite.position.x > 26) n.sprite.position.x = -26;
      if (n.sprite.position.x < -26) n.sprite.position.x = 26;
    }

    for (let i = 0; i < bokehParticles.length; i++) {
      const p = bokehParticles[i];
      p.mesh.position.x += p.vx * delta;
      p.mesh.position.z += p.vz * delta;
      p.mesh.material.opacity = 0.1 + Math.sin(time * 1.1 + p.phase) * 0.07;
      if (p.mesh.position.x > 24) p.mesh.position.x = -24;
      if (p.mesh.position.x < -24) p.mesh.position.x = 24;
      if (p.mesh.position.z > 14) p.mesh.position.z = -28;
      if (p.mesh.position.z < -28) p.mesh.position.z = 14;
    }

    activeSpotMesh.position.lerp(targetSpot, 0.08);
    const spotScale = 1 + Math.sin(time * 4) * 0.05;
    activeSpotMesh.scale.set(spotScale, spotScale, 1);

    if (time - lastAutoSwitch > 2.5) {
      lastAutoSwitch = time;
      currentAutoPlayer = (currentAutoPlayer + 1) % playerSpots.length;
      window.setActivePlayerSpot(currentAutoPlayer);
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
