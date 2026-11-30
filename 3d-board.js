import * as THREE from "three";

window.init3DBoard = function (container) {
  if (!container) return;
  container.innerHTML = "";

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#7a0c18");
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

  // LICHTER FÜR DAS GLAS-SPIELBRETT (für Glanzpunkte & Kantenreflexe)
  const hemiLight = new THREE.HemisphereLight("#fff5e6", "#4a060e", 1.4);
  scene.add(hemiLight);

  const specLight1 = new THREE.DirectionalLight("#ffffff", 2.8);
  specLight1.position.set(-6, 12, 7);
  scene.add(specLight1);

  const specLight2 = new THREE.PointLight("#ffd27d", 18, 25);
  specLight2.position.set(0, 4, 0);
  scene.add(specLight2);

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

  // 2. UNTERGRUND: Low-Poly Facetten-Boden mit Gold-Orange-Rot-Verlauf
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

  const colorCenter = new THREE.Color("#ffae19");
  const colorMid = new THREE.Color("#e8380d");
  const colorEdge = new THREE.Color("#7d0916");

  for (let i = 0; i < fPos.count; i += 3) {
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

  // 3. ZENTRALER GOLD-GLOW (unter dem Glas)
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

  // 4. ROTIERENDER RICHTUNGSRING MIT ZWEI PFEILEN (liegt UNTER dem Glas)
  function createDirectionRingTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    const cx = 512;
    const cy = 512;
    const radius = 365;

    ctx.clearRect(0, 0, 1024, 1024);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 38, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 245, 210, 0.28)";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();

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
        ctx.strokeStyle = `rgba(255, 250, 230, ${0.05 + t1 * 0.65})`;
        ctx.lineWidth = 28;
        ctx.lineCap = "butt";
        ctx.stroke();
      }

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

  // 5. AKTIVER SPIELER SPOTLIGHT
  const playerSpots = [
    { x: -7.5, z: -3.8 },
    { x: 5.5, z: -4.2 },
    { x: 8.2, z: -2.2 },
    { x: -6.5, z: 4.5 }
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
  activeSpotMesh.position.set(playerSpots.x, 0.06, playerSpots.z);
  scene.add(activeSpotMesh);

  let targetSpot = new THREE.Vector3(playerSpots.x, 0.06, playerSpots.z);

  window.setActivePlayerSpot = function (playerIndex) {
    const spot = playerSpots[playerIndex % playerSpots.length];
    targetSpot.set(spot.x, 0.06, spot.z);
  };

  // 6. SCHWEBENDE LICHTFLECKEN / BOKEH-PARTIKEL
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
      0.08 + Math.random() * 0.04,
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

  // 7. DAS GLAS-SPIELBRETT IN DER MITTE (liegt ÜBER den Animationen)
  const glassGroup = new THREE.Group();
  glassGroup.position.y = 0.16;
  scene.add(glassGroup);

  const radiusX = 6.6;
  const radiusZ = 4.4;

  // 7a. Ovale 3D-Glasscheibe mit Fase (Bevel)
  const glassShape = new THREE.Shape();
  glassShape.absellipse(0, 0, radiusX, radiusZ, 0, Math.PI * 2, false, 0);

  const glassGeo = new THREE.ExtrudeGeometry(glassShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelSegments: 6,
    steps: 1,
    bevelSize: 0.1,
    bevelThickness: 0.06,
    curveSegments: 96
  });
  glassGeo.rotateX(-Math.PI / 2);

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: "#ffecd6",
    transparent: true,
    opacity: 0.22,
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    ior: 1.5,
    reflectivity: 0.9,
    depthWrite: false
  });

  const glassMesh = new THREE.Mesh(glassGeo, glassMaterial);
  glassMesh.renderOrder = 10;
  glassGroup.add(glassMesh);

// 7b. Lichtbrechende Glaskante (leuchtender ovaler Rand)
const rimPoints = [];
const rimSegments = 128;
for (let i = 0; i <= rimSegments; i++) {
const theta = (i / rimSegments) * Math.PI * 2;
rimPoints.push(
new THREE.Vector3(
Math.cos(theta) * (radiusX + 0.06),
0.15,
Math.sin(theta) * (radiusZ + 0.06)
)
);
}
const rimGeo = new THREE.BufferGeometry().setFromPoints(rimPoints);
const rimMat = new THREE.LineBasicMaterial({
color: "#fff4d6",
transparent: true,
opacity: 0.65,
blending: THREE.AdditiveBlending
});
const glassRim = new THREE.Line(rimGeo, rimMat);
glassRim.renderOrder = 11;
glassGroup.add(glassRim);
// Zweiter weicher Licht-Saum direkt unter der Glaskante
const innerRimPoints = [];
for (let i = 0; i <= rimSegments; i++) {
const theta = (i / rimSegments) * Math.PI * 2;
innerRimPoints.push(
new THREE.Vector3(
Math.cos(theta) * (radiusX - 0.12),
0.17,
Math.sin(theta) * (radiusZ - 0.12)
)
);
}
const innerRimGeo = new THREE.BufferGeometry().setFromPoints(innerRimPoints);
const innerRimMat = new THREE.LineBasicMaterial({
color: "#ffbe55",
transparent: true,
opacity: 0.4,
blending: THREE.AdditiveBlending
});
const innerGlassRim = new THREE.Line(innerRimGeo, innerRimMat);
innerGlassRim.renderOrder = 11;
glassGroup.add(innerGlassRim);
// 7c. Dezenter Lichtreflex auf der Glasoberfläche
function createGlassSheenTexture() {
const canvas = document.createElement("canvas");
canvas.width = 512;
canvas.height = 512;
const ctx = canvas.getContext("2d");
// Diagonaler Soft-Glanz
const grad = ctx.createLinearGradient(0, 0, 512, 512);
grad.addColorStop(0.0, "rgba(255, 255, 255, 0.28)");
grad.addColorStop(0.35, "rgba(255, 250, 235, 0.08)");
grad.addColorStop(0.55, "rgba(255, 255, 255, 0.0)");
grad.addColorStop(0.85, "rgba(255, 235, 190, 0.05)");
grad.addColorStop(1.0, "rgba(255, 255, 255, 0.18)");
ctx.fillStyle = grad;
ctx.beginPath();
ctx.ellipse(256, 256, 250, 250, 0, 0, Math.PI * 2);
ctx.fill();
const tex = new THREE.CanvasTexture(canvas);
tex.colorSpace = THREE.SRGBColorSpace;
return tex;
}
const sheenMesh = new THREE.Mesh(
new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2),
new THREE.MeshBasicMaterial({
map: createGlassSheenTexture(),
transparent: true,
blending: THREE.AdditiveBlending,
depthWrite: false
})
);
sheenMesh.rotation.x = -Math.PI / 2;
sheenMesh.position.y = 0.19;
sheenMesh.renderOrder = 12;
glassGroup.add(sheenMesh);
// 8. ANIMATION LOOP
const clock = new THREE.Clock();
let lastAutoSwitch = 0;
let currentAutoPlayer = 0;
function animate() {
requestAnimationFrame(animate);
const delta = clock.getDelta();
const time = clock.getElapsedTime();
// Richtungsring drehen (unter dem Glas)
ringMesh.rotation.z += turnDirection * delta * 0.42;
// Zentralen Gold-Glow pulsieren lassen
const pulse = 1 + Math.sin(time * 2.2) * 0.04;
centerGlow.scale.set(pulse, pulse, 1);
// Glaskante subtil mit dem Licht atmen lassen
rimMat.opacity = 0.55 + Math.sin(time * 2.2) * 0.12;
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
p.mesh.material.opacity = 0.22 + Math.sin(time * 1.1 + p.phase) * 0.14;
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
