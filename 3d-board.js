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

    const bgColor = new THREE.Color("#160e0b");
    const scene = new THREE.Scene();
    scene.background = bgColor.clone();
    scene.fog = new THREE.FogExp2(bgColor.getHex(), 0.02);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 150);
    camera.position.set(0, 12.2, 12.8);
    camera.lookAt(0, 0.2, 0.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight("#ffe4c4", 0.85));
    const dirLight = new THREE.DirectionalLight("#fff2dc", 2.0);
    dirLight.position.set(4, 15, 8);
    scene.add(dirLight);

    function makeWoodTex() {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#472916";
      ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y++) {
        const v = 45 + Math.sin(y * 0.22) * 14;
        ctx.fillStyle = `rgb(${v + 25}, ${Math.floor(v * 0.6)}, ${Math.floor(v * 0.35)})`;
        ctx.fillRect(0, y, 256, 2);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(3, 3);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const woodMat = new THREE.MeshStandardMaterial({ map: makeWoodTex(), roughness: 0.4 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: "#261b18", roughness: 0.65 });
    const feltMat = new THREE.MeshStandardMaterial({ color: "#1c1820", roughness: 0.9 });
    const ledMat = new THREE.MeshBasicMaterial({ color: "#ffdfa8" });

    const tableGroup = new THREE.Group();
    scene.add(tableGroup);

    const tableBase = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.5, 10.4), woodMat);
    tableBase.position.set(0, 0.0, 0);
    tableGroup.add(tableBase);

    const feltArea = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.12, 7.0), feltMat);
    feltArea.position.set(0, 0.26, -0.05);
    tableGroup.add(feltArea);

    const ledTop = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.03, 0.05), ledMat);
    ledTop.position.set(0, 0.33, -3.55);
    tableGroup.add(ledTop);

    const ledBottom = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.03, 0.05), ledMat);
    ledBottom.position.set(0, 0.33, 3.45);
    tableGroup.add(ledBottom);

    const sidePadGeo = new THREE.BoxGeometry(0.65, 0.26, 8.4);
    const leftPad = new THREE.Mesh(sidePadGeo, leatherMat);
    leftPad.position.set(-7.85, 0.36, -0.1);
    tableGroup.add(leftPad);

    const rightPad = new THREE.Mesh(sidePadGeo, leatherMat);
    rightPad.position.set(7.85, 0.36, -0.1);
    tableGroup.add(rightPad);

    const backPad = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.26, 0.65), leatherMat);
    backPad.position.set(0, 0.36, -4.85);
    tableGroup.add(backPad);

    function makeCardFront(year, artist, title) {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#f5efe4";
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = "#1c1917";
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, 236, 236);

      ctx.fillStyle = "#1c1917";
      ctx.textAlign = "center";
      ctx.font = "bold 18px sans-serif";
      ctx.fillText(artist, 128, 48, 210);

      ctx.font = "900 72px sans-serif";
      ctx.fillText(String(year), 128, 145);

      ctx.font = "italic 16px sans-serif";
      ctx.fillText(title, 128, 215, 210);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    function makeCardBack() {
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext("2d");
      const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
      grad.addColorStop(0, "#f59e0b");
      grad.addColorStop(0.55, "#ec4899");
      grad.addColorStop(1, "#18141c");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);

      ctx.fillStyle = "#121016";
      ctx.beginPath();
      ctx.arc(128, 128, 72, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f59e0b";
      ctx.font = "bold 28px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("♪", 128, 130);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    const backMat = new THREE.MeshStandardMaterial({ map: makeCardBack(), roughness: 0.4 });
    const edgeMat = new THREE.MeshStandardMaterial({ color: "#e5dccb", roughness: 0.6 });

    function makeCard(song, faceUp = true) {
      const frontMat = new THREE.MeshStandardMaterial({
        map: makeCardFront(song.year, song.artist, song.title),
        roughness: 0.4
      });
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.03, 1.4),
        [edgeMat, edgeMat, frontMat, backMat, edgeMat, edgeMat]
      );
      mesh.rotation.x = faceUp ? 0 : Math.PI;
      return mesh;
    }

    const demoCards = [
      { year: 1965, artist: "Simon & Garfunkel", title: "The Sound of Silence" },
      { year: 1985, artist: "a-ha", title: "Take On Me" },
      { year: 2005, artist: "Nickelback", title: "Photograph" }
    ];
    demoCards.forEach((s, i) => {
      const card = makeCard(s, true);
      card.position.set((i - 1) * 2.1, 0.35, -0.3);
      tableGroup.add(card);
    });

    for (let i = 0; i < 10; i++) {
      const st = new THREE.Mesh(
        new THREE.BoxGeometry(1.45, 0.03, 1.1),
        [edgeMat, edgeMat, backMat, backMat, edgeMat, edgeMat]
      );
      st.position.set(-4.8, 0.34 + i * 0.032, 2.2);
      tableGroup.add(st);
    }

    const discoBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 20, 16),
      new THREE.MeshStandardMaterial({ color: "#e2e8f0", metalness: 0.9, roughness: 0.15, flatShading: true })
    );
    discoBall.position.set(0, 0.78, 1.6);
    tableGroup.add(discoBall);

    window.setActivePlayerSpot = function () {};
    window.setBoardDirection = function () {};

    const clock = new THREE.Clock();
    function animate() {
      currentAnimFrameId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      discoBall.rotation.y += delta * 0.8;
      renderer.render(scene, camera);
    }
    animate();

    currentResizeHandler = function () {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", currentResizeHandler);
  } catch (err) {
    console.error("Fehler in init3DBoard:", err);
  }
};
