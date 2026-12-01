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
      ctx
