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

  const fogColor = new THREE.Color("#1a0207");
  const scene = new THREE.Scene();
  scene.background = fogColor.clone();
  scene.fog = new THREE.FogExp2(fogColor.getHex(), 0.024);

  // Mittige Ausrichtung auf (0, 0, 0)
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 150);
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

  // Hilfsfunktion: Normalisierter Abstand zur ovalen Glasscheibe
  // <= 1.0 bedeutet: liegt innerhalb / unter der Scheibe
  const tableRadiusX = 7.25;
  const tableRadiusZ = 5.05;
  function getTableNormDist(x, z) {
    return Math.hypot(x / tableRadiusX, z / tableRadiusZ);
  }

  // 1. WEITER NEBEL-BODEN AUSSERHALB INS UNENDLICHE
  const groundGeo = new THREE.PlaneGeometry(240, 240, 64, 64);
  groundGeo.rotateX(-Math.PI / 2);

  const gPos = groundGeo.attributes.position;
  const gColors = new Float32Array(gPos.count * 3);
  const cFog = fogColor.clone();

  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    const normDist = getTableNormDist(x, z);
    gPos.setY(
      i,
      normDist > 1.15
        ? -0.05 + Math.sin(x * 0.06) * Math.cos(z * 0.06) * 0.45
        : -0.05
    );

    gColors[i * 3] = cFog.r;
    gColors[i * 3 + 1] = cFog.g;
    gColors[i * 3 + 2] = cFog.b;
  }
  groundGeo.setAttribute("color", new THREE.BufferAttribute(gColors, 3));

  const groundMesh = new THREE.Mesh(
    groundGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true })
  );
  scene.add(groundMesh);

  // 2. LOW-POLY KRISTALL-FACETTEN NUR UNTER DER RUNDEN/OVALEN SCHEIBE
  const facetBaseGeo = new THREE.PlaneGeometry(16, 12, 18, 14);
  facetBaseGeo.rotateX(-Math.PI / 2);

  const fBasePos = facetBaseGeo.attributes.position;
  for (let i = 0; i < fBasePos.count; i++) {
    const x = fBasePos.getX(i);
    const z = fBasePos.getZ(i);
    const normDist = getTableNormDist(x, z);

    // Eckpunkte außerhalb der Scheibe auf den Scheibenrand ziehen,
    // damit kein eckiges Netz über die runde Scheibe hinausragt
    if (normDist > 1.0) {
      const scale = 1.0 / normDist;
      fBasePos.setX(i, x * scale);
      fBasePos.setZ(i, z * scale);
    } else if (normDist > 0.15) {
      const jx = x + (Math.random() - 0.5) * 0.85;
      const jz = z + (Math.random() - 0.5) * 0.85;
      const jNorm = getTableNormDist(jx, jz);
      if (jNorm <= 1.0) {
        fBasePos.setX(i, jx);
        fBasePos.setZ(i, jz);
      }
      fBasePos.setY(i, (Math.random() - 0.5) * 0.05);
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

    const maxVertexDist = Math.max(
      getTableNormDist(x0, z0),
      getTableNormDist(x1, z1),
      getTableNormDist(x2, z2)
    );
    const centerDist = getTableNormDist(cx, cz);

    const baseColor = new THREE.Color();
    // Dreiecke, die außerhalb der Scheibe liegen, in den dunklen Nebel setzen
    if (maxVertexDist > 1.01) {
      baseColor.copy(cFog);
    } else if (centerDist < 0.55) {
      baseColor.lerpColors(colorCenter, colorMid, Math.pow(centerDist / 0.55, 1.3));
    } else {
      const t = Math.min((centerDist - 0.55) / 0.45, 1);
      baseColor.lerpColors(colorMid, colorEdge, t);
    }

    const insideTable = maxVertexDist <= 1.01;
    if (insideTable) {
      baseColor.offsetHSL(0, 0, (Math.random() - 0.5) * 0.15);
    }

    facetMeta.push({
      baseColor: baseColor.clone(),
      phase: Math.random() * Math.PI * 2,
      speed: 0.7 + Math.random() * 1.2,
      insideTable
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
      new THREE.RingGeometry(8.5, 8.64, 96),
      new THREE.MeshBasicMaterial({
        color: "#ff9b38",
        transparent: true,
        opacity: 0.08,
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
    ctx.fillStyle = "rgba(255, 224, 175, 0.5)";
    ctx.fillText(glyph, 64, 68);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const noteTextures = [createNoteTexture("♪"), createNoteTexture("♫")];
  const musicNotes = [];
  for (let i = 0; i < 14; i++) {
    const mat = new THREE.SpriteMaterial({
      map: noteTextures[i % noteTextures.length],
      transparent: true,
      opacity: 0.09 + Math.random() * 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(mat);

    const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.35;
    const radius = 13 + Math.random() * 28;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius - 6;
    const y = 1.4 + Math.random() * 4.5;

    sprite.position.set(x, y, z);
    const s = 1.1 + Math.random() * 1.3;
    sprite.scale.set(s, s, 1);

    scene.add(sprite);
    musicNotes.push({
      sprite,
      baseY: y,
      speedY: 0.2 + Math.random() * 0.22,
      driftX: (Math.random() - 0.5) * 0.18,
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
    "rgba(255, 225, 165, 0.34)",
    "rgba(255, 130, 50, 0.11)",
    "rgba(255, 70, 15, 0)"
  );
  const bokehParticles = [];
  for (let i = 0; i < 16; i++) {
    const size = 1.6 + Math.random() * 2.4;
    const pMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: bokehTex,
        transparent: true,
        opacity: 0.1 + Math.random() * 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    pMesh.rotation.x = -Math.PI / 2;
    pMesh.position.set(
      (Math.random() - 0.5) * 40,
      0.08 + Math.random() * 0.04,
      -26 + Math.random() * 34
    );
    scene.add(pMesh);
    bokehParticles.push({
      mesh: pMesh,
      vx: (Math.random() - 0.5) * 0.28,
      vz: (Math.random() - 0.5) * 0.18,
      phase: Math.random() * Math.PI * 2
    });
  }

  // 8b. HITSTER 3D-KARTEN & TIMELINE AUF DER GLASSCHEIBE
  function createCardFrontTexture({ year, artist, title, accent = "#d9260b" }) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    // Kartenhintergrund (Retro-Creme)
    ctx.fillStyle = "#f6f1e7";
    ctx.fillRect(0, 0, 512, 512);

    // Feiner Innenrahmen
    ctx.strokeStyle = accent;
    ctx.lineWidth = 14;
    ctx.strokeRect(22, 22, 468, 468);

    // Interpret oben
    ctx.fillStyle = "#1c1917";
    ctx.font = "700 32px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(artist, 256, 95, 410);

    // Große Jahreszahl in der Mitte
    ctx.fillStyle = accent;
    ctx.font = "900 132px sans-serif";
    ctx.fillText(String(year), 256, 262);

    // Songtitel unten
    ctx.fillStyle = "#44403c";
    ctx.font = "600 28px sans-serif";
    ctx.fillText(title, 256, 415, 410);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createCardBackTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#141218";
    ctx.fillRect(0, 0, 512, 512);

    // Vinyl-Rillen
    for (let r = 70; r <= 220; r += 16) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 200, 110, 0.16)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Außenrahmen & Mittel-Label
    ctx.strokeStyle = "#f59611";
    ctx.lineWidth = 12;
    ctx.strokeRect(22, 22, 468, 468);

    ctx.fillStyle = "#f59611";
    ctx.beginPath();
    ctx.arc(256, 256, 56, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#141218";
    ctx.font = "900 36px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("♪", 256, 258);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const cardBackTex = createCardBackTexture();
  const cardEdgeMat = new THREE.MeshStandardMaterial({ color: "#e7dec8", roughness: 0.6 });
  const cardBackMat = new THREE.MeshStandardMaterial({ map: cardBackTex, roughness: 0.45 });

  // Licht für 3D-Karten & Schattenwirkung
  const dirLight = new THREE.DirectionalLight("#fff5e4", 1.8);
  dirLight.position.set(4, 14, 8);
  scene.add(dirLight);
  scene.add(new THREE.AmbientLight("#ffd8a8", 0.75));

  function createHitsterCard(data, faceUp = true) {
    const frontMat = new THREE.MeshStandardMaterial({
      map: createCardFrontTexture(data),
      roughness: 0.4
    });
    // BoxGeometry: [rechts, links, oben (Vorderseite), unten (Rückseite), vorne, hinten]
    const materials = [
      cardEdgeMat,
      cardEdgeMat,
      frontMat,
      cardBackMat,
      cardEdgeMat,
      cardEdgeMat
    ];
    const card = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.03, 1.35), materials);
    card.rotation.x = faceUp ? 0 : Math.PI;
    return card;
  }

  // Zentraler Nachziehstapel in der Tischmitte
  const deckGroup = new THREE.Group();
  deckGroup.position.set(0, 0.14, 0);
  scene.add(deckGroup);

  for (let i = 0; i < 14; i++) {
    const stackCard = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.028, 1.4),
      [cardEdgeMat, cardEdgeMat, cardBackMat, cardBackMat, cardEdgeMat, cardEdgeMat]
    );
    stackCard.position.y = i * 0.03;
    stackCard.rotation.y = (Math.random() - 0.5) * 0.06;
    deckGroup.add(stackCard);
  }

  // Beispiel-Timeline vor dem vorderen Spieler (unten am Tisch)
  const timelineCards = [
    { year: 1977, artist: "Queen", title: "We Will Rock You", accent: "#ea580c" },
    { year: 1985, artist: "a-ha", title: "Take On Me", accent: "#db2777" },
    { year: 1999, artist: "Prince", title: "1999", accent: "#7c3aed" },
    { year: 2013, artist: "Daft Punk", title: "Get Lucky", accent: "#0284c7" }
  ];

  const timelineGroup = new THREE.Group();
  timelineGroup.position.set(0, 0.14, 3.15);
  scene.add(timelineGroup);

  timelineCards.forEach((song, idx) => {
    const card = createHitsterCard(song, true);
    const offset = (idx - (timelineCards.length - 1) / 2) * 1.65;
    card.position.set(offset, 0, Math.abs(offset) * -0.06);
    card.rotation.y = -offset * 0.05;
    timelineGroup.add(card);
  });

  // Aktive Ratekarte (schwebt verdeckt neben dem Deck und kann per Flip aufgedeckt werden)
  const activeGuessCard = createHitsterCard(
    { year: 1991, artist: "Nirvana", title: "Smells Like Teen Spirit", accent: "#059669" },
    false
  );
  activeGuessCard.position.set(2.1, 0.45, 0.4);
  scene.add(activeGuessCard);

  let revealProgress = 0;
  let isRevealing = false;
  window.revealActiveCard = function () {
    isRevealing = true;
    revealProgress = 0;
  };

  // 8b. HITSTER 3D-KARTEN & TIMELINE AUF DER GLASSCHEIBE
  function createCardFrontTexture({ year, artist, title, accent = "#d9260b" }) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    // Kartenhintergrund (Retro-Creme)
    ctx.fillStyle = "#f6f1e7";
    ctx.fillRect(0, 0, 512, 512);

    // Feiner Innenrahmen
    ctx.strokeStyle = accent;
    ctx.lineWidth = 14;
    ctx.strokeRect(22, 22, 468, 468);

    // Interpret oben
    ctx.fillStyle = "#1c1917";
    ctx.font = "700 32px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(artist, 256, 95, 410);

    // Große Jahreszahl in der Mitte
    ctx.fillStyle = accent;
    ctx.font = "900 132px sans-serif";
    ctx.fillText(String(year), 256, 262);

    // Songtitel unten
    ctx.fillStyle = "#44403c";
    ctx.font = "600 28px sans-serif";
    ctx.fillText(title, 256, 415, 410);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createCardBackTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#141218";
    ctx.fillRect(0, 0, 512, 512);

    // Vinyl-Rillen
    for (let r = 70; r <= 220; r += 16) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 200, 110, 0.16)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Außenrahmen & Mittel-Label
    ctx.strokeStyle = "#f59611";
    ctx.lineWidth = 12;
    ctx.strokeRect(22, 22, 468, 468);

    ctx.fillStyle = "#f59611";
    ctx.beginPath();
    ctx.arc(256, 256, 56, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#141218";
    ctx.font = "900 36px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("♪", 256, 258);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const cardBackTex = createCardBackTexture();
  const cardEdgeMat = new THREE.MeshStandardMaterial({ color: "#e7dec8", roughness: 0.6 });
  const cardBackMat = new THREE.MeshStandardMaterial({ map: cardBackTex, roughness: 0.45 });

  // Licht für 3D-Karten & Schattenwirkung
  const dirLight = new THREE.DirectionalLight("#fff5e4", 1.8);
  dirLight.position.set(4, 14, 8);
  scene.add(dirLight);
  scene.add(new THREE.AmbientLight("#ffd8a8", 0.75));

  function createHitsterCard(data, faceUp = true) {
    const frontMat = new THREE.MeshStandardMaterial({
      map: createCardFrontTexture(data),
      roughness: 0.4
    });
    // BoxGeometry: [rechts, links, oben (Vorderseite), unten (Rückseite), vorne, hinten]
    const materials = [
      cardEdgeMat,
      cardEdgeMat,
      frontMat,
      cardBackMat,
      cardEdgeMat,
      cardEdgeMat
    ];
    const card = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.03, 1.35), materials);
    card.rotation.x = faceUp ? 0 : Math.PI;
    return card;
  }

  // Zentraler Nachziehstapel in der Tischmitte
  const deckGroup = new THREE.Group();
  deckGroup.position.set(0, 0.14, 0);
  scene.add(deckGroup);

  for (let i = 0; i < 14; i++) {
    const stackCard = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.028, 1.4),
      [cardEdgeMat, cardEdgeMat, cardBackMat, cardBackMat, cardEdgeMat, cardEdgeMat]
    );
    stackCard.position.y = i * 0.03;
    stackCard.rotation.y = (Math.random() - 0.5) * 0.06;
    deckGroup.add(stackCard);
  }

  // Beispiel-Timeline vor dem vorderen Spieler (unten am Tisch)
  const timelineCards = [
    { year: 1977, artist: "Queen", title: "We Will Rock You", accent: "#ea580c" },
    { year: 1985, artist: "a-ha", title: "Take On Me", accent: "#db2777" },
    { year: 1999, artist: "Prince", title: "1999", accent: "#7c3aed" },
    { year: 2013, artist: "Daft Punk", title: "Get Lucky", accent: "#0284c7" }
  ];

  const timelineGroup = new THREE.Group();
  timelineGroup.position.set(0, 0.14, 3.15);
  scene.add(timelineGroup);

  timelineCards.forEach((song, idx) => {
    const card = createHitsterCard(song, true);
    const offset = (idx - (timelineCards.length - 1) / 2) * 1.65;
    card.position.set(offset, 0, Math.abs(offset) * -0.06);
    card.rotation.y = -offset * 0.05;
    timelineGroup.add(card);
  });

  // Aktive Ratekarte (schwebt verdeckt neben dem Deck und kann per Flip aufgedeckt werden)
  const activeGuessCard = createHitsterCard(
    { year: 1991, artist: "Nirvana", title: "Smells Like Teen Spirit", accent: "#059669" },
    false
  );
  activeGuessCard.position.set(2.1, 0.45, 0.4);
  scene.add(activeGuessCard);

  let revealProgress = 0;
  let isRevealing = false;
  window.revealActiveCard = function () {
    isRevealing = true;
    revealProgress = 0;
  };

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

    for (let i = 0; i < soundWaves.length; i++) {
      const w = soundWaves[i];
      const progress = (time * 0.1 + w.offset) % 1;
      const scaleXY = 1 + progress * 2.6;
      w.mesh.scale.set(1.18 * scaleXY, 0.92 * scaleXY, 1);
      w.mesh.material.opacity = (1 - progress) * 0.1;
    }

    for (let i = 0; i < musicNotes.length; i++) {
      const n = musicNotes[i];
      n.sprite.position.y = n.baseY + Math.sin(time * n.speedY + n.phase) * 0.42;
      n.sprite.position.x += n.driftX * delta;
      if (n.sprite.position.x > 26) n.sprite.position.x = -26;
      if (n.sprite.position.x < -26) n.sprite.position.x = 26;
    }

    for (let i = 0; i < bokehParticles.length; i++) {
      const p = bokehParticles[i];
      p.mesh.position.x += p.vx * delta;
      p.mesh.position.z += p.vz * delta;
      p.mesh.material.opacity = 0.09 + Math.sin(time * 1.1 + p.phase) * 0.06;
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
