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

  const fogColor = new THREE.Color("#260409");
  const scene = new THREE.Scene();
  scene.background = fogColor.clone();
  // Sanfter, tiefer Nebel für den Blick ins Unendliche
  scene.fog = new THREE.FogExp2(fogColor.getHex(), 0.028);

  // Kamera mit weiter Sicht in die Tiefe
  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 140);
  camera.position.set(0, 13.5, 11.5);
  camera.lookAt(0, 0.4, -4);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  container.appendChild(renderer.domElement);

  // HELFER: Weiche Radial-Textur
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

  // 1. UNENDLICHER NEBEL-BODEN MIT WARMEM UNO-KERN
  const groundGeo = new THREE.PlaneGeometry(180, 180, 64, 64);
  groundGeo.rotateX(-Math.PI / 2);

  const gPos = groundGeo.attributes.position;
  const gColors = new Float32Array(gPos.count * 3);
  const cCenter = new THREE.Color("#f59611");
  const cMid = new THREE.Color("#c91e09");
  const cOuter = new THREE.Color("#260409");
  const tmpColor = new THREE.Color();

  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    // Leichte organische Bodenwellen weit draußen
    const distFromCenter = Math.hypot(x * 0.85, (z + 2) * 1.1);
    const wave =
      distFromCenter > 7
        ? Math.sin(x * 0.08) * Math.cos(z * 0.08) * 0.65
        : 0;
    gPos.setY(i, wave);

    if (distFromCenter < 6.2) {
      tmpColor.lerpColors(cCenter, cMid, Math.pow(distFromCenter / 6.2, 1.25));
    } else {
      const t = Math.min((distFromCenter - 6.2) / 34, 1);
      tmpColor.lerpColors(cMid, cOuter, t);
    }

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

  // 2. WARMES ZENTRALES LICHT UNTER DEM TISCH (UNO-Mitte)
  const centerGlowTex = createRadialTexture(
    "rgba(255, 220, 125, 0.42)",
    "rgba(255, 135, 20, 0.18)",
    "rgba(255, 80, 0, 0)"
  );
  const centerGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(13.5, 10.5),
    new THREE.MeshBasicMaterial({
      map: centerGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  centerGlow.rotation.x = -Math.PI / 2;
  centerGlow.position.y = 0.04;
  scene.add(centerGlow);

  // 3. ROTIERENDER RICHTUNGSRING MIT ZWEI PFEILEN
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
  ringGroup.position.y = 0.07;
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
  glassTableGroup.position.y = 0.11;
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

  // 5. MUSIK-ELEMENTE IM NEBEL AUSSERHALB DER SCHEIBE
  // 5a. Sanfte Schallwellen-Ringe, die von der Mitte nach außen in den Nebel ziehen
  const soundWaves = [];
  for (let i = 0; i < 4; i++) {
    const waveRing = new THREE.Mesh(
      new THREE.RingGeometry(7.8, 7.98, 96),
      new THREE.MeshBasicMaterial({
        color: "#ff9d3b",
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    waveRing.rotation.x = -Math.PI / 2;
    waveRing.scale.set(1.18, 0.92, 1);
    waveRing.position.y = 0.03;
    scene.add(waveRing);
    soundWaves.push({ mesh: waveRing, offset: i / 4 });
  }

  // 5b. Schwebende Noten-/Musik-Symbole in der Tiefe (verblassen im Nebel)
  function createNoteTexture(glyph) {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 128, 128);
    ctx.font = "600 76px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255, 224, 175, 0.72)";
    ctx.shadowColor = "rgba(255, 150, 50, 0.45)";
    ctx.shadowBlur = 12;
    ctx.fillText(glyph, 64, 68);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const noteTextures = [
    createNoteTexture("♪"),
    createNoteTexture("♫"),
    createNoteTexture("♩")
  ];

  const musicNotes = [];
  for (let i = 0; i < 24; i++) {
    const mat = new THREE.SpriteMaterial({
      map: noteTextures[i % noteTextures.length],
      transparent: true,
      opacity: 0.16 + Math.random() * 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(mat);

    // Außerhalb der zentralen Scheibe verteilen, teils weit nach hinten in den Nebel
    const angle = (i / 24) * Math.PI * 2 + Math.random() * 0.4;
    const radius = 10.5 + Math.random() * 26;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius - 6;
    const y = 0.8 + Math.random() * 5.5;

    sprite.position.set(x, y, z);
    const s = 1.1 + Math.random() * 1.6;
    sprite.scale.set(s, s, 1);

    scene.add(sprite);
    musicNotes.push({
      sprite,
      baseY: y,
      speedY: 0.22 + Math.random() * 0.28,
      driftX: (Math.random() - 0.5) * 0.25,
      phase: Math.random() * Math.PI * 2
    });
  }

  // 6. AKTIVER SPIELER SPOTLIGHT
  const playerSpots = [
    { x: -7.5, z: -3.8 },
    { x: 5.5, z: -4.2 },
    { x: 8.2, z: -2.2 },
    { x: -6.5, z: 4.5 }
  ];

  const spotlightTex = createRadialTexture(
    "rgba(255, 245, 190, 0.78)",
    "rgba(255, 180, 50, 0.30)",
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

  // 7. SCHWEBENDE BOKEH-PARTIKEL IM NEBEL
  const bokehTex = createRadialTexture(
    "rgba(255, 225, 165, 0.42)",
    "rgba(255, 130, 50, 0.14)",
    "rgba(255, 70, 15, 0)"
  );
  const bokehParticles = [];
  for (let i = 0; i < 24; i++) {
    const size = 1.6 + Math.random() * 2.8;
    const pMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: bokehTex,
        transparent: true,
        opacity: 0.15 + Math.random() * 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    pMesh.rotation.x = -Math.PI / 2;
    pMesh.position.set(
      (Math.random() - 0.5) * 44,
      0.08 + Math.random() * 0.05,
      -26 + Math.random() * 38
    );
    scene.add(pMesh);
    bokehParticles.push({
      mesh: pMesh,
      vx: (Math.random() - 0.5) * 0.35,
      vz: (Math.random() - 0.5) * 0.25,
      phase: Math.random() * Math.PI * 2
    });
  }

  // 8. ANIMATION LOOP
  const clock = new THREE.Clock();
  let lastAutoSwitch = 0;
  let currentAutoPlayer = 0;

  function animate() {
    currentAnimFrameId = requestAnimationFrame(animate);
    const delta = clock.getDelta();
    const time = clock.getElapsedTime();

    ringMesh.rotation.z += turnDirection * delta * 0.42;
    glassTableMat.opacity = 0.86 + Math.sin(time * 1.8) * 0.08;

    const pulse = 1 + Math.sin(time * 2.0) * 0.03;
    centerGlow.scale.set(pulse, pulse, 1);

    // Schallwellen sanft nach außen wandern lassen
    for (let i = 0; i < soundWaves.length; i++) {
      const w = soundWaves[i];
      const progress = (time * 0.12 + w.offset) % 1;
      const scaleXY = 1 + progress * 2.8;
      w.mesh.scale.set(1.18 * scaleXY, 0.92 * scaleXY, 1);
      w.mesh.material.opacity = (1 - progress) * 0.16;
    }

    // Noten sanft im Nebel auf- und abtreiben lassen
    for (let i = 0; i < musicNotes.length; i++) {
      const n = musicNotes[i];
      n.sprite.position.y = n.baseY + Math.sin(time * n.speedY + n.phase) * 0.55;
      n.sprite.position.x += n.driftX * delta;
      if (n.sprite.position.x > 26) n.sprite.position.x = -26;
      if (n.sprite.position.x < -26) n.sprite.position.x = 26;
    }

    // Bokeh im weiten Nebel treiben lassen
    for (let i = 0; i < bokehParticles.length; i++) {
      const p = bokehParticles[i];
      p.mesh.position.x += p.vx * delta;
      p.mesh.position.z += p.vz * delta;
      p.mesh.material.opacity = 0.14 + Math.sin(time * 1.1 + p.phase) * 0.09;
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

  // Resize Handler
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
