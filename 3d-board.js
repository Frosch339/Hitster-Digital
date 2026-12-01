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

  // 1. SZENE, KAMERA & RENDERER (Audiophile Lounge & Stage)
  const bgColor = new THREE.Color("#0f121a");
  const scene = new THREE.Scene();
  scene.background = bgColor.clone();
  scene.fog = new THREE.FogExp2(bgColor.getHex(), 0.02);

  const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 120);
  camera.position.set(0, 10.6, 11.8);
  camera.lookAt(0, 0.2, 0.25);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

  // 2. BELEUCHTUNG (Warmes Röhren-/LED-Licht + wandernder Spieler-Spot)
  scene.add(new THREE.HemisphereLight("#dbeafe", "#141018", 0.65));

  const mainLight = new THREE.DirectionalLight("#fff1dc", 2.0);
  mainLight.position.set(2.5, 14, 7.5);
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.set(2048, 2048);
  mainLight.shadow.camera.near = 2;
  mainLight.shadow.camera.far = 35;
  mainLight.shadow.camera.left = -12;
  mainLight.shadow.camera.right = 12;
  mainLight.shadow.camera.top = 10;
  mainLight.shadow.camera.bottom = -10;
  mainLight.shadow.bias = -0.0005;
  scene.add(mainLight);

  const stageWarmLight = new THREE.PointLight("#ff9b3d", 7, 18, 1.4);
  stageWarmLight.position.set(0, 2.8, 0.4);
  scene.add(stageWarmLight);

  // 3. SUBTILE SCHALLPLATTENRILLEN-FLÄCHE IM HINTERGRUND
  function makeGrooveBackdropTex() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#10131c";
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
    ctx.lineWidth = 1.2;
    for (let r = 24; r <= 340; r += 8) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = maxAniso;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const grooveFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 46),
    new THREE.MeshBasicMaterial({ map: makeGrooveBackdropTex(), transparent: true, opacity: 0.75 })
  );
  grooveFloor.rotation.x = -Math.PI / 2;
  grooveFloor.position.set(0, -0.35, -2);
  scene.add(grooveFloor);

  // 4. STAGE-BÜHNE (Matte Studio-Oberfläche & warmes LED-Band)
  function roundedRectShape(w, h, r) {
    const s = new THREE.Shape();
    const x = -w / 2;
    const y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }

  function makeMatteStageTex() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#171a24";
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 12000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 22 + Math.floor(Math.random() * 14);
      ctx.fillStyle = `rgb(${v}, ${v + 3}, ${v + 9})`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }

    const grad = ctx.createRadialGradient(256, 256, 40, 256, 256, 340);
    grad.addColorStop(0, "rgba(255, 196, 120, 0.08)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0.45)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = maxAniso;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const stageGroup = new THREE.Group();
  scene.add(stageGroup);

  const stageOuterGeo = new THREE.ExtrudeGeometry(roundedRectShape(15.4, 8.8, 0.9), {
    depth: 0.36,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.08,
    bevelThickness: 0.06
  });
  stageOuterGeo.rotateX(Math.PI / 2);

  const stageBase = new THREE.Mesh(
    stageOuterGeo,
    new THREE.MeshStandardMaterial({
      color: "#1b1f2b",
      roughness: 0.65,
      metalness: 0.25
    })
  );
  stageBase.position.y = 0.22;
  stageBase.receiveShadow = true;
  stageGroup.add(stageBase);

  const stageDeck = new THREE.Mesh(
    new THREE.BoxGeometry(14.2, 0.08, 7.6),
    new THREE.MeshStandardMaterial({
      map: makeMatteStageTex(),
      roughness: 0.88,
      metalness: 0.05
    })
  );
  stageDeck.position.set(0, 0.22, 0);
  stageDeck.receiveShadow = true;
  stageGroup.add(stageDeck);

  // Warmes LED-Band vorne & hinten auf der Bühne
  const ledMat = new THREE.MeshBasicMaterial({ color: "#ffb86c" });
  const ledTop = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.025, 0.035), ledMat);
  ledTop.position.set(0, 0.27, -3.55);
  stageGroup.add(ledTop);

  const ledBottom = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.025, 0.035), ledMat);
  ledBottom.position.set(0, 0.27, 3.55);
  stageGroup.add(ledBottom);

  // 5. AUDIO-STAGE & ROTIERENDE VINYL-SCHEIBE
  function makeVinylTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#111318";
    ctx.fillRect(0, 0, 512, 512);

    ctx.beginPath();
    ctx.arc(256, 256, 244, 0, Math.PI * 2);
    ctx.fillStyle = "#151821";
    ctx.fill();

    for (let r = 92; r <= 232; r += 10) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.strokeStyle = r % 20 === 0 ? "rgba(255, 195, 110, 0.16)" : "rgba(255, 255, 255, 0.06)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(256, 256, 74, 0, Math.PI * 2);
    ctx.fillStyle = "#e07a22";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(256, 256, 14, 0, Math.PI * 2);
    ctx.fillStyle = "#171a24";
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = maxAniso;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const vinylDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.65, 1.65, 0.02, 48),
    new THREE.MeshStandardMaterial({
      map: makeVinylTexture(),
      roughness: 0.3,
      metalness: 0.25
    })
  );
  vinylDisc.position.set(0, 0.275, -1.95);
  vinylDisc.receiveShadow = true;
  stageGroup.add(vinylDisc);

  // 6. RETRO-SLEEVE HITSTER-KARTEN (1024x1024, Jahrzehnt-Akzente, Vinyl-Rückseite)
  function getDecadeAccent(year) {
    const decade = Math.floor(Number(year) / 10) * 10;
    if (decade <= 1960) return "#c2410c";
    if (decade === 1970) return "#ea580c";
    if (decade === 1980) return "#db2777";
    if (decade === 1990) return "#0d9488";
    if (decade === 2000) return "#2563eb";
    return "#7c3aed";
  }

  function makeCardFrontTex(song) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    const accent = song.accent || getDecadeAccent(song.year);

    ctx.fillStyle = "#f5efe6";
    ctx.fillRect(0, 0, 1024, 1024);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 22;
    ctx.strokeRect(42, 42, 940, 940);

    ctx.fillStyle = "#1c1917";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 62px sans-serif";
    ctx.fillText(song.artist || "", 512, 175, 840);

    ctx.fillStyle = accent;
    ctx.font = "900 280px sans-serif";
    ctx.fillText(String(song.year || ""), 512, 520);

    ctx.fillStyle = "#44403c";
    ctx.font = "italic 600 54px sans-serif";
    ctx.fillText(song.title || "", 512, 845, 840);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = maxAniso;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeCardBackTex() {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#14111a";
    ctx.fillRect(0, 0, 1024, 1024);

    const rings = ["#f59e0b", "#ec4899", "#38bdf8", "#10b981"];
    rings.forEach((col, i) => {
      ctx.beginPath();
      ctx.arc(512, 512, 215 + i * 42, 0, Math.PI * 2);
      ctx.strokeStyle = col;
      ctx.lineWidth = 14;
      ctx.stroke();
    });

    ctx.fillStyle = "#f5efe6";
    ctx.font = "900 124px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("HITSTER", 512, 518);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = maxAniso;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const cardBackMat = new THREE.MeshStandardMaterial({
    map: makeCardBackTex(),
    roughness: 0.35
  });
  const cardEdgeMat = new THREE.MeshStandardMaterial({
    color: "#e6dec8",
    roughness: 0.65
  });

  function create3DCard(song, faceUp = true) {
    const frontMat = new THREE.MeshStandardMaterial({
      map: makeCardFrontTex(song),
      roughness: 0.42
    });
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.03, 1.42),
      [cardEdgeMat, cardEdgeMat, frontMat, cardBackMat, cardEdgeMat, cardEdgeMat]
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.rotation.x = faceUp ? 0 : Math.PI;
    return mesh;
  }

  // Verdeckter Nachziehstapel links unten
  const deckGroup = new THREE.Group();
  deckGroup.position.set(-4.8, 0.27, 1.95);
  stageGroup.add(deckGroup);

  for (let i = 0; i < 12; i++) {
    const stackCard = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.028, 1.42),
      [cardEdgeMat, cardEdgeMat, cardBackMat, cardBackMat, cardEdgeMat, cardEdgeMat]
    );
    stackCard.position.y = i * 0.03;
    stackCard.rotation.y = (Math.random() - 0.5) * 0.06;
    stackCard.castShadow = true;
    deckGroup.add(stackCard);
  }

  // 7. DYNAMISCHE TIMELINE MIT '+'-SLOTS & LIVE-VORSCHAU
  function makePlusSlotTex(highlighted = false) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = highlighted ? "rgba(251, 191, 36, 0.22)" : "rgba(255, 255, 255, 0.05)";
    ctx.fillRect(24, 24, 464, 464);

    ctx.strokeStyle = highlighted ? "#fbbf24" : "rgba(255, 224, 160, 0.48)";
    ctx.lineWidth = highlighted ? 18 : 10;
    ctx.strokeRect(24, 24, 464, 464);

    ctx.fillStyle = highlighted ? "#fde68a" : "rgba(255, 242, 210, 0.82)";
    ctx.font = "300 190px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("+", 256, 268);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = maxAniso;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const slotNormalTex = makePlusSlotTex(false);
  const slotActiveTex = makePlusSlotTex(true);

  const timelineGroup = new THREE.Group();
  timelineGroup.position.set(0.35, 0.27, 0.25);
  stageGroup.add(timelineGroup);

  const timelineSongs = [
    { year: 1965, artist: "Simon & Garfunkel", title: "The Sound of Silence" },
    { year: 1985, artist: "a-ha", title: "Take On Me" },
    { year: 2005, artist: "Nickelback", title: "Photograph" }
  ];

  const cardMeshes = [];
  const slotMeshes = [];
  let selectedSlotIndex = 1;

  function layoutTimeline(activeSlot = selectedSlotIndex) {
    // Vorherige Elemente entfernen
    cardMeshes.forEach((m) => timelineGroup.remove(m));
    slotMeshes.forEach((m) => timelineGroup.remove(m));
    cardMeshes.length = 0;
    slotMeshes.length = 0;

    const totalSlots = timelineSongs.length + 1;
    const itemCount = timelineSongs.length + totalSlots;
    const spacing = 1.56;
    const startX = -((itemCount - 1) * spacing) / 2;

    let cursor = 0;
    for (let s = 0; s < totalSlots; s++) {
      const isSelected = s === activeSlot;
      const slot = new THREE.Mesh(
        new THREE.PlaneGeometry(1.36, 1.36),
        new THREE.MeshBasicMaterial({
          map: isSelected ? slotActiveTex : slotNormalTex,
          transparent: true,
          opacity: isSelected ? 0.98 : 0.72
        })
      );
      slot.rotation.x = -Math.PI / 2;
      const spreadOffset =
        activeSlot === s - 1 ? 0.28 : activeSlot === s + 1 ? -0.28 : 0;
      slot.position.set(startX + cursor * spacing + spreadOffset, 0.006, 0);
      if (isSelected) slot.scale.set(1.08, 1.08, 1);
      timelineGroup.add(slot);
      slotMeshes.push(slot);
      cursor++;

      if (s < timelineSongs.length) {
        const card = create3DCard(timelineSongs[s], true);
        const shift = s < activeSlot ? -0.25 : 0.25;
        card.position.set(startX + cursor * spacing + shift, 0.02, 0);
        timelineGroup.add(card);
        cardMeshes.push(card);
        cursor++;
      }
    }
  }
  layoutTimeline(selectedSlotIndex);

  // Schwebende Ratekarte rechts auf der Bühne
  const activeCard = create3DCard(
    { year: 1999, artist: "Prince", title: "1999" },
    false
  );
  activeCard.position.set(4.5, 1.05, -0.35);
  activeCard.rotation.z = -0.14;
  stageGroup.add(activeCard);

  // 8. API FÜR DEINEN SUPABASE-SYNC & KONSOLE
  let revealProgress = 0;
  let isRevealing = false;
  let isPlaying = true;
  let activePlayerIdx = 0;

  const playerSpotCoords = [
    { x: -4.2, z: -2.4 },
    { x: 0, z: -2.6 },
    { x: 4.2, z: -2.4 },
    { x: 0, z: 2.4 }
  ];
  const targetSpot = new THREE.Vector3(playerSpotCoords[0].x, 0.28, playerSpotCoords[0].z);

  const playerSpotMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.15, 36),
    new THREE.MeshBasicMaterial({
      color: "#fbbf24",
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide
    })
  );
  playerSpotMesh.rotation.x = -Math.PI / 2;
  playerSpotMesh.position.copy(targetSpot);
  stageGroup.add(playerSpotMesh);

  window.revealActiveCard = function () {
    isRevealing = true;
    revealProgress = 0;
  };

  window.setSelectedSlot = function (slotIdx) {
    const maxSlot = timelineSongs.length;
    selectedSlotIndex = Math.max(0, Math.min(maxSlot, Number(slotIdx) || 0));
    layoutTimeline(selectedSlotIndex);
  };

  window.setActivePlayer = function (idx) {
    activePlayerIdx = Math.abs(Number(idx) || 0) % playerSpotCoords.length;
    const spot = playerSpotCoords[activePlayerIdx];
    targetSpot.set(spot.x, 0.28, spot.z);
  };

  window.setPlayingState = function (playing) {
    isPlaying = Boolean(playing);
  };

  // Kompatibilitäts-Aliases zu früheren Aufrufen
  window.setActivePlayerSpot = window.setActivePlayer;
  window.setBoardDirection = function () {};

  // 9. ANIMATION LOOP
  const clock = new THREE.Clock();

  function animate() {
    currentAnimFrameId = requestAnimationFrame(animate);
    const delta = clock.getDelta();
    const time = clock.getElapsedTime();

    // Vinyl-Drehung & dezentes Pulsieren im Takt
    const spinSpeed = isPlaying ? 0.55 : 0.12;
    vinylDisc.rotation.y += delta * spinSpeed;
    stageWarmLight.intensity = 6.5 + Math.sin(time * (isPlaying ? 4.5 : 1.5)) * (isPlaying ? 1.4 : 0.4);

    // Aktiver Spieler-Ring gleitet weich zur Zielposition
    playerSpotMesh.position.lerp(targetSpot, 0.1);
    playerSpotMesh.material.opacity = 0.35 + Math.sin(time * 3.0) * 0.15;

    // 3D-Flip der Ratekarte
    if (isRevealing) {
      revealProgress = Math.min(revealProgress + delta * 1.65, 1);
      const ease = 1 - Math.pow(1 - revealProgress, 3);
      activeCard.rotation.x = Math.PI * (1 - ease);
      activeCard.rotation.z = -0.14 * (1 - ease);
      activeCard.position.y = 1.05 - ease * 0.76 + Math.sin(ease * Math.PI) * 1.1;
      if (revealProgress >= 1) isRevealing = false;
    } else if (activeCard.rotation.x > 0.02) {
      activeCard.position.y = 1.05 + Math.sin(time * 2.6) * 0.06;
      activeCard.rotation.y = Math.sin(time * 1.3) * 0.08;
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
