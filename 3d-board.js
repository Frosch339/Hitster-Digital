
import * as THREE from "three";

window.init3DBoard = function (container) {
  if (!container) {
    console.error("3D-Spielbrett: Container fehlt.");
    return;
  }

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

  camera.position.set(0, 10, 13);
  camera.lookAt(0, 0, 0);

  // Renderer
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false
  });

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  container.appendChild(renderer.domElement);

  // Beleuchtung
  const ambient = new THREE.HemisphereLight("#ffffff", "#3b101b", 2);
  scene.add(ambient);

  const mainLight = new THREE.DirectionalLight("#ffffff", 2);
  mainLight.position.set(-5, 10, 7);
  scene.add(mainLight);

  // Abgerundetes UNO-inspiriertes Spielbrett
  const boardShape = new THREE.Shape();

  const width = 11;
  const height = 7;
  const radius = 3.2;

  boardShape.moveTo(-width / 2 + radius, -height / 2);
  boardShape.lineTo(width / 2 - radius, -height / 2);
  boardShape.quadraticCurveTo(
    width / 2, -height / 2,
    width / 2, -height / 2 + radius
  );
  boardShape.lineTo(width / 2, height / 2 - radius);
  boardShape.quadraticCurveTo(
    width / 2, height / 2,
    width / 2 - radius, height / 2
  );
  boardShape.lineTo(-width / 2 + radius, height / 2);
  boardShape.quadraticCurveTo(
    -width / 2, height / 2,
    -width / 2, height / 2 - radius
  );
  boardShape.lineTo(-width / 2, -height / 2 + radius);
  boardShape.quadraticCurveTo(
    -width / 2, -height / 2,
    -width / 2 + radius, -height / 2
  );

  const boardGeometry = new THREE.ExtrudeGeometry(boardShape, {
    depth: 0.35,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.12,
    bevelThickness: 0.12
  });

  const boardMaterial = new THREE.MeshStandardMaterial({
    color: "#551321",
    roughness: 0.65
  });

  const board = new THREE.Mesh(boardGeometry, boardMaterial);
  board.rotation.x = -Math.PI / 2;
  board.position.y = 0;
  scene.add(board);

  // Innere Spielfläche
  const surfaceGeometry = new THREE.CircleGeometry(1, 96);
  surface.scale.set(5.35, 3.35, 1);
  const surfaceMaterial = new THREE.MeshStandardMaterial({
    color: "#bd2945",
    roughness: 0.85
  });

  const surface = new THREE.Mesh(surfaceGeometry, surfaceMaterial);
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = 0.38;
  scene.add(surface);

  renderer.render(scene, camera);

  // Größenänderung
  window.addEventListener("resize", () => {
    const width = container.clientWidth;
    const height = container.clientHeight;

    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  });
};
