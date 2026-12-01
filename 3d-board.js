import * as THREE from "three";

let currentAnimFrameId = null;
let currentResizeHandler = null;

window.init3DBoard = function (container) {
  if (!container) return;

  try {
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

    // Szene & warmes Raum-Ambiente
    const bgColor = new THREE.Color("#140d09");
    const scene = new THREE.Scene();
    scene.background = bgColor.clone();
    scene.fog = new THREE.FogExp2(bgColor.getHex(), 0.022);

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 150);
    camera.position.set(0, 11.4, 12.6);
    camera.lookAt(0, 0.25, 0.25);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // -------------------------------------------------------------------------
    // 1. REALISTISCHE STUDIO- / LOUNGE-UMGEBUNG FÜR REFLEXIONEN (PMREM)
    // -------------------------------------------------------------------------
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color("#1a110b");

    // Warme Decken- & Tischlampen-Reflexionen für Holz, Leder, Metall & Discokugel
    const envLight1 = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 12),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 1.5), side: THREE.DoubleSide })
    );
    envLight1.position.set(0, 10, 2);
    envLight1.rotation.x = Math.PI / 2;
    envScene.add(envLight1);

    const envLight2 = new THREE.Mesh(
      new THREE.SphereGeometry(3, 16, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.9, 0.9) })
    );
    envLight2.position.set(10, 6, -8);
    envScene.add(envLight2);

    const envLight3 = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 1.1, 1.5), side: THREE.DoubleSide })
    );
    envLight3.position.set(-10, 7, 6);
    envLight3.lookAt(0, 0, 0);
    envScene.add(envLight3);

    const envRT = pmremGenerator.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    // -------------------------------------------------------------------------
    // 2. BELEUCHTUNG & SCHATTEN
    // -------------------------------------------------------------------------
    scene.add(new THREE.HemisphereLight("#ffebd2", "#1c110b", 0.45));

    const keyLight = new THREE.SpotLight("#fff1dc", 45, 40, Math.PI / 4.2, 0.55, 1.3);
    keyLight.position.set(-2.5, 14.5, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 4;
    keyLight.shadow.camera.far = 30;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const lampGlowLight = new THREE.PointLight("#ff9d42", 18, 18, 1.5);
    lampGlowLight.position.set(8.2, 3.8, -5.8);
    scene.add(lampGlowLight);

    // -------------------------------------------------------------------------
    // 3. HOCHWERTIGE PROZEDURALE PBR-TEXTUREN (Walnuss, Leder, Filz, Metall)
    // -------------------------------------------------------------------------
    function createWalnutTextures() {
      const size = 512;
      const colorCanvas = document.createElement("canvas");
      const bumpCanvas = document.createElement("canvas");
      colorCanvas.width = bumpCanvas.width = size;
      colorCanvas.height = bumpCanvas.height = size;
      const cCtx = colorCanvas.getContext("2d");
      const bCtx = bumpCanvas.getContext("2d");

      const cImg = cCtx.createImageData(size, size);
      const bImg = bCtx.createImageData(size, size);

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const idx = (y * size + x) * 4;
          // Organische Holzmaserung statt harter Sinus-Streifen
          const warp =
            Math.sin(x * 0.018 + Math.cos(y * 0.012) * 2.2) * 18 +
            Math.sin(x * 0.06 + y * 0.015) * 5;
          const ring = Math.sin((y + warp) * 0.14) * 0.5 + 0.5;
          const finePore = Math.sin(x * 0.45 + y * 0.04) * Math.sin(y * 0.9) * 0.12;
          const grain = Math.max(0, Math.min(1, ring * 0.85 + finePore + 0.1));

          // Warmer Nussbaum-Ton (#2b170d bis #5e351e)
          cImg.data[idx] = Math.floor(42 + grain * 54);
          cImg.data[idx + 1] = Math.floor(22 + grain * 31);
          cImg.data[idx + 2] = Math.floor(12 + grain * 17);
          cImg.data[idx + 3] = 255;

          const bVal = Math.floor(110 + grain * 45);
          bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bVal;
          bImg.data[idx + 3] = 255;
        }
      }
      cCtx.putImageData(cImg, 0, 0);
      bCtx.putImageData(bImg, 0, 0);

      const map = new THREE.CanvasTexture(colorCanvas);
      const bumpMap = new THREE.CanvasTexture(bumpCanvas);
      map.wrapS = map.wrapT = bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
      map.repeat.set(2, 2);
      bumpMap.repeat.set(2, 2);
      map.colorSpace = THREE.SRGBColorSpace;
      return { map, bumpMap };
    }

    function createLeatherTextures() {
      const size = 256;
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const ctx = c.getContext("2d");
      const img = ctx.createImageData(size, size);

      for (let i = 0; i < size * size; i++) {
        const x = i % size;
        const y = Math.floor(i / size);
        const pebble =
          (Math.sin(x * 0.55) * Math.cos(y * 0.55) +
            Math.sin((x + y) * 0.35)) *
          0.5;
        const v = Math.floor(125 + pebble * 35 + (Math.random() - 0.5) * 14);
        img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
        img.data[i * 4 + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      const bump = new THREE.CanvasTexture(c);
      bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
      bump.repeat.set(6, 6);
      return bump;
    }

    function createFeltTextures() {
      const size = 512;
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const ctx = c.getContext("2d");

      ctx.fillStyle = "#19161d";
      ctx.fillRect(0, 0, size, size);

      // Feine Textilfasern
      for (let i = 0; i < 24000; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const v = 20 + Math.floor(Math.random() * 20);
        ctx.fillStyle = `rgb(${v}, ${v - 2}, ${v + 5})`;
        ctx.fillRect(x, y, 1.4, 1.4);
      }

      // Dezenter Lichtverlauf in der Tischmitte
      const vignette = ctx.createRadialGradient(256, 256, 40, 256, 256, 360);
      vignette.addColorStop(0, "rgba(255, 225, 190, 0.06)");
      vignette.addColorStop(0.7, "rgba(0, 0, 0, 0.15)");
      vignette.addColorStop(1, "rgba(0, 0, 0, 0.55)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, size, size);

      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      return map;
    }

    const walnutTex = createWalnutTextures();
    const woodMat = new THREE.MeshStandardMaterial({
      map: walnutTex.map,
      bumpMap: walnutTex.bumpMap,
      bumpScale: 0.018,
      roughness: 0.34,
      metalness: 0.06
    });

    const leatherMat = new THREE.MeshStandardMaterial({
      color: "#1e1614",
      bumpMap: createLeatherTextures(),
      bumpScale: 0.015,
      roughness: 0.48,
      metalness: 0.04
    });

    const feltMat = new THREE.MeshStandardMaterial({
      map: createFeltTextures(),
      roughness: 0.94,
      metalness: 0.0
    });

    const brushedMetalMat = new THREE.MeshStandardMaterial({
      color: "#9a9086",
      roughness: 0.32,
      metalness: 0.85
    });

    // -------------------------------------------------------------------------
    // 4. RAUM-HINTERGRUND (Holzboden & warme Lounge-Tischlampe hinten rechts)
    // -------------------------------------------------------------------------
    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 70),
      new THREE.MeshStandardMaterial({ color: "#120b08", roughness: 0.78 })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.65;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Tischlampe hinten rechts für warme Atmosphäre
    const lampGroup = new THREE.Group();
    lampGroup.position.set(8.3, 0.35, -5.9);
    scene.add(lampGroup);

    const lampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.52, 0.9, 24),
      new THREE.MeshStandardMaterial({ color: "#8c6239", metalness: 0.7, roughness: 0.3 })
    );
    lampBase.position.y = 0.45;
    lampGroup.add(lampBase);

    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.78, 1.15, 24, 1, true),
      new THREE.MeshStandardMaterial({
        color: "#ffdfa8",
        emissive: "#ff9a3c",
        emissiveIntensity: 1.35,
        side: THREE.DoubleSide,
        roughness: 0.8
      })
    );
    lampShade.position.y = 1.45;
    lampGroup.add(lampShade);

    // -------------------------------------------------------------------------
    // 5. SPIELTISCH-ARCHITEKTUR (Abgerundeter Korpus, LED-Kante, Lederpolster)
    // -------------------------------------------------------------------------
    function createRoundedShape(w, h, r) {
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

    const tableGroup = new THREE.Group();
    scene.add(tableGroup);

    // Haupt-Holzkorpus mit abgerundeten Ecken & Fase
    const bodyGeo = new THREE.ExtrudeGeometry(createRoundedShape(16.2, 10.2, 1.1), {
      depth: 0.55,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.1,
      bevelThickness: 0.08
    });
    bodyGeo.rotateX(Math.PI / 2);
    const tableBody = new THREE.Mesh(bodyGeo, woodMat);
    tableBody.position.y = 0.25;
    tableBody.receiveShadow = true;
    tableGroup.add(tableBody);

    // Versenkte Spielfläche (Filz)
    const feltMesh = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.14, 6.8), feltMat);
    feltMesh.position.set(0, 0.25, -0.05);
    feltMesh.receiveShadow = true;
    tableGroup.add(feltMesh);

    // Erhöhter innerer Walnuss-Rahmen um das Spielfeld
    const innerRails = [
      { w: 14.0, h: 0.22, d: 0.38, x: 0, z: -3.6 },
      { w: 14.0, h: 0.22, d: 0.38, x: 0, z: 3.5 },
      { w: 0.38, h: 0.22, d: 7.4, x: -6.8, z: -0.05 },
      { w: 0.38, h: 0.22, d: 7.4, x: 6.8, z: -0.05 }
    ];
    innerRails.forEach((r) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(r.w, r.h, r.d), woodMat);
      m.position.set(r.x, 0.38, r.z);
      m.castShadow = true;
      m.receiveShadow = true;
      tableGroup.add(m);
    });

    // Warmes LED-Lichtband unter der Innenkante
    const ledMat = new THREE.MeshBasicMaterial({ color: "#ffe3b3" });
    const leds = [
      { w: 13.18, d: 0.04, x: 0, z: -3.4 },
      { w: 13.18, d: 0.04, x: 0, z: 3.3 },
      { w: 0.04, d: 6.7, x: -6.6, z: -0.05 },
      { w: 0.04, d: 6.7, x: 6.6, z: -0.05 }
    ];
    leds.forEach((l) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(l.w, 0.03, l.d), ledMat);
      strip.position.set(l.x, 0.35, l.z);
      tableGroup.add(strip);
    });

    // Abgerundete, gepolsterte Leder-Armauflagen (ExtrudeGeometry mit Bevel)
    function createBolster(w, d) {
      const geo = new THREE.ExtrudeGeometry(createRoundedShape(w, d, 0.28), {
        depth: 0.16,
        bevelEnabled: true,
        bevelSegments: 5,
        steps: 1,
        bevelSize: 0.12,
        bevelThickness: 0.12
      });
      geo.rotateX(Math.PI / 2);
      const mesh = new THREE.Mesh(geo, leatherMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    }

    const leftBolster = createBolster(0.75, 8.2);
    leftBolster.position.set(-7.65, 0.48, -0.1);
    tableGroup.add(leftBolster);

    const rightBolster = createBolster(0.75, 8.2);
    rightBolster.position.set(7.65, 0.48, -0.1);
    tableGroup.add(rightBolster);

    const backBolster = createBolster(14.4, 0.75);
    backBolster.position.set(0, 0.48, -4.75);
    tableGroup.add(backBolster);

    // -------------------------------------------------------------------------
    // 6. METALL-KONSOLEN OBEN (Spieler & Chips) & UNTEN (Audio & Buttons)
    // -------------------------------------------------------------------------
    function addScrews(group, w, d) {
      const screwGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12);
      const offsets = [
        [-w / 2 + 0.12, -d / 2 + 0.12],
        [w / 2 - 0.12, -d / 2 + 0.12],
        [-w / 2 + 0.12, d / 2 - 0.12],
        [w / 2 - 0.12, d / 2 - 0.12]
      ];
      offsets.forEach(([sx, sz]) => {
        const screw = new THREE.Mesh(screwGeo, brushedMetalMat);
        screw.position.set(sx, 0.045, sz);
        group.add(screw);
      });
    }

    function createPlayerPanelTex(label, active, chips) {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 140;
      const ctx = c.getContext("2d");

      ctx.fillStyle = "#221610";
      ctx.fillRect(0, 0, 512, 140);

      // Leuchtender Aktiv-Indikator
      ctx.beginPath();
      ctx.arc(82, 70, 36, 0, Math.PI * 2);
      ctx.fillStyle = active ? "#0284c7" : "#3a2e28";
      ctx.fill();
      if (active) {
        ctx.strokeStyle = "#7dd3fc";
        ctx.lineWidth = 8;
        ctx.stroke();
      }

      ctx.fillStyle = "#f5efe6";
      ctx.font = "700 25px sans-serif";
      ctx.fillText(label, 142, 56);

      for (let i = 0; i < chips; i++) {
        ctx.beginPath();
        ctx.arc(162 + i * 46, 98, 15, 0, Math.PI * 2);
        ctx.fillStyle = "#eab308";
        ctx.fill();
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const playerPanels = [];
    ["PLAYER 1 (Active)", "PLAYER 2", "PLAYER 3"].forEach((name, idx) => {
      const g = new THREE.Group();
      g.position.set((idx - 1) * 3.05, 0.36, -4.08);
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.07, 0.74), brushedMetalMat);
      g.add(bezel);
      addScrews(g, 2.8, 0.74);

      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(2.58, 0.58),
        new THREE.MeshBasicMaterial({ map: createPlayerPanelTex(name, idx === 0, idx === 2 ? 3 : 2) })
      );
      screen.rotation.x = -Math.PI / 2;
      screen.position.y = 0.04;
      g.add(screen);
      tableGroup.add(g);
      playerPanels.push({ screen, chips: idx === 2 ? 3 : 2 });
    });

    window.setActivePlayerSpot = function (playerIndex) {
      playerPanels.forEach((p, idx) => {
        const active = idx === playerIndex % playerPanels.length;
        const txt = active ? `PLAYER ${idx + 1} (Active)` : `PLAYER ${idx + 1}`;
        p.screen.material.map.dispose();
        p.screen.material.map = createPlayerPanelTex(txt, active, p.chips);
      });
    };

    // Untere Konsolen: Kartenhalter links, Audio-Stage Mitte, Action-Buttons rechts
    const holderGroup = new THREE.Group();
    holderGroup.position.set(-4.65, 0.38, 4.18);
    tableGroup.add(holderGroup);

    const holderBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.35), woodMat);
    holderBase.castShadow = true;
    holderGroup.add(holderBase);

    const holderBack = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.48, 0.14), woodMat);
    holderBack.position.set(0, 0.22, -0.6);
    holderBase.castShadow = true;
    holderGroup.add(holderBack);

    function createAudioTex(phase) {
      const c = document.createElement("canvas");
      c.width = 768;
      c.height = 192;
      const ctx = c.getContext("2d");

      ctx.fillStyle = "#161317";
      ctx.fillRect(0, 0, 768, 192);

      // Physischer Play-Button Look
      const btnGrad = ctx.createRadialGradient(90, 90, 10, 96, 96, 56);
      btnGrad.addColorStop(0, "#ffffff");
      btnGrad.addColorStop(1, "#cbd5e1");
      ctx.beginPath();
      ctx.arc(96, 96, 54, 0, Math.PI * 2);
      ctx.fillStyle = btnGrad;
      ctx.fill();

      ctx.fillStyle = "#18181b";
      ctx.font = "900 25px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("PLAY", 96, 98);

      for (let b = 0; b < 25; b++) {
        const h = 14 + Math.abs(Math.sin(b * 0.45 + phase)) * 52;
        ctx.fillStyle = b < 13 ? "#f59e0b" : "#38bdf8";
        ctx.fillRect(205 + b * 19, 90 - h / 2, 10, h);
      }

      ctx.fillStyle = "#e7e5e4";
      ctx.font = "600 21px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("NOW PLAYING: ??? (Guess the year)", 205, 155);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const audioGroup = new THREE.Group();
    audioGroup.position.set(0, 0.36, 4.18);
    tableGroup.add(audioGroup);
    audioGroup.add(new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.08, 1.1), brushedMetalMat));
    addScrews(audioGroup, 4.5, 1.1);

    const audioMat = new THREE.MeshBasicMaterial({ map: createAudioTex(0) });
    const audioScreen = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.88), audioMat);
    audioScreen.rotation.x = -Math.PI / 2;
    audioScreen.position.y = 0.045;
    audioGroup.add(audioScreen);

    function createActionTex() {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 160;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#292524";
      ctx.fillRect(0, 0, 512, 160);

      [20, 268].forEach((bx, i) => {
        ctx.fillStyle = "#44403c";
        ctx.fillRect(bx, 24, 224, 112);
        ctx.strokeStyle = "#a8a29e";
        ctx.lineWidth = 3;
        ctx.strokeRect(bx, 24, 224, 112);
        ctx.fillStyle = "#fafaf9";
        ctx.font = "700 21px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(i === 0 ? "USE CHIP" : "CONFIRM", bx + 112, 72);
        ctx.fillText(i === 0 ? "(2 LEFT)" : "PLACEMENT", bx + 112, 104);
      });

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const actionGroup = new THREE.Group();
    actionGroup.position.set(4.55, 0.36, 4.18);
    tableGroup.add(actionGroup);
    actionGroup.add(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 1.1), brushedMetalMat));
    addScrews(actionGroup, 3.2, 1.1);

    const actionScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.94, 0.88),
      new THREE.MeshBasicMaterial({ map: createActionTex() })
    );
    actionScreen.rotation.x = -Math.PI / 2;
    actionScreen.position.y = 0.045;
    actionGroup.add(actionScreen);

    // -------------------------------------------------------------------------
    // 7. ORIGINALE HITSTER-KARTEN, DROP-SLOTS (+) & JAHRESZAHLEN
    // -------------------------------------------------------------------------
    function createCardFrontTex({ year, artist, title, bg, accent }) {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext("2d");

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 512);

      // Leichte Papierstruktur
      for (let i = 0; i < 4000; i++) {
        ctx.fillStyle = "rgba(0,0,0,0.02)";
        ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
      }

      ctx.strokeStyle = accent;
      ctx.lineWidth = 10;
      ctx.strokeRect(20, 20, 472, 472);

      ctx.fillStyle = accent;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "700 32px sans-serif";
      ctx.fillText(artist, 256, 86, 420);

      ctx.font = "900 144px sans-serif";
      ctx.fillText(String(year), 256, 260);

      ctx.font = "italic 600 28px sans-serif";
      ctx.fillText(title, 256, 424, 420);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    function createVinylBackTex() {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext("2d");

      // Regenbogen-Hintergrund
      const colors = ["#ec4899", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6"];
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.moveTo(256, 256);
        ctx.arc(256, 256, 380, (i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2);
        ctx.closePath();
        ctx.fill();
      }

      // Vinyl-Platte
      ctx.beginPath();
      ctx.arc(256, 256, 188, 0, Math.PI * 2);
      ctx.fillStyle = "#111015";
      ctx.fill();

      for (let r = 68; r <= 174; r += 16) {
        ctx.beginPath();
        ctx.arc(256, 256, r, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255,255,255,0.14)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(256, 256, 42, 0, Math.PI * 2);
      ctx.fillStyle = "#f59e0b";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(256, 256, 12, 0, Math.PI * 2);
      ctx.fillStyle = "#111015";
      ctx.fill();

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const backMat = new THREE.MeshStandardMaterial({
      map: createVinylBackTex(),
      roughness: 0.32,
      metalness: 0.1
    });
    const edgeMat = new THREE.MeshStandardMaterial({ color: "#e6decb", roughness: 0.65 });

    function createHitsterCard(song, faceUp = true) {
      const frontMat = new THREE.MeshStandardMaterial({
        map: createCardFrontTex(song),
        roughness: 0.45
      });
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.38, 0.026, 1.38),
        [edgeMat, edgeMat, frontMat, backMat, edgeMat, edgeMat]
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.rotation.x = faceUp ? 0 : Math.PI;
      return mesh;
    }

    // Nachziehstapel im Kartenhalter
    for (let i = 0; i < 15; i++) {
      const stackCard = new THREE.Mesh(
        new THREE.BoxGeometry(1.48, 0.024, 1.08),
        [edgeMat, edgeMat, backMat, backMat, edgeMat, edgeMat]
      );
      stackCard.position.set(0, 0.08 + i * 0.025, 0.04);
      stackCard.rotation.y = (Math.random() - 0.5) * 0.04;
      stackCard.castShadow = true;
      holderGroup.add(stackCard);
    }

    // Slot- & Jahreszahl-Texturen
    function createPlusSlotTex() {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "rgba(255, 255, 255, 0.035)";
      ctx.fillRect(14, 14, 228, 228);
      ctx.strokeStyle = "rgba(255, 238, 205, 0.28)";
      ctx.lineWidth = 5;
      ctx.strokeRect(14, 14, 228, 228);
      ctx.fillStyle = "rgba(255, 245, 225, 0.72)";
      ctx.font = "300 90px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("+", 128, 134);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    function createYearTex(txt) {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 64;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#e7dfd3";
      ctx.font = "italic 700 32px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(txt, 128, 32);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const slotMat = new THREE.MeshBasicMaterial({ map: createPlusSlotTex(), transparent: true });
    const dropSlots = [];

    const timelineItems = [
      {
        type: "card",
        year: "1965",
        song: { year: 1965, artist: "The Beatles", title: "Yesterday", bg: "#f4ede0", accent: "#1c1917" }
      },
      { type: "slot", year: "1975" },
      {
        type: "card",
        year: "1985",
        song: { year: 1985, artist: "a-ha", title: "Take On Me", bg: "#e2e8f0", accent: "#0f172a" }
      },
      { type: "slot", year: "1995" },
      {
        type: "card",
        year: "2005",
        song: { year: 2005, artist: "Gnarls Barkley", title: "Crazy", bg: "#fed7aa", accent: "#7c2d12" }
      },
      {
        type: "card",
        year: "2015",
        song: { year: 2015, artist: "Walk The Moon", title: "Shut Up and Dance", bg: "#fbcfe8", accent: "#831843" }
      },
      { type: "slot", year: "2025" }
    ];

    timelineItems.forEach((item, idx) => {
      const x = (idx - 3) * 1.68;
      const z = -0.35;

      const yearMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.35, 0.34),
        new THREE.MeshBasicMaterial({ map: createYearTex(item.year), transparent: true })
      );
      yearMesh.rotation.x = -Math.PI / 2;
      yearMesh.position.set(x, 0.33, z + 0.98);
      scene.add(yearMesh);

      if (item.type === "card") {
        const card = createHitsterCard(item.song, true);
        card.position.set(x, 0.34, z);
        scene.add(card);
      } else {
        const slot = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 1.38), slotMat.clone());
        slot.rotation.x = -Math.PI / 2;
        slot.position.set(x, 0.33, z);
        scene.add(slot);
        dropSlots.push(slot);
      }
    });

    // Schwebende Ratekarte (bunte Vinyl-Rückseite)
    const activeGuessCard = createHitsterCard(
      { year: 1999, artist: "Prince", title: "1999", bg: "#ddd6fe", accent: "#4c1d95" },
      false
    );
    activeGuessCard.position.set(2.35, 1.05, -1.25);
    activeGuessCard.rotation.z = -0.16;
    scene.add(activeGuessCard);

    let revealProgress = 0;
    let isRevealing = false;
    window.revealActiveCard = function () {
      isRevealing = true;
      revealProgress = 0;
    };
    window.setBoardDirection = function () {};

    // -------------------------------------------------------------------------
    // 8. DISCOKUGEL MIT SPIEGEL-FACETTEN & LICHTREFLEXEN
    // -------------------------------------------------------------------------
    const discoGroup = new THREE.Group();
    discoGroup.position.set(0, 0.62, 1.85);
    scene.add(discoGroup);

    const discoBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 28, 20),
      new THREE.MeshStandardMaterial({
        color: "#f1f5f9",
        metalness: 0.98,
        roughness: 0.08,
        flatShading: true
      })
    );
    discoBall.castShadow = true;
    discoGroup.add(discoBall);

    const discoDotsGroup = new THREE.Group();
    discoDotsGroup.position.set(0, 0.33, 1.85);
    scene.add(discoDotsGroup);

    const dotColors = ["#38bdf8", "#f472b6", "#facc15", "#4ade80", "#c084fc"];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const dist = 0.62 + (i % 3) * 0.32;
      const dot = new THREE.Mesh(
        new THREE.CircleGeometry(0.055, 12),
        new THREE.MeshBasicMaterial({
          color: dotColors[i % dotColors.length],
          transparent: true,
          opacity: 0.55
        })
      );
      dot.rotation.x = -Math.PI / 2;
      dot.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist * 0.72);
      discoDotsGroup.add(dot);
    }

    // -------------------------------------------------------------------------
    // 9. ANIMATION LOOP
    // -------------------------------------------------------------------------
    const clock = new THREE.Clock();
    let lastAudioTick = 0;

    function animate() {
      currentAnimFrameId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const time = clock.getElapsedTime();

      discoBall.rotation.y += delta * 0.75;
      discoDotsGroup.rotation.y -= delta * 0.55;

      dropSlots.forEach((slot, idx) => {
        slot.material.opacity = 0.5 + Math.sin(time * 2.5 + idx) * 0.25;
      });

      if (time - lastAudioTick > 0.12) {
        lastAudioTick = time;
        audioMat.map.dispose();
        audioMat.map = createAudioTex(time * 5.0);
      }

      if (isRevealing) {
        revealProgress = Math.min(revealProgress + delta * 1.7, 1);
        const ease = 1 - Math.pow(1 - revealProgress, 3);
        activeGuessCard.rotation.x = Math.PI * (1 - ease);
        activeGuessCard.rotation.z = -0.16 * (1 - ease);
        activeGuessCard.position.y = 1.05 - ease * 0.7 + Math.sin(ease * Math.PI) * 1.05;
        if (revealProgress >= 1) isRevealing = false;
      } else if (activeGuessCard.rotation.x > 0.01) {
        activeGuessCard.position.y = 1.05 + Math.sin(time * 2.8) * 0.06;
        activeGuessCard.rotation.y = Math.sin(time * 1.4) * 0.09;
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
  } catch (err) {
    console.error("Fehler in init3DBoard:", err);
  }
};
