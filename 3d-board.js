import * as THREE from "three";

// Wird später vom Spielbrett aufgerufen.
window.init3DBoard = function (container) {
  if (!container) {
    console.error("3D-Spielbrett: Container fehlt.");
    return;
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#8f1930");

  const camera = new THREE.PerspectiveCamera(
    45,
    container.clientWidth / container.clientHeight,
    0.1,
    100
  );

  camera.position.set(0, 7, 10);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false
  });

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);

  container.appendChild(renderer.domElement);

  const light = new THREE.HemisphereLight("#ffffff", "#4b1020", 2);
  scene.add(light);

  const tableGeometry = new THREE.PlaneGeometry(16, 10);
  const tableMaterial = new THREE.MeshStandardMaterial({
    color: "#b92743",
    roughness: 0.8
  });

  const table = new THREE.Mesh(tableGeometry, tableMaterial);
  table.rotation.x = -Math.PI / 2;
  scene.add(table);

  renderer.render(scene, camera);
};
