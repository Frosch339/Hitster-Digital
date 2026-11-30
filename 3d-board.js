import * as THREE from "three";

window.init3DBoard = function (container) {
  if (!container) return;
  container.innerHTML = "";

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#7a0c18");
  scene.fog = new THREE.FogExp2("#7a0c18", 0.022);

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
    grad.addColorStop(0.45, midColor);
    grad.addColorStop(1, outerColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // 2. UNTERGRUND: Low-Poly Facetten-Boden
  const planeGeo = new THREE.PlaneGeometry(46, 36, 24, 18);
  planeGeo.rotateX(-Math.PI / 2);

  const posAttr = planeGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    if (Math.abs(x) < 21 && Math.abs(z) < 16) {
      posAttr.setX(i, x + (Math.random() - 0.5) * 1.1);
      posAttr.setZ(i, z + (Math.random() - 0.5) * 1.1);
      posAttr.setY(i, (Math.random() - 0.5) * 0.08);
    }
  }

  const facetGeo = planeGeo.toNonIndexed();
  facetGeo.computeVertexNormals();

  const fPos = facetGeo.attributes.position;
  const colors = new Float32Array(fPos.count * 3);
  const facetMeta = [];

  const colorCenter = new THREE.Color("#f59b14");
  const colorMid = new THREE.Color("#de320b");
  const colorEdge = new THREE.Color("#780815");

  for (let i = 0; i < fPos.count; i += 3) {
    const cx = (fPos.getX(i) + fPos.getX(i + 1) + fPos.getX(i + 2)) / 3;
    const cz = (fPos.getZ(i) + fPos.getZ(i + 1) + fPos.getZ(i + 2)) / 3;
    const dist = Math.sqrt(cx * cx + (cz * 1.25) * (cz * 1.25));

    const baseColor = new THREE.Color();
    if (dist < 6.2) {
      baseColor.lerpColors(colorCenter, colorMid, dist / 6.2);
    } else {
      const t = Math.min((dist - 6.2) / 11.5, 1);
      baseColor.lerpColors(colorMid, colorEdge, t);
    }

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

  const boardMesh = new THREE.Mesh(
    facetGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true })
  );
  scene.add(boardMesh);

  // 3. GEDÄMMTER ZENTRALER GOLD-GLOW
  const centerGlowTex = createRadialTexture(
    "rgba(255, 225, 140, 0.38)",
    "rgba(255, 145, 25, 0.16)",
    "rgba(255, 90, 0, 0)"
  );
  const centerGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 9.2),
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

  // 4. SCHALLPLATTEN-LICHTWELLEN IM ÄUSSEREN BEREICH (konzentrische, weiche Leuchtringe)
  const vinylCanvas = document.createElement("canvas");
  vinylCanvas.width = 512;
  vinylCanvas.height = 512;
  const vinylCtx = vinylCanvas.getContext("2d");
  const vinylImgData = vinylCtx.createImageData(512, 512);
  const vinylTex = new THREE.CanvasTexture(vinylCanvas);
  vinylTex.colorSpace = THREE.SRGBColorSpace;

  // Vorberechnete Abstands-Matrix für flüssige 60-FPS-Wellenanimation
  const distGrid = new Float32Array(512 * 512);
  const maskGrid = new Float32Array(512 * 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const dx = (x - 256) / 256;
      const dy = (y - 256) / 256;
      const r = Math.sqrt(dx * dx + dy * dy);
      const idx = y * 512 + x;
      distGrid[idx] = r;

      // Sanftes Einblenden ab dem Rand der Mitte (r = 0.36) und Ausblenden nach außen (r = 0.98)
      if (r > 0.34 && r < 0.98) {
        const fadeIn = Math.min((r - 0.34) / 0.16, 1);
        const fadeOut = 1 - Math.max((r - 0.65) / 0.33, 0);
        // Glatte S-Kurve (Smoothstep)
        const sIn = fadeIn * fadeIn * (3 - 2 * fadeIn);
        const sOut = fadeOut * fadeOut * (3 - 2 * fadeOut);
        maskGrid[idx] = sIn * sOut;
      } else {
        maskGrid[idx] = 0;
      }
    }
  }

  function updateVinylGrooves(time) {
    const data = vinylImgData.data;
    for (let i = 0; i < distGrid.length; i++) {
      const mask = maskGrid[i];
      const p = i * 4;
      if (mask <= 0.001) {
        data[p + 3] = 0;
        continue;
      }

      const r = distGrid[i];
      // Konzentrische Schallplatten-Rillen, die sanft nach außen pulsieren
      const wave1 = Math.sin(r * 78.0 - time * 2.4) * 0.5 + 0.5;
      // Zweite, breitere Lichtwelle für organisches Pulsieren
      const wave2 = Math.sin(r * 22.0 - time * 1.4) * 0.5 + 0.5;

      // Weiche Lichtkämme statt harter Striche (Potenz sorgt für sanftes Leuchten)
      const grooveGlow = Math.pow(wave1, 2.2) * (0.45 + 0.55 * wave2);
      const alpha = grooveGlow * mask * 52; // Dezente, edle Leuchtkraft

      data[p] = 255;     // R (warmes Gold-Weiß)
      data[p + 1] = 215; // G
      data[p + 2] = 145; // B
      data[p + 3] = alpha;
    }
    vinylCtx.putImageData(vinylImgData, 0, 0);
    vinylTex.needsUpdate = true;
  }

  const vinylGroovesMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(23.5, 17.5),
    new THREE.MeshBasicMaterial({
      map: vinylTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  vinylGroovesMesh.rotation.x = -Math.PI / 2;
  vinylGroovesMesh.position.y = 0.065;
  scene.add(vinylGroovesMesh);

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
        ctx.strokeStyle = `rgba(255, 248, 220, ${0.04 + t1 * 0.62})`;
        ctx.lineWidth = 26;
        ctx.lineCap = "butt";
        ctx.stroke();
      }

      const tipX = Math.cos(endAngle) * radius;
      const tipY = Math.sin(endAngle) * radius;
      ctx.save();
      ctx.translate(tipX, tipY);
      ctx.rotate(endAngle + Math.PI / 2);

      ctx.shadowColor = "rgba(255, 220, 120, 0.85)";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "rgba(255, 250, 230, 0.85)";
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

  // 6. HAUCHZARTE, KANTENLOSE GLASSCHEIBE ÜBER DER MITTE
  function createSubtleGlassSheen() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");

    // Sehr weicher radialer Glas-Glanz, der nahtlos in die Schallplatten-Rillen übergeht
    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 250);
    grad.addColorStop(0.0, "rgba(255, 252, 240, 0.06)");
    grad.addColorStop(0.65, "rgba(255, 245, 220, 0.03)");
    grad.addColorStop(1.0, "rgba(255, 245, 220, 0.0)");

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const glassOverlay = new THREE.Mesh(
    new THREE.PlaneGeometry(13.5, 9.8),
    new THREE.MeshBasicMaterial({
      map: createSubtleGlassSheen(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
    );
glassOverlay.rotation.x = -Math.PI / 2;
glassOverlay.position.y = 0.12;
scene.add(glassOverlay);
// 7. AKTIVER SPIELER SPOTLIGHT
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
// 8. SCHWEBENDE LICHTFLECKEN / BOKEH-PARTIKEL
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
// 9. ANIMATION LOOP
const clock = new THREE.Clock();
let lastAutoSwitch = 0;
let currentAutoPlayer = 0;
function animate() {
requestAnimationFrame(animate);
const delta = clock.getDelta();
const time = clock.getElapsedTime();
// Pulsierende Schallplatten-Lichtwellen im äußeren Bereich aktualisieren
updateVinylGrooves(time);
// Richtungsring drehen
ringMesh.rotation.z += turnDirection * delta * 0.42;
// Gedämmten zentralen Gold-Glow sanft pulsieren lassen
const pulse = 1 + Math.sin(time * 2.0) * 0.035;
centerGlow.scale.set(pulse, pulse, 1);
// Low-Poly Dreiecke schimmern lassen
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
