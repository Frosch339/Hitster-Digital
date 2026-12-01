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

  // Szene & warme Lounge-Atmosphäre
  const bgColor = new THREE.Color("#140d0a");
  const scene = new THREE.Scene();
  scene.background = bgColor.clone();
  scene.fog = new THREE.FogExp2(bgColor.getHex(), 0.022);

  // Kamera leicht schräg von vorne oben (wie im Konzeptbild)
  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 150);
  camera.position.set(0, 11.8, 12.6);
  camera.lookAt(0, 0.1, 0.3);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  // ---------------------------------------------------------------------------
  // HELPER: PROZEDURALE TEXTUREN (Walnuss, Leder, Filz, UI-Panels, Karten)
  // ---------------------------------------------------------------------------
  function createWoodTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#3b2314";
    ctx.fillRect(0, 0, 512, 512);

    for (let y = 0; y < 512; y++) {
      const wave = Math.sin(y * 0.05) * 14 + Math.sin(y * 0.13) * 6;
      const shade = 38 + Math.sin((y + wave) * 0.18) * 14;
      ctx.fillStyle = `rgb(${shade + 22}, ${Math.floor(shade * 0.62)}, ${Math.floor(shade * 0.36)})`;
      ctx.fillRect(0, y, 512, 1.5);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createFeltTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#19161c";
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 18000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 22 + Math.floor(Math.random() * 18);
      ctx.fillStyle = `rgb(${v}, ${v - 2}, ${v + 4})`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }

    const grad = ctx.createRadialGradient(256, 256, 40, 256, 256, 360);
    grad.addColorStop(0, "rgba(255, 220, 175, 0.06)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0.45)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createRoundedRectShape(w, h, r) {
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

  // ---------------------------------------------------------------------------
  // 1. BELEUCHTUNG (Warmes Lounge-Licht + Disco-Lichtreflexe)
  // ---------------------------------------------------------------------------
  scene.add(new THREE.AmbientLight("#ffdfba", 0.55));

  const mainSpot = new THREE.SpotLight("#fff0d6", 2.4, 45, Math.PI / 4, 0.45, 1);
  mainSpot.position.set(0, 16, 4);
  mainSpot.castShadow = true;
  mainSpot.shadow.mapSize.set(2048, 2048);
  mainSpot.shadow.bias = -0.0005;
  scene.add(mainSpot);

  const warmLampLight = new THREE.PointLight("#ff9e44", 1.4, 22);
  warmLampLight.position.set(8.5, 5.5, -6.5);
  scene.add(warmLampLight);

  // Dunkler Holzboden unter dem Tisch
  const roomFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ color: "#0f0907", roughness: 0.85 })
  );
  roomFloor.rotation.x = -Math.PI / 2;
  roomFloor.position.y = -0.6;
  scene.add(roomFloor);

  // ---------------------------------------------------------------------------
  // 2. SPIELTISCH-KORPUS (Walnussholz, versenkte Spielfläche, LED-Kante, Leder)
  // ---------------------------------------------------------------------------
  const tableGroup = new THREE.Group();
  scene.add(tableGroup);

  const woodMat = new THREE.MeshStandardMaterial({
    map: createWoodTexture(),
    roughness: 0.36,
    metalness: 0.08
  });

  const leatherMat = new THREE.MeshStandardMaterial({
    color: "#221815",
    roughness: 0.58,
    metalness: 0.05
  });

  const metalFrameMat = new THREE.MeshStandardMaterial({
    color: "#8f857b",
    roughness: 0.35,
    metalness: 0.78
  });

  // Äußerer Walnussholz-Korpus
  const outerShape = createRoundedRectShape(16.6, 10.6, 1.35);
  const outerGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 0.65,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.12,
    bevelThickness: 0.1
  });
  outerGeo.rotateX(Math.PI / 2);
  const outerTable = new THREE.Mesh(outerGeo, woodMat);
  outerTable.position.y = 0.32;
  outerTable.receiveShadow = true;
  tableGroup.add(outerTable);

  // Versenkte dunkle Filz-Spielfläche in der Mitte
  const feltMat = new THREE.MeshStandardMaterial({
    map: createFeltTexture(),
    roughness: 0.92
  });
  const feltBed = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.16, 7.2), feltMat);
  feltBed.position.set(0, 0.28, -0.05);
  feltBed.receiveShadow = true;
  tableGroup.add(feltBed);

  // Innerer Walnuss-Rahmen um die Spielfläche + warmes LED-Lichtband
  const railConfigs = [
    { w: 14.4, h: 0.24, d: 0.42, x: 0, z: -3.75 },
    { w: 14.4, h: 0.24, d: 0.42, x: 0, z: 3.65 },
    { w: 0.42, h: 0.24, d: 7.8, x: -7.0, z: -0.05 },
    { w: 0.42, h: 0.24, d: 7.8, x: 7.0, z: -0.05 }
  ];
  railConfigs.forEach((r) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(r.w, r.h, r.d), woodMat);
    rail.position.set(r.x, 0.42, r.z);
    rail.castShadow = true;
    rail.receiveShadow = true;
    tableGroup.add(rail);
  });

  // Warmweißer LED-Streifen entlang der inneren Tischkante
  const ledMat = new THREE.MeshBasicMaterial({ color: "#ffdfa8" });
  const ledStrips = [
    { w: 13.55, d: 0.04, x: 0, z: -3.53 },
    { w: 13.55, d: 0.04, x: 0, z: 3.43 },
    { w: 0.04, d: 6.95, x: -6.78, z: -0.05 },
    { w: 0.04, d: 6.95, x: 6.78, z: -0.05 }
  ];
  ledStrips.forEach((l) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(l.w, 0.03, l.d), ledMat);
    strip.position.set(l.x, 0.38, l.z);
    tableGroup.add(strip);
  });

  // Gepolsterte Leder-Armauflagen (links, rechts, hinten)
  const bolsterGeoSide = new THREE.CapsuleGeometry(0.34, 8.2, 8, 16);
  bolsterGeoSide.rotateX(Math.PI / 2);

  const leftArmrest = new THREE.Mesh(bolsterGeoSide, leatherMat);
  leftArmrest.position.set(-7.95, 0.52, -0.1);
  leftArmrest.castShadow = true;
  tableGroup.add(leftArmrest);

  const rightArmrest = new THREE.Mesh(bolsterGeoSide, leatherMat);
  rightArmrest.position.set(7.95, 0.52, -0.1);
  rightArmrest.castShadow = true;
  tableGroup.add(rightArmrest);

  const bolsterGeoBack = new THREE.CapsuleGeometry(0.34, 14.6, 8, 16);
  bolsterGeoBack.rotateZ(Math.PI / 2);
  const backArmrest = new THREE.Mesh(bolsterGeoBack, leatherMat);
  backArmrest.position.set(0, 0.52, -4.95);
  backArmrest.castShadow = true;
  tableGroup.add(backArmrest);

  // ---------------------------------------------------------------------------
  // 3. OBERE SPIELER-KONSOLEN & CHIPS (eingelassen im hinteren Holzrand)
  // ---------------------------------------------------------------------------
  function createPlayerConsoleTexture(name, isActive, chipsCount) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 140;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#261710";
    ctx.fillRect(0, 0, 512, 140);

    // Leuchtender Aktiv-Ring links
    ctx.beginPath();
    ctx.arc(82, 70, 38, 0, Math.PI * 2);
    ctx.fillStyle = isActive ? "#0ea5e9" : "#3f322b";
    ctx.fill();
    if (isActive) {
      ctx.strokeStyle = "#7dd3fc";
      ctx.lineWidth = 8;
      ctx.stroke();
    }

    ctx.fillStyle = "#f5efe6";
    ctx.font = "700 26px sans-serif";
    ctx.fillText(name, 145, 58);

    // Goldene Chips
    for (let c = 0; c < chipsCount; c++) {
      ctx.beginPath();
      ctx.arc(165 + c * 46, 98, 16, 0, Math.PI * 2);
      ctx.fillStyle = "#eab308";
      ctx.fill();
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const playerConsoles = [];
  const playerNames = ["PLAYER 1 (Active)", "PLAYER 2", "PLAYER 3"];
  playerNames.forEach((pName, idx) => {
    const group = new THREE.Group();
    const xPos = (idx - 1) * 3.1;
    group.position.set(xPos, 0.43, -4.25);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.08, 0.78), metalFrameMat);
    group.add(frame);

    const screenMat = new THREE.MeshBasicMaterial({
      map: createPlayerConsoleTexture(pName, idx === 0, idx === 2 ? 3 : 2)
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.66), screenMat);
    screen.rotation.x = -Math.PI / 2;
    screen.position.y = 0.045;
    group.add(screen);

    tableGroup.add(group);
    playerConsoles.push({ screen, name: pName, chips: idx === 2 ? 3 : 2 });
  });

  window.setActivePlayerSpot = function (playerIndex) {
    playerConsoles.forEach((pc, idx) => {
      const active = idx === playerIndex % playerConsoles.length;
      const label = active ? `PLAYER ${idx + 1} (Active)` : `PLAYER ${idx + 1}`;
      pc.screen.material.map.dispose();
      pc.screen.material.map = createPlayerConsoleTexture(label, active, pc.chips);
    });
  };

  // ---------------------------------------------------------------------------
  // 4. UNTERE TISCH-KONSOLEN (Kartenhalter, Audio-Stage, Action-Buttons)
  // ---------------------------------------------------------------------------
  // Links: Walnussholz-Kartenhalter + Nachziehstapel
  const holderGroup = new THREE.Group();
  holderGroup.position.set(-4.8, 0.45, 4.35);
  tableGroup.add(holderGroup);

  const holderBase = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 1.45), woodMat);
  holderBase.castShadow = true;
  holderGroup.add(holderBase);

  const holderBackWall = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.55, 0.14), woodMat);
  holderBackWall.position.set(0, 0.25, -0.66);
  holderGroup.add(holderBackWall);

  // Audio-Stage in der Mitte vorne
  function createAudioStageTexture(pulsePhase = 0) {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 192;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#181418";
    ctx.fillRect(0, 0, 768, 192);

    // Runder Play-Button links
    ctx.beginPath();
    ctx.arc(96, 96, 56, 0, Math.PI * 2);
    ctx.fillStyle = "#e7e2da";
    ctx.fill();
    ctx.fillStyle = "#181418";
    ctx.font = "900 26px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PLAY", 96, 98);

    // Visualizer-Balken
    const bars = 26;
    for (let b = 0; b < bars; b++) {
      const h = 16 + Math.abs(Math.sin(b * 0.45 + pulsePhase)) * 52;
      ctx.fillStyle = b < 13 ? "#f59e0b" : "#38bdf8";
      ctx.fillRect(210 + b * 18, 92 - h / 2, 10, h);
    }

    ctx.fillStyle = "#d6d3d1";
    ctx.font = "600 22px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("NOW PLAYING: ??? (Guess the year)", 210, 155);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const audioConsoleGroup = new THREE.Group();
  audioConsoleGroup.position.set(0, 0.44, 4.35);
  tableGroup.add(audioConsoleGroup);

  const audioBezel = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.08, 1.15), metalFrameMat);
  audioConsoleGroup.add(audioBezel);

  const audioScreenMat = new THREE.MeshBasicMaterial({ map: createAudioStage
  }
