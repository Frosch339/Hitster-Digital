import * as THREE from "three";

window.init3DBoard = function (container) {
  if (!container) return;
  container.innerHTML = "";

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#730914");
  scene.fog = new THREE.FogExp2("#730914", 0.02);

  // Kamera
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
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  // 1. HELFER: Weiche Radial-Textur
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

  // 2. UNTERGRUND: Deutliche Low-Poly Kristall-Facetten (wie im Video)
  const planeGeo = new THREE.PlaneGeometry(46, 36, 22, 16);
  planeGeo.rotateX(-Math.PI / 2);

  const posAttr = planeGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    if (Math.abs(x) < 21 && Math.abs(z) < 16) {
      posAttr.setX(i, x + (Math.random() - 0.5) * 1.3);
      posAttr.setZ(i, z + (Math.random() - 0.5) * 1.3);
      posAttr.setY(i, (Math.random() - 0.5) * 0.08);
    }
  }

  const facetGeo = planeGeo.toNonIndexed();
  facetGeo.computeVertexNormals();

  const fPos = facetGeo.attributes.position;
  const colors = new Float32Array(fPos.count * 3);
  const facetMeta = [];

  const colorCenter = new THREE.Color("#ff9d14"); // Warmes Bernstein-Gold in der Tischmitte
  const colorMid = new THREE.Color("#d9260b");    // Kräftiges UNO-Rot
  const colorEdge = new THREE.Color("#6e0713");   // Dunkles Karmesinrot außen

  for (let i = 0; i < fPos.count; i += 3) {
    const cx = (fPos.getX(i) + fPos.getX(i + 1) + fPos.getX(i + 2)) / 3;
    const cz = (fPos.getZ(i) + fPos.getZ(i + 1) + fPos.getZ(i + 2)) / 3;
    // Ovale Distanz für den Tischbereich
    const dist = Math.sqrt((cx * 0.85) * (cx * 0.85) + (cz * 1.2) * (cz * 1.2));

    const baseColor = new THREE.Color();
    if (dist < 5.8) {
      baseColor.lerpColors(colorCenter, colorMid, Math.pow(dist / 5.8, 1.3));
    } else {
      const t = Math.min((dist - 5.8) / 10.5, 1);
      baseColor.lerpColors(colorMid, colorEdge, t);
    }

    // Etwas stärkerer Kontrast zwischen den einzelnen Dreiecken für den echten UNO-Look
    const shadeOffset = (Math.random() - 0.5) * 0.18;
    baseColor.offsetHSL(0, 0, shadeOffset);

    facetMeta.push({
      baseColor: baseColor.clone(),
      phase: Math.random() * Math.PI * 2,
      speed: 0.7 + Math.random() * 1.3
    });

    for (let v = 0; v < 3; v++) {
      colors[(i + v) * 3] = baseColor.r;
      colors[(i + v) * 3 + 1] = baseColor.g;
      colors[(i + v) * 3 + 2] = baseColor.b;
    }
  }
  facetGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const boardMesh = new THREE.Mesh(
    facetGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true })
  );
  scene.add(boardMesh);

  // 3. DER OVALE "GLASTISCH"-LICHTKEGEL IN DER MITTE (klarer als der Außenbereich)
  function createTableSpotlightTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    // Weicher, aber erkennbarer ovaler Tischbereich (wie ein Decken-Spotlight auf Glas)
    const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 245);
    grad.addColorStop(0.0, "rgba(255, 210, 110, 0.34)");
    grad.addColorStop(0.68, "rgba(255, 145, 45, 0.18)");
    grad.addColorStop(0.84, "rgba(255, 175, 85, 0.12)"); // Sanfter Übergang am Tischrand
    grad.addColorStop(1.0, "rgba(255, 100, 20, 0.0)");

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const tableLightMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(14.8, 10.6),
    new THREE.MeshBasicMaterial({
      map: createTableSpotlightTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  tableLightMesh.rotation.x = -Math.PI / 2;
  tableLightMesh.position.y = 0.05;
  scene.add(tableLightMesh);

  // 4. SCHALLPLATTEN-LICHTSICHELN IM ÄUSSEREN BEREICH (kreisende Lichtbögen)
  function createVinylSweepTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    const cx = 512;
    const cy = 512;

    ctx.clearRect(0, 0, 1024, 1024);

    // Mehrere unterschiedlich große, gebogene Licht-Sicheln (wie Lichtreflexe auf einer Schallplatte)
    const arcs = [
      { radius: 290, width: 26, start: 0.1, end: 1.35, alpha: 0.16 },
      { radius: 335, width: 14, start: 0.4, end: 1.7, alpha: 0.22 },
      { radius: 375, width: 32, start: 3.2, end: 4.6, alpha: 0.15 },
      { radius: 415, width: 12, start: 3.5, end: 4.9, alpha: 0.20 },
      { radius: 445, width: 22, start: 1.8, end: 2.8, alpha: 0.12 },
      { radius: 315, width: 10, start: 4.9, end: 5.9, alpha: 0.14 }
    ];

    arcs.forEach((arc) => {
      const steps = 40;
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        // An beiden Enden sanft ein- und ausblenden (Sinus-Kurve)
        const fade = Math.sin(t * Math.PI);
        const a1 = arc.start + (arc.end - arc.start) * t;
        const a2 = arc.start + (arc.end - arc.start) * ((s + 1) / steps);

        ctx.beginPath();
        ctx.arc(cx, cy, arc.radius, a1, a2 + 0.01);
        ctx.strokeStyle = `rgba(255, 215, 145, ${fade * arc.alpha})`;
        ctx.lineWidth = arc.width;
        ctx.lineCap = "round";
        ctx.stroke();
      }
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const sweepTex = createVinylSweepTexture();

  // Zwei gegenläufig/unterschiedlich schnell rotierende Ebenen für lebendige Lichtbrechung
  const sweepLayer1 = new THREE.Mesh(
    new THREE.PlaneGeometry(21.5, 15.8),
    new THREE.MeshBasicMaterial({
      map: sweepTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  sweepLayer1.rotation.x = -Math.PI / 2;
  sweepLayer1.position.y = 0.06;
  scene.add(sweepLayer1);

  const sweepLayer2 = new THREE.Mesh(
    new THREE.PlaneGeometry(24.5, 18.0),
    new THREE.MeshBasicMaterial({
      map: sweepTex,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  sweepLayer2.rotation.x = -Math.PI / 2;
  sweepLayer2.rotation.z = Math.PI * 0.7;
  sweepLayer2.position.y = 0.065;
  scene.add(sweepLayer2);

  // 5. ROTIERENDER RICHTUNGSRING MIT ZWEI PFEILEN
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
        ctx.strokeStyle = `rgba(255, 250, 225, ${0.05 + t1 * 0.65})`;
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
      ctx.fillStyle = "rgba(255, 252, 235, 0.88)";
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
  ringGroup.position.y = 0.08;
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
activeSpotMesh.position.set(playerSpots.x, 0.07, playerSpots.z);
scene.add(activeSpotMesh);
let targetSpot = new THREE.Vector3(playerSpots.x, 0.07, playerSpots.z);
window.setActivePlayerSpot = function (playerIndex) {
const spot = playerSpots[playerIndex % playerSpots.length];
targetSpot.set(spot.x, 0.07, spot.z);
};
// 7. SCHWEBENDE LICHTFLECKEN / BOKEH-PARTIKEL
const bokehTex = createRadialTexture(
"rgba(255, 230, 170, 0.50)",
"rgba(255, 140, 60, 0.18)",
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
opacity: 0.22 + Math.random() * 0.32,
blending: THREE.AdditiveBlending,
depthWrite: false
})
);
pMesh.rotation.x = -Math.PI / 2;
pMesh.position.set(
(Math.random() - 0.5) * 24,
0.09 + Math.random() * 0.04,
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
// 8. ANIMATION LOOP
const clock = new THREE.Clock();
let lastAutoSwitch = 0;
let currentAutoPlayer = 0;
function animate() {
requestAnimationFrame(animate);
const delta = clock.getDelta();
const time = clock.getElapsedTime();
// Richtungsring drehen
ringMesh.rotation.z += turnDirection * delta * 0.42;
// Schallplatten-Lichtbögen sanft im äußeren Bereich kreisen & atmen lassen
sweepLayer1.rotation.z += delta * 0.14;
sweepLayer2.rotation.z -= delta * 0.09;
sweepLayer1.material.opacity = 0.75 + Math.sin(time * 1.4) * 0.25;
sweepLayer2.material.opacity = 0.55 + Math.cos(time * 1.1) * 0.20;
// Tisch-Spotlight sanft atmen lassen
const tablePulse = 1 + Math.sin(time * 1.8) * 0.02;
tableLightMesh.scale.set(tablePulse, tablePulse, 1);
// Low-Poly Kristall-Dreiecke schimmern lassen
const colorAttr = facetGeo.attributes.color;
const tempColor = new THREE.Color();
for (let i = 0; i < facetMeta.length; i++) {
const meta = facetMeta[i];
const shimmer = Math.sin(time * meta.speed + meta.phase) * 0.04;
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
p.mesh.material.opacity = 0.20 + Math.sin(time * 1.1 + p.phase) * 0.12;
if (p.mesh.position.x > 13) p.mesh.position.x = -13;
if (p.mesh.position.x < -13) p.mesh.position.x = 13;
if (p.mesh.position.z > 9) p.mesh.position.z = -9;
if (p.mesh.position.z < -9) p.mesh.position.z = 9;
});
// Spieler-Spotlight weich bewegen
activeSpotMesh.position.lerp(targetSpot, 0.08);
const spotScale = 1 + Math.sin(time * 4) * 0.05;
activeSpotMesh.scale.set(spotScale, spotScale, 1);
// Demo-Auto-Switch alle 2.5s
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
