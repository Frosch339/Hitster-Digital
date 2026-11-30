import * as THREE from "three";

window.init3DBoard = function (container) {
  if (!container) return;
  container.innerHTML = "";

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#7a0c18");
  // Leichter Nebel für weiche Übergänge am Rand
  scene.fog = new THREE.FogExp2("#7a0c18", 0.022);

  // Kamera (dein Blickwinkel bleibt erhalten)
  const camera = new THREE.PerspectiveCamera(
    38,
    container.clientWidth / container.clientHeight,
    0.1,
    100
  );
  camera.position.set(0, 14, 11);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  container.appendChild(renderer.domElement);

  // 1. HELFER: Weiche Radial-Textur für Licht-Glows & Bokeh-Partikel
  function createRadialTexture(innerColor, midColor, outerColor) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.45, midColor);
    grad.addColorStop(1, outerColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // 2. SPIELFLÄCHE: Low-Poly Facetten-Boden mit Gold-Orange-Rot-Verlauf
  const planeGeo = new THREE.PlaneGeometry(46, 36, 24, 18);
  planeGeo.rotateX(-Math.PI / 2);

  // Vertices leicht versetzen für unregelmäßige Dreiecks-Facetten wie im Video
  const posAttr = planeGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    // Ränder stabil lassen, Innenbereich organisch verschieben
    if (Math.abs(x) < 21 && Math.abs(z) < 16) {
      posAttr.setX(i, x + (Math.random() - 0.5) * 1.1);
      posAttr.setZ(i, z + (Math.random() - 0.5) * 1.1);
      posAttr.setY(i, (Math.random() - 0.5) * 0.08);
    }
  }

  // In nicht-indizierte Geometrie umwandeln, damit jedes Dreieck eine eigene Schattierung hat
  const facetGeo = planeGeo.toNonIndexed();
  facetGeo.computeVertexNormals();

  const fPos = facetGeo.attributes.position;
  const colors = new Float32Array(fPos.count * 3);
  const facetMeta = [];

  const colorCenter = new THREE.Color("#ffae19"); // Leuchtendes Goldgelb in der Mitte
  const colorMid = new THREE.Color("#e8380d");    // Kräftiges Rotorange
  const colorEdge = new THREE.Color("#7d0916");   // Tiefes Karmesinrot außen

  for (let i = 0; i < fPos.count; i += 3) {
    // Mittelpunkt des Dreiecks bestimmen
    const cx = (fPos.getX(i) + fPos.getX(i + 1) + fPos.getX(i + 2)) / 3;
    const cz = (fPos.getZ(i) + fPos.getZ(i + 1) + fPos.getZ(i + 2)) / 3;
    const dist = Math.sqrt(cx * cx + (cz * 1.25) * (cz * 1.25));

    const baseColor = new THREE.Color();
    if (dist < 6.5) {
      baseColor.lerpColors(colorCenter, colorMid, dist / 6.5);
    } else {
      const t = Math.min((dist - 6.5) / 11.5, 1);
      baseColor.lerpColors(colorMid, colorEdge, t);
    }

    // Leichte Helligkeitsvariation pro Dreieck für den Kristall-Look
    const shadeOffset = (Math.random() - 0.5) * 0.14;
    baseColor.offsetHSL(0, 0, shadeOffset);

    facetMeta.push({
      baseColor: baseColor.clone(),
      phase: Math.random() * Math.PI * 2,
      speed: 0.6 + Math.random() * 1.2
    });

    for (let v = 0; v < 3; v++) {
      colors[(i + v) * 3] = baseColor.r;
      colors[(i + v) * 3 + 1] = baseColor.g;
      colors[(i + v) * 3 + 2] = baseColor.b;
    }
  }
  facetGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const boardMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true
  });
  const boardMesh = new THREE.Mesh(facetGeo, boardMaterial);
  scene.add(boardMesh);

  // 3. ZENTRALER GOLD-GLOW (unter dem Ablagestapel)
  const centerGlowTex = createRadialTexture(
    "rgba(255, 245, 180, 0.75)",
    "rgba(255, 165, 30, 0.30)",
    "rgba(255, 100, 0, 0)"
  );
  const centerGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(13, 10.5),
    new THREE.MeshBasicMaterial({
      map: centerGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  centerGlow.rotation.x = -Math.PI / 2;
  centerGlow.position.y = 0.05;
  scene.add(centerGlow);

  // 4. ROTIERENDER RICHTUNGSRING MIT ZWEI PFEILEN (wie in der UNO-Mitte)
  function createDirectionRingTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    const cx = 512;
    const cy = 512;
    const radius = 365;

    ctx.clearRect(0, 0, 1024, 1024);

    // Äußerer zarter Leuchtring
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 38, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 245, 210, 0.28)";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();

    // Zwei gegenüberliegende geschwungene Pfeile (Zeichnung im Uhrzeigersinn)
    for (let i = 0; i < 2; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(i * Math.PI);

      // Pfeilbogen mit Verlauf (hinten transparent -> vorne hellweiß)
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
        ctx.strokeStyle = `rgba(255, 250, 230, ${0.05 + t1 * 0.65})`;
        ctx.lineWidth = 28;
        ctx.lineCap = "butt";
        ctx.stroke();
      }

      // Pfeilspitze am Ende (endAngle)
      const tipX = Math.cos(endAngle) * radius;
      const tipY = Math.sin(endAngle) * radius;
      ctx.save();
      ctx.translate(tipX, tipY);
      ctx.rotate(endAngle + Math.PI / 2);

      ctx.shadowColor = "rgba(255, 230, 140, 0.9)";
      ctx.shadowBlur = 18;
      ctx.fillStyle = "rgba(255, 252, 235, 0.85)";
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
  // Leicht oval gestaucht für die Perspektive wie im Video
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

  // Steuerbare Spielrichtung: -1 = Uhrzeigersinn, +1 = gegen den Uhrzeigersinn
  let turnDirection = -1;
  window.setBoardDirection = function (clockwise = true) {
    turnDirection = clockwise ? -1 : 1;
    // Wenn gegen den Uhrzeigersinn, Pfeil-Textur spiegeln
    ringMesh.scale.x = clockwise ? 1 : -1;
  };

  // 5. AKTIVER SPIELER SPOTLIGHT (wandert im Video zwischen den 4 Ecken)
  const playerSpots = [
    { x: -7.5, z: -3.8 }, // Oben Links (AI Luna)
    { x: 5.5, z: -4.2 },  // Oben Rechts (AI Dusty)
    { x: 8.2, z: -2.2 },  // Rechts (AI Chomper)
    { x: -6.5, z: 4.5 }   // Unten Links (Spieler)
  ];

  const spotlightTex = createRadialTexture(
    "rgba(255, 250, 200, 0.85)",
    "rgba(255, 190, 60, 0.35)",
    "rgba(255, 120, 0, 0)"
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

  let targetSpot = new THREE.Vector3(playerSpots[0].x, 0.06, playerSpots[0].z);

  // Funktion, um den Zug per Code weiterzugeben (Index 0 bis 3)
  window.setActivePlayerSpot = function (playerIndex) {
    const spot = playerSpots[playerIndex % playerSpots.length];
    targetSpot.set(spot.x, 0.06, spot.z);
  };

  // 6. SCHWEBENDE LICHTFLECKEN / BOKEH-PARTIKEL (wie im Video sichtbar)
  const bokehTex = createRadialTexture(
    "rgba(255, 230, 170, 0.55)",
    "rgba(255, 140, 60, 0.2)",
    "rgba(255, 80, 20, 0)"
  );
  const bokehParticles = [];
  for (let i = 0; i < 18; i++) {
    const size = 1.4 + Math.random() * 2.4;
    const pMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: bokehTex,
        transparent: true,
        opacity: 0.25 + Math.random() * 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    pMesh.rotation.x = -Math.PI / 2;
    pMesh.position.set(
      (Math.random() - 0.5) * 24,
      0.08 + Math.random() * 0.05,
      (Math.random() - 0.5) * 16
    );
    scene.add(pMesh);
    bokehParticles.push({
      mesh: pMesh,
      vx: (Math.random() - 0.5) * 0.35,
      vz: (Math.random() - 0.5) * 0.25,
      phase: Math.random() * Math.PI * 2
    });
  }

  // 7. ANIMATION LOOP
  const clock = new THREE.Clock();
  let lastAutoSwitch = 0;
  let currentAutoPlayer = 0;

  function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();
    const time = clock.getElapsedTime();

// Richtungsring drehen
ringMesh.rotation.z += turnDirection * delta * 0.42;
// Zentralen Gold-Glow sanft pulsieren lassen
const pulse = 1 + Math.sin(time * 2.2) * 0.04;
centerGlow.scale.set(pulse, pulse, 1);
// Low-Poly Dreiecke subtil schimmern lassen
const colorAttr = facetGeo.attributes.color;
const tempColor = new THREE.Color();
for (let i = 0; i < facetMeta.length; i++) {
const meta = facetMeta[i];
const shimmer = Math.sin(time * meta.speed + meta.phase) * 0.035;
tempColor.copy(meta.baseColor).offsetHSL(0, 0, shimmer);
const idx = i * 3;
colorAttr.setXYZ(idx, tempColor.r, tempColor.g, tempColor.b);
colorAttr.setXYZ(idx + 1, tempColor.r, tempColor.g, tempColor.b);
colorAttr.setXYZ(idx + 2, tempColor.r, tempColor.g, tempColor.b);
}
colorAttr.needsUpdate = true;
// Bokeh-Lichtpunkte treiben lassen
bokehParticles.forEach((p) => {
p.mesh.position.x += p.vx * delta;
p.mesh.position.z += p.vz * delta;
p.mesh.material.opacity = 0.22 + Math.sin(time * 1.1 + p.phase) * 0.14;
if (p.mesh.position.x > 13) p.mesh.position.x = -13;
if (p.mesh.position.x < -13) p.mesh.position.x = 13;
if (p.mesh.position.z > 9) p.mesh.position.z = -9;
if (p.mesh.position.z < -9) p.mesh.position.z = 9;
});
// Spieler-Spotlight weich zur Zielposition bewegen
activeSpotMesh.position.lerp(targetSpot, 0.08);
const spotScale = 1 + Math.sin(time * 4) * 0.05;
activeSpotMesh.scale.set(spotScale, spotScale, 1);
// Demo-Auto-Switch alle 2.5s (kannst du entfernen, sobald deine Spiellogik setActivePlayerSpot aufruft)
if (time - lastAutoSwitch > 2.5) {
lastAutoSwitch = time;
currentAutoPlayer = (currentAutoPlayer + 1) % playerSpots.length;
window.setActivePlayerSpot(currentAutoPlayer);
}
renderer.render(scene, camera);
}
animate();
// Resize Handler
function resize() {
const width = container.clientWidth;
const height = container.clientHeight;
if (!width || !height) return;
camera.aspect = width / height;
camera.updateProjectionMatrix();
renderer.setSize(width, height);
}
window.addEventListener("resize", resize);
};
