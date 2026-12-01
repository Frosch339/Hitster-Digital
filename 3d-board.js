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
  const maxAnisotropy = 8;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#140d0a");
  scene.fog = new THREE.FogExp2("#140d0a", 0.018);

  const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 120);
  camera.position.set(0, 11.2, 12.2);
  camera.lookAt(0, 0.2, 0.2);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const maxTexAniso = Math.min(
    maxAnisotropy,
    renderer.capabilities.getMaxAnisotropy() || 1
  );

  // Beleuchtung
  scene.add(new THREE.AmbientLight("#ffe6c7", 0.75));

  const keyLight = new THREE.DirectionalLight("#fff2de", 2.1);
  keyLight.position.set(3, 14, 7);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 35;
  keyLight.shadow.camera.left = -12;
  keyLight.shadow.camera.right = 12;
  keyLight.shadow.camera.top = 10;
  keyLight.shadow.camera.bottom = -10;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const warmAccentLight = new THREE.PointLight("#ff9b3d", 6, 18, 1.4);
  warmAccentLight.position.set(0, 3.2, 0.5);
  scene.add(warmAccentLight);

  // Hilfsfunktion für abgerundete Rechtecke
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

  // Prozedurale Holz- & Filztexturen
  function makeWoodTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#3c2212";
    ctx.fillRect(0, 0, 512, 512);

    for (let y = 0; y < 512; y++) {
      const wave = Math.sin(y * 0.045) * 10 + Math.cos(y * 0.12) * 4;
      const tone = 42 + Math.sin((y + wave) * 0.16) * 14;
      ctx.fillStyle = `rgb(${Math.floor(tone + 24)}, ${Math.floor(tone * 0.62)}, ${Math.floor(tone * 0.34)})`;
      ctx.fillRect(0, y, 512, 1.6);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    tex.anisotropy = maxTexAniso;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeFeltTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#19151c";
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 14000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 22 + Math.floor(Math.random() * 16);
      ctx.fillStyle = `rgb(${v}, ${v - 2}, ${v + 4})`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }

    const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 340);
    grad.addColorStop(0, "rgba(255, 210, 150, 0.08)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0.45)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = maxTexAniso;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const woodMat = new THREE.MeshStandardMaterial({
    map: makeWoodTexture(),
    roughness: 0.38,
    metalness: 0.08
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    color: "#231916",
    roughness: 0.55,
    metalness: 0.05
  });

  const feltMat = new THREE.MeshStandardMaterial({
    map: makeFeltTexture(),
    roughness: 0.9,
    metalness: 0.0
  });

  // 1. TISCH-KORPUS & ARMAUFLAGEN
  const tableGroup = new THREE.Group();
  scene.add(tableGroup);

  const frameGeo = new THREE.ExtrudeGeometry(roundedRectShape(15.6, 9.6, 1.15), {
    depth: 0.55,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.1,
    bevelThickness: 0.08
  });
  frameGeo.rotateX(Math.PI / 2);

  const tableBase = new THREE.Mesh(frameGeo, woodMat);
  tableBase.position.y = 0.25;
  tableBase.receiveShadow = true;
  tableGroup.add(tableBase);

  const feltBed = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.14, 6.4), feltMat);
  feltBed.position.set(0, 0.25, -0.05);
  feltBed.receiveShadow = true;
  tableGroup.add(feltBed);

  // Gepolsterte Rahmenleisten rund um die Spielfläche
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.24, 0.55), leatherMat);
  topRail.position.set(0, 0.36, -3.52);
  topRail.castShadow = true;
  tableGroup.add(topRail);

  const bottomRail = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.24, 0.55), leatherMat);
  bottomRail.position.set(0, 0.36, 3.42);
  bottomRail.castShadow = true;
  tableGroup.add(bottomRail);

  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 7.5), leatherMat);
  leftRail.position.set(-6.52, 0.36, -0.05);
  leftRail.castShadow = true;
  tableGroup.add(leftRail);

  const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 7.5), leatherMat);
  rightRail.position.set(6.52, 0.36, -0.05);
  rightRail.castShadow = true;
  tableGroup.add(rightRail);

  // Leuchtender LED-Rand innen
  const ledMat = new THREE.MeshBasicMaterial({ color: "#ffd89b" });
  const ledFront = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.03, 0.04), ledMat);
  ledFront.position.set(0, 0.34, 3.12);
  tableGroup.add(ledFront);

  const ledBack = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.03, 0.04), ledMat);
  ledBack.position.set(0, 0.34, -3.22);
  tableGroup.add(ledBack);

  // 2. ZENTRALE ROTIERENDE VINYL-SCHALLPLATTE IM HINTERGRUND DER TISCHMITTE
  function makeVinylDiscTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#121015";
    ctx.fillRect(0, 0, 512, 512);

    ctx.beginPath();
    ctx.arc(256, 256, 245, 0, Math.PI * 2);
    ctx.fillStyle = "#16131a";
    ctx.fill();

    for (let r = 95; r <= 235; r += 10) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.strokeStyle = r % 20 === 0 ? "rgba(255, 200, 120, 0.14)" : "rgba(255, 255, 255, 0.06)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(256, 256, 78, 0, Math.PI * 2);
    ctx.fillStyle = "#e06d1b";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(256, 256, 16, 0, Math.PI * 2);
    ctx.fillStyle = "#19151c";
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = maxTexAniso;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const vinylDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(2.15, 2.15, 0.02, 48),
    new THREE.MeshStandardMaterial({
      map: makeVinylDiscTexture(),
      roughness: 0.28,
      metalness: 0.25
    })
  );
  vinylDisc.position.set(0, 0.335, -1.65);
  vinylDisc.receiveShadow = true;
  tableGroup.add(vinylDisc);

  // 3. KARTEN-TEXTUREN (HOCHAUFLÖSEND MIT ANISOTROPIE)
  function makeCardFrontTex(song) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = song.bg || "#f6efe2";
    ctx.fillRect(0, 0, 1024, 1024);

    ctx.strokeStyle = song.accent || "#1c1917";
    ctx.lineWidth = 22;
    ctx.strokeRect(42, 42, 940, 940);

    ctx.fillStyle = song.accent || "#1c1917";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.font = "700 62px sans-serif";
    ctx.fillText(song.artist || "", 512, 175, 840);

    ctx.font = "900 280px sans-serif";
    ctx.fillText(String(song.year || ""), 512, 520);

    ctx.font = "italic 600 54px sans-serif";
    ctx.fillText(song.title || "", 512, 845, 840);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = maxTexAniso;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeCardBackTex() {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#151218";
    ctx.fillRect(0, 0, 1024, 1024);

    const ringColors = ["#f59e0b", "#ec4899", "#38bdf8", "#10b981"];
    ringColors.forEach((col, i) => {
      ctx.beginPath();
      ctx.arc(512, 512, 220 + i * 42, 0, Math.PI * 2);
      ctx.strokeStyle = col;
      ctx.lineWidth = 14;
      ctx.stroke();
    });

    ctx.fillStyle = "#f6efe2";
    ctx.font = "900 130px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("HITSTER", 512, 518);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = maxTexAniso;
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

  // 4. NACHZIEHSTAPEL LINKS & TIMELINE-SLOTS IN DER MITTE
  const deckStackGroup = new THREE.Group();
  deckStackGroup.position.set(-4.5, 0.335, 1.45);
  tableGroup.add(deckStackGroup);

  for (let i = 0; i < 12; i++) {
    const layer = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.028, 1.42),
      [cardEdgeMat, cardEdgeMat, cardBackMat, cardBackMat, cardEdgeMat, cardEdgeMat]
    );
    layer.position.y = i * 0.03;
    layer.rotation.y = (Math.random() - 0.5) * 0.06;
    layer.castShadow = true;
    deckStackGroup.add(layer);
  }

  // Timeline-Karten & '+'-Slots
  function makePlusSlotTex() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "rgba(255, 232, 185, 0.06)";
    ctx.fillRect(24, 24, 464, 464);

    ctx.strokeStyle = "rgba(255, 224, 160, 0.55)";
    ctx.lineWidth = 10;
    ctx.strokeRect(24, 24, 464, 464);

    ctx.fillStyle = "rgba(255, 242, 210, 0.85)";
    ctx.font = "300 190px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("+", 256, 268);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = maxTexAniso;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const plusSlotMat = new THREE.MeshBasicMaterial({
    map: makePlusSlotTex(),
    transparent: true,
    opacity: 0.75
  });

  const timelineGroup = new THREE.Group();
  timelineGroup.position.set(0.4, 0.335, 0.35);
  tableGroup.add(timelineGroup);

  const slots = [];
  const initialCards = [
    { year: 1965, artist: "Simon & Garfunkel", title: "The Sound of Silence", bg: "#f5d0d8", accent: "#27141a" },
    { year: 1985, artist: "a-ha", title: "Take On Me", bg: "#dbeafe", accent: "#0f172a" },
    { year: 2005, artist: "Nickelback", title: "Photograph", bg: "#fde68a", accent: "#291d06" }
  ];

  initialCards.forEach((song, idx) => {
    const slot = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.42), plusSlotMat.clone());
    slot.rotation.x = -Math.PI / 2;
    slot.position.set((idx - 1.5) * 1.72, 0.005, 0);
    timelineGroup.add(slot);
    slots.push(slot);

    const card = create3DCard(song, true);
    card.position.set((idx - 1.2) * 1.72, 0.02, 0);
    timelineGroup.add(card);
  });

  const endSlot = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.42), plusSlotMat.clone());
  endSlot.rotation.x = -Math.PI / 2;
  endSlot.position.set(2.58, 0.005, 0);
  timelineGroup.add(endSlot);
  slots.push(endSlot);

  // Schwebende aktive Karte rechts
  const activeCard = create3DCard(
    { year: 1999, artist: "Prince", title: "1999", bg: "#e9d5ff", accent: "#3b0764" },
    false
  );
  activeCard.position.set(4.1, 1.15, -0.45);
  activeCard.rotation.z = -0.15;
  tableGroup.add(activeCard);

  let revealProgress = 0;
  let isRevealing = false;

  window.revealActiveCard = function () {
    isRevealing = true;
    revealProgress = 0;
  };
  window.setActivePlayerSpot = function () {};
  window.setBoardDirection = function () {};

  // 5. ANIMATION LOOP
  const clock = new THREE.Clock();

  function animate() {
    currentAnimFrameId = requestAnimationFrame(animate);
    const delta = clock.getDelta();
    const time = clock.getElapsedTime();

    // Schallplatte dreht sich ruhig
    vinylDisc.rotation.y += delta * 0.45;

    // '+'-Slots pulsieren sanft
    slots.forEach((s, i) => {
      s.material.opacity = 0.55 + Math.sin(time * 2.4 + i * 0.9) * 0.25;
    });

    // Schwebe- & 3D-Flip-Animation der aktiven Karte
    if (isRevealing) {
      revealProgress = Math.min(revealProgress + delta * 1.6, 1);
      const ease = 1 - Math.pow(1 - revealProgress, 3);
      activeCard.rotation.x = Math.PI * (1 - ease);
      activeCard.rotation.z = -0.15 * (1 - ease);
      activeCard.position.y = 1.15 - ease * 0.78 + Math.sin(ease * Math.PI) * 1.1;
      if (revealProgress >= 1) isRevealing = false;
    } else if (activeCard.rotation.x > 0.02) {
      activeCard.position.y = 1.15 + Math.sin(time * 2.6) * 0.07;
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
