
import * as THREE from "three";

window.init3DBoard = function (container) {
  if (!container) {
    console.error("3D-Spielbrett: Container fehlt.");
    return;
  }

  // Vorherige Darstellung entfernen
  container.innerHTML = "";

  // Szene
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#8f1930");

  // Kamera
  const camera = new THREE.PerspectiveCamera(
    38,
    container.clientWidth / container.clientHeight,
    0.1,
    100
  );

  camera.position.set(0, 14, 11);
  camera.lookAt(0, 0, 0);

  // Renderer
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false
  });

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  container.appendChild(renderer.domElement);

  // Licht
  const ambient = new THREE.HemisphereLight("#ffffff", "#3b101b", 2);
  scene.add(ambient);

  const mainLight = new THREE.DirectionalLight("#ffffff", 2.5);
  mainLight.position.set(-5, 12, 8);
  mainLight.castShadow = true;
  scene.add(mainLight);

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
    bevelSegments: 8,
    steps: 1,
    bevelSize: 0.16,
    bevelThickness: 0.14,
    curveSegments: 64
  });

  const boardMaterial = new THREE.MeshStandardMaterial({
    color: "#551321",
    roughness: 0.55,
    metalness: 0.05
  });

  const board = new THREE.Mesh(boardGeometry, boardMaterial);
  board.rotation.x = -Math.PI / 2;
  board.position.y = 0;
  board.castShadow = true;
  board.receiveShadow = true;
  scene.add(board);

  // Innere ovale Spielfläche
  const surfaceGeometry = new THREE.CircleGeometry(1, 128);

  const surfaceMaterial = new THREE.MeshStandardMaterial({
    color: "#bd2945",
    roughness: 0.85
  });

  const surface = new THREE.Mesh(surfaceGeometry, surfaceMaterial);
  surface.scale.set(7.25, 4.55, 1);
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = 0.43;
  surface.receiveShadow = true;
  scene.add(surface);

  // Zeichnen
  renderer.render(scene, camera);

  // Bildschirmgröße anpassen
  window.addEventListener("resize", () => {
    const width = container.clientWidth;
    const height = container.clientHeight;

    if (!width || !height) return;

    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  });
};
