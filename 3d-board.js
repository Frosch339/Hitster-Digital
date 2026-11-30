
import * as THREE from "three";

window.init3DBoard = function (container) {
  if (!container) return;

  container.innerHTML = "";

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#8f1930");
  
  // Dynamische rote Spielwelt
  const floorGeometry = new THREE.PlaneGeometry(200, 200);

  const floorMaterial = new THREE.MeshBasicMaterial({
    color: "#761329"
  });

  const floor = new THREE.Mesh(floorGeometry, floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.5;
  scene.add(floor);

  // Dezente Lichtflächen auf dem Boden
  const lightPools = [];

  [
    [-12, -9, 7, 5, "#ff315c", 0.075],
    [12, -7, 8, 6, "#ff5270", 0.065],
    [-10, 9, 9, 5, "#e92c55", 0.07],
    [13, 10, 7, 6, "#ff244f", 0.06]
  ].forEach(([x, z, width, height, color, opacity]) => {
    const geometry = new THREE.CircleGeometry(1, 64);
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false
    });

    const light = new THREE.Mesh(geometry, material);
    light.scale.set(width, height, 1);
    light.rotation.x = -Math.PI / 2;
    light.position.set(x, -0.46, z);
    scene.add(light);

    lightPools.push(light);
  });

  // Leuchtende Dreiecke
  const triangles = [];

  function addTriangle(x, z, size, color, opacity, rotation) {
    const geometry = new THREE.BufferGeometry();

    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([
        0, 0, 0,
        size, 0, 0,
        size * 0.35, 0, size
      ], 3)
    );

    geometry.computeVertexNormals();

    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    const triangle = new THREE.Mesh(geometry, material);
    triangle.position.set(x, -0.44, z);
    triangle.rotation.y = rotation;

    scene.add(triangle);
    triangles.push({
      mesh: triangle,
      startX: x,
      startZ: z,
      phase: Math.random() * Math.PI * 2
    });
  }

  addTriangle(-17, -11, 5, "#ff5474", 0.12, 0.3);
  addTriangle(13, -13, 6, "#ff315c", 0.10, 1.1);
  addTriangle(-15, 8, 7, "#ff5270", 0.09, 2.2);
  addTriangle(17, 7, 5, "#ff244f", 0.12, 0.8);
  addTriangle(2, -15, 4, "#ff7990", 0.08, 2.8);
  addTriangle(-5, 14, 6, "#ff315c", 0.08, 1.7);


  const camera = new THREE.PerspectiveCamera(
    38,
    container.clientWidth / container.clientHeight,
    0.1,
    100
  );

  // Aktueller Blickwinkel bleibt erhalten
  camera.position.set(0, 14, 11);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false
  });

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  container.appendChild(renderer.domElement);

  // Grundbeleuchtung
  const ambient = new THREE.HemisphereLight("#ffffff", "#3b101b", 1.8);
  scene.add(ambient);

  // Hauptlicht
  const mainLight = new THREE.DirectionalLight("#ffffff", 2.5);
  mainLight.position.set(-5, 12, 8);
  mainLight.castShadow = true;
  scene.add(mainLight);

  // Rote Lichtquellen
  const redLight = new THREE.PointLight("#ff244f", 18, 18);
  redLight.position.set(-5, 5, -3);
  scene.add(redLight);

  const pinkLight = new THREE.PointLight("#ff5270", 12, 16);
  pinkLight.position.set(5, 4, 4);
  scene.add(pinkLight);

  // Äußere ovale Brettform
  const boardShape = new THREE.Shape();
  boardShape.absellipse(
    0, 0,
    7.5, 4.8,
    0, Math.PI * 2,
    false,
    0
  );
  boardShape.closePath();

  const boardGeometry = new THREE.ExtrudeGeometry(boardShape, {
    depth: 0.4,
    bevelEnabled: true,
    bevelSegments: 10,
    steps: 1,
    bevelSize: 0.16,
    bevelThickness: 0.14,
    curveSegments: 96
  });

  const boardMaterial = new THREE.MeshStandardMaterial({
    color: "#45101e",
    roughness: 0.38,
    metalness: 0.12
  });

  const board = new THREE.Mesh(boardGeometry, boardMaterial);
  board.rotation.x = -Math.PI / 2;
  board.position.y = 0;
  board.castShadow = true;
  board.receiveShadow = true;
  scene.add(board);

  // Rote Innenfläche
  const surfaceGeometry = new THREE.CircleGeometry(1, 160);

  const surfaceMaterial = new THREE.MeshStandardMaterial({
    color: "#bd2945",
    roughness: 0.72,
    metalness: 0.04
  });

  const surface = new THREE.Mesh(surfaceGeometry, surfaceMaterial);
  surface.scale.set(7.25, 4.55, 1);
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = 0.43;
  surface.receiveShadow = true;
  scene.add(surface);

  // Weicher Lichtschein auf der Spielfläche
  const glowGeometry = new THREE.CircleGeometry(1, 96);

  const glowMaterial = new THREE.MeshBasicMaterial({
    color: "#ff526e",
    transparent: true,
    opacity: 0.13,
    depthWrite: false
  });

  const glow = new THREE.Mesh(glowGeometry, glowMaterial);
  glow.scale.set(4.8, 2.8, 1);
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(0, 0.445, -0.3);
  scene.add(glow);

  // Animation der Lichtquellen
  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);

    const time = clock.getElapsedTime();
    // Lichtflächen bewegen und pulsieren
lightPools.forEach((light, index) => {
  light.material.opacity =
    0.045 + Math.sin(time * 0.35 + index) * 0.018;
});

// Dreiecke minimal bewegen
triangles.forEach((item) => {
  const t = time * 0.18 + item.phase;

  item.mesh.position.x =
    item.startX + Math.sin(t) * 0.18;

  item.mesh.position.z =
    item.startZ + Math.cos(t) * 0.18;

  item.mesh.material.opacity =
    0.07 + Math.sin(t * 0.8) * 0.025;
});

    redLight.position.x = -5 + Math.sin(time * 0.35) * 1.5;
    pinkLight.position.x = 5 + Math.cos(time * 0.3) * 1.5;

    glow.material.opacity = 0.10 + Math.sin(time * 0.7) * 0.035;

    renderer.render(scene, camera);
  }

  animate();

  // Bildschirmgröße anpassen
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
