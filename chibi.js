import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const PEEK_MIN_KEY = "suzu-peek-minimized";
const MOBILE_MQ = window.matchMedia("(max-width: 720px)");
const REDUCE_MOTION_MQ = window.matchMedia("(prefers-reduced-motion: reduce)");

function notifyChibiReady() {
  window.dispatchEvent(new CustomEvent("suzu:chibi-ready"));
}

function initChibiMascot() {
  const dock = document.getElementById("suzu-peek");
  const body = document.getElementById("peek-body");
  const wrap = document.getElementById("peek-chibi");
  const minimizeBtn = document.getElementById("peek-minimize");
  const restoreBtn = document.getElementById("peek-restore");
  const patHand = document.getElementById("peek-pat-hand");
  const patHearts = [...document.querySelectorAll("#peek-hearts .peek-heart")];
  if (!dock || !body || !wrap) {
    notifyChibiReady();
    return;
  }

  let minimized = false;
  try {
    minimized = sessionStorage.getItem(PEEK_MIN_KEY) === "1";
  } catch {}

  const applyMinimizedUI = (isMin) => {
    minimized = isMin;
    body.hidden = isMin;
    if (restoreBtn) restoreBtn.hidden = !isMin;
    try {
      if (isMin) sessionStorage.setItem(PEEK_MIN_KEY, "1");
      else sessionStorage.removeItem(PEEK_MIN_KEY);
    } catch {}
  };

  applyMinimizedUI(minimized);

  const W = 200;
  const H = 176;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "default",
    });
  } catch {
    dock.hidden = true;
    notifyChibiReady();
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MOBILE_MQ.matches ? 1.75 : 2));
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  wrap.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, W / H, 0.1, 30);
  camera.position.set(0, 0.25, 5.25);
  camera.lookAt(0, 0.22, 0);

  // Soft velvety Nendoroid lighting
  scene.add(new THREE.HemisphereLight(0xfff5fa, 0x7b5670, 1.35));
  const keyLight = new THREE.DirectionalLight(0xfff8f5, 1.25);
  keyLight.position.set(2.2, 3.5, 4.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xf596c2, 0.72);
  rimLight.position.set(-3.2, 1.8, -2.5);
  scene.add(rimLight);

  // ---------------- Dynamic 2D Anime Face Texture ----------------
  const faceCanvas = document.createElement("canvas");
  faceCanvas.width = 1024;
  faceCanvas.height = 512;
  const fctx = faceCanvas.getContext("2d");
  const faceTexture = new THREE.CanvasTexture(faceCanvas);
  faceTexture.colorSpace = THREE.SRGBColorSpace;
  faceTexture.anisotropy = 4;

  function drawFace({ eyeX = 0, eyeY = 0, blink = 0, happy = false } = {}) {
    const ctx = fctx;
    ctx.fillStyle = "#fff1ea";
    ctx.fillRect(0, 0, 1024, 512);

    const topWarm = ctx.createLinearGradient(0, 120, 0, 390);
    topWarm.addColorStop(0, "rgba(182, 144, 152, 0.24)");
    topWarm.addColorStop(0.36, "rgba(255, 224, 220, 0.10)");
    topWarm.addColorStop(0.62, "rgba(255, 241, 234, 0)");
    topWarm.addColorStop(1, "rgba(232, 165, 178, 0.22)");
    ctx.fillStyle = topWarm;
    ctx.fillRect(0, 0, 1024, 512);

    const cx = 512;
    const eyeYBase = 284;
    const eyeGap = 58;

    // Rosy blush cheeks
    for (const side of [-1, 1]) {
      const bx = cx + side * (eyeGap + 14);
      const by = eyeYBase + 40;
      const grad = ctx.createRadialGradient(bx, by, 4, bx, by, 40);
      grad.addColorStop(0, happy ? "rgba(255, 126, 156, 0.64)" : "rgba(255, 142, 168, 0.50)");
      grad.addColorStop(0.62, "rgba(255, 162, 184, 0.22)");
      grad.addColorStop(1, "rgba(255, 162, 184, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(bx, by, 40, 24, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(235, 108, 142, 0.44)";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(bx + i * 10 - 2.5, by + 5);
        ctx.lineTo(bx + i * 10 + 2.5, by - 4.5);
        ctx.stroke();
      }
    }

    // Purple-to-gold eyes
    for (const side of [-1, 1]) {
      const ex = cx + side * eyeGap;
      const ey = eyeYBase;

      if (happy) {
        ctx.strokeStyle = "#482634";
        ctx.lineWidth = 8.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(ex, ey + 14, 31, Math.PI * 1.14, Math.PI * 1.86);
        ctx.stroke();
        continue;
      }

      const open = Math.max(0.05, 1 - blink);
      ctx.save();
      ctx.translate(ex, ey);

      if (open <= 0.14) {
        ctx.strokeStyle = "#482634";
        ctx.lineWidth = 7.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-31, 4);
        ctx.quadraticCurveTo(0, 15, 31, 4);
        ctx.stroke();
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 2, 36, 34 * open, 0, 0, Math.PI * 2);
        ctx.clip();

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-44, -44, 88, 88);

        const ix = eyeX * 10.5;
        const iy = Math.max(-5.5, Math.min(7.5, eyeY * 7));
        ctx.save();
        ctx.translate(ix, iy);

        const irisGrad = ctx.createLinearGradient(0, -30, 0, 32);
        irisGrad.addColorStop(0.0, "#4a226a");
        irisGrad.addColorStop(0.46, "#884ebb");
        irisGrad.addColorStop(0.73, "#cc8de8");
        irisGrad.addColorStop(0.85, "#ffe48c");
        irisGrad.addColorStop(1.0, "#fff6c8");
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.ellipse(0, 3, 29, 31, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#3f1c59";
        ctx.beginPath();
        ctx.ellipse(0, 3, 11.5, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(238, 192, 255, 0.58)";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, 3, 18, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(-10.5, -10.5, 8.8, 10.5, -0.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(11.5, 11.5, 4.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
        ctx.beginPath();
        ctx.arc(12.5, -11.5, 3.0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
        ctx.restore();

        // Upper eyelash aligned cleanly along the exact upper rim of the eye aperture
        ctx.strokeStyle = "#452332";
        ctx.lineWidth = 8.0;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.ellipse(0, 2, 37, 35 * open, 0, Math.PI * 1.07, Math.PI * 1.93);
        ctx.stroke();

        ctx.strokeStyle = "rgba(72, 38, 52, 0.34)";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-20, 32 * open);
        ctx.quadraticCurveTo(0, 36 * open, 20, 32 * open);
        ctx.stroke();

        ctx.strokeStyle = "#6c5258";
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-18, -48);
        ctx.quadraticCurveTo(0, -55, 18, -48);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Tiny nose dot
    ctx.fillStyle = "rgba(180, 118, 128, 0.42)";
    ctx.beginPath();
    ctx.arc(cx, eyeYBase + 34, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Smiling mouth with Suzu's tiny kitsune fang
    const my = eyeYBase + 56;
    ctx.save();
    ctx.translate(cx, my);
    ctx.fillStyle = "#e36f85";
    ctx.beginPath();
    ctx.moveTo(-18, -2);
    ctx.quadraticCurveTo(0, -5, 18, -2);
    ctx.quadraticCurveTo(16, happy ? 25 : 19, 0, happy ? 26 : 20);
    ctx.quadraticCurveTo(-16, happy ? 25 : 19, -18, -2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffa1b2";
    ctx.beginPath();
    ctx.ellipse(0, happy ? 16 : 13, 10.5, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#7a3b4b";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-19, -2);
    ctx.quadraticCurveTo(0, -5, 19, -2);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(7, -3);
    ctx.lineTo(13, -2);
    ctx.lineTo(10.5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    faceTexture.needsUpdate = true;
  }
  drawFace();

  // ---------------- Materials ----------------
  const matSkin = new THREE.MeshStandardMaterial({ map: faceTexture, roughness: 0.72, metalness: 0.0 });
  const matHair = new THREE.MeshStandardMaterial({ color: 0xa18b89, roughness: 0.65, metalness: 0.02 });
  const matHairMid = new THREE.MeshStandardMaterial({ color: 0x897373, roughness: 0.68, metalness: 0.02 });
  const matHairDark = new THREE.MeshStandardMaterial({ color: 0x675257, roughness: 0.72, metalness: 0.02 });
  const matFluff = new THREE.MeshStandardMaterial({ color: 0xfff9fb, roughness: 0.88, metalness: 0.0 });
  const matEarPink = new THREE.MeshStandardMaterial({ color: 0xf2a9bc, roughness: 0.78 });
  const matBowLilac = new THREE.MeshStandardMaterial({ color: 0xb876cf, roughness: 0.45, metalness: 0.05 });
  const matBowPink = new THREE.MeshStandardMaterial({ color: 0xf49bc4, roughness: 0.45, metalness: 0.04 });
  const matCloak = new THREE.MeshStandardMaterial({ color: 0x3b3248, roughness: 0.75 });
  const matGold = new THREE.MeshStandardMaterial({ color: 0xe8ca6f, roughness: 0.3, metalness: 0.55 });
  const matGem = new THREE.MeshStandardMaterial({ color: 0xd94b8c, roughness: 0.2, metalness: 0.15 });
  const matPinDark = new THREE.MeshStandardMaterial({ color: 0x4b3d59, roughness: 0.4 });

  // ---------------- Character Rig ----------------
  const root = new THREE.Group();
  root.position.set(0, -0.62, 0);
  scene.add(root);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, -0.76, -0.04);
  root.add(bodyGroup);

  const cloakMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.68, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.55),
    matCloak
  );
  cloakMesh.scale.set(1.18, 0.85, 0.82);
  bodyGroup.add(cloakMesh);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.22, 24), matFluff);
  collar.position.set(0, 0.42, 0.02);
  bodyGroup.add(collar);

  const chestBow = new THREE.Group();
  chestBow.position.set(0, 0.24, 0.46);
  const wingGeo = new THREE.SphereGeometry(0.14, 16, 12);
  const leftChestWing = new THREE.Mesh(wingGeo, matBowLilac);
  leftChestWing.scale.set(1.3, 0.78, 0.45);
  leftChestWing.position.x = -0.14;
  leftChestWing.rotation.z = 0.2;
  const rightChestWing = leftChestWing.clone();
  rightChestWing.position.x = 0.14;
  rightChestWing.rotation.z = -0.2;
  const chestGem = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), matGold);
  chestGem.scale.set(1, 1.15, 0.7);
  chestBow.add(leftChestWing, rightChestWing, chestGem);
  bodyGroup.add(chestBow);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.22, 0);
  root.add(headPivot);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.84, 48, 36), matSkin);
  headMesh.rotation.y = -Math.PI / 2;
  headMesh.scale.set(0.98, 0.94, 0.96);
  headPivot.add(headMesh);

  const backHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.90, 36, 28, 0, Math.PI * 2, 0, Math.PI * 0.56),
    matHair
  );
  backHair.position.set(0, 0.06, -0.14);
  backHair.rotation.x = -0.64;
  backHair.scale.set(1.01, 0.99, 1.02);
  headPivot.add(backHair);

  const headCenter = new THREE.Vector3(0, 0.02, -0.02);
  function makeHairLock(
    points,
    { width = 0.15, depth = 0.07, segs = 22, radSegs = 12, colorMat = matHair, fullEnd = 0.66 } = {}
  ) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const positions = [];
    const indices = [];
    const sideVec = new THREE.Vector3();
    const normVec = new THREE.Vector3();
    const outVec = new THREE.Vector3();
    const vPos = new THREE.Vector3();

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      outVec.copy(p).sub(headCenter);
      if (outVec.lengthSq() < 1e-4) outVec.set(0, 0, 1);
      else outVec.normalize();

      sideVec.crossVectors(tangent, outVec);
      if (sideVec.lengthSq() < 1e-4) sideVec.set(1, 0, 0);
      else sideVec.normalize();
      normVec.crossVectors(sideVec, tangent).normalize();

      let wScale;
      if (t < 0.08) {
        wScale = 0.12 + (t / 0.08) * 0.88;
      } else if (t <= fullEnd) {
        wScale = 1.0 + Math.sin(((t - 0.08) / (fullEnd - 0.08)) * Math.PI) * 0.10;
      } else {
        const u = (t - fullEnd) / (1 - fullEnd);
        wScale = Math.max(0.015, Math.pow(1 - u, 1.35));
      }
      const dScale = Math.max(0.02, wScale * (1 - t * 0.25));

      for (let j = 0; j <= radSegs; j++) {
        const a = (j / radSegs) * Math.PI * 2;
        const ca = Math.cos(a) * width * wScale;
        const sa = Math.sin(a) * depth * dScale;
        vPos.copy(p).addScaledVector(sideVec, ca).addScaledVector(normVec, sa);
        positions.push(vPos.x, vPos.y, vPos.z);
      }
    }

    const ring = radSegs + 1;
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < radSegs; j++) {
        const a = i * ring + j;
        const b = (i + 1) * ring + j;
        const c = (i + 1) * ring + j + 1;
        const d = i * ring + j + 1;
        indices.push(a, b, d, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, colorMat);
  }

  function makeStrand({ width, length, thickness = 0.42, colorMat = matHair, curveIn = 0.20, flare = 0.06 }) {
    const geo = new THREE.CylinderGeometry(width * 0.85, 0.004, length, 14, 12, false);
    geo.translate(0, -length / 2, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = Math.min(1, Math.max(0, -y / length));
      const profile = Math.sin(Math.pow(1 - t, 0.85) * Math.PI * 0.85) + 0.12 * (1 - t);
      const x = pos.getX(i) * (0.45 + profile * 0.75);
      const z = pos.getZ(i) * thickness * (0.45 + profile * 0.65);
      const bendZ = Math.sin(t * Math.PI) * flare - Math.pow(t, 1.7) * curveIn;
      pos.setXYZ(i, x, y, z + bendZ);
    }
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, colorMat);
  }

  // Bangs & cheek-hugging side locks
  const hairFrontGroup = new THREE.Group();
  headPivot.add(hairFrontGroup);

  hairFrontGroup.add(
    makeHairLock(
      [
        [0.0, 0.85, 0.06],
        [0.0, 0.66, 0.62],
        [0.01, 0.34, 0.87],
        [0.02, -0.01, 0.88],
      ],
      { width: 0.135, depth: 0.062, colorMat: matHair, fullEnd: 0.54 }
    )
  );

  for (const s of [-1, 1]) {
    hairFrontGroup.add(
      makeHairLock(
        [
          [s * 0.04, 0.85, 0.06],
          [s * 0.11, 0.64, 0.61],
          [s * 0.12, 0.36, 0.85],
          [s * 0.11, 0.1, 0.86],
        ],
        { width: 0.125, depth: 0.056, colorMat: matHairMid, fullEnd: 0.52 }
      )
    );

    hairFrontGroup.add(
      makeHairLock(
        [
          [s * 0.08, 0.84, 0.07],
          [s * 0.2, 0.62, 0.59],
          [s * 0.23, 0.32, 0.83],
          [s * 0.21, 0.08, 0.84],
        ],
        { width: 0.145, depth: 0.064, colorMat: matHair, fullEnd: 0.56 }
      )
    );

    hairFrontGroup.add(
      makeHairLock(
        [
          [s * 0.15, 0.83, 0.06],
          [s * 0.36, 0.58, 0.54],
          [s * 0.41, 0.26, 0.76],
          [s * 0.39, 0.02, 0.76],
        ],
        { width: 0.16, depth: 0.068, colorMat: matHair, fullEnd: 0.58 }
      )
    );

    hairFrontGroup.add(
      makeHairLock(
        [
          [s * 0.22, 0.81, 0.05],
          [s * 0.51, 0.52, 0.46],
          [s * 0.57, 0.16, 0.67],
          [s * 0.53, -0.22, 0.65],
        ],
        { width: 0.16, depth: 0.068, colorMat: matHair, fullEnd: 0.62 }
      )
    );

    // Inner cheek-hugging lock
    hairFrontGroup.add(
      makeHairLock(
        [
          [s * 0.28, 0.78, 0.03],
          [s * 0.62, 0.44, 0.42],
          [s * 0.66, -0.06, 0.59],
          [s * 0.57, -0.46, 0.52],
          [s * 0.43, -0.7, 0.41],
        ],
        { width: 0.185, depth: 0.082, colorMat: matHair, fullEnd: 0.68 }
      )
    );

    // Main cheek curtain
    hairFrontGroup.add(
      makeHairLock(
        [
          [s * 0.34, 0.76, -0.04],
          [s * 0.74, 0.38, 0.32],
          [s * 0.79, -0.14, 0.42],
          [s * 0.7, -0.6, 0.36],
          [s * 0.56, -0.88, 0.27],
        ],
        { width: 0.22, depth: 0.095, colorMat: matHair, fullEnd: 0.7 }
      )
    );

    // Outer wispy side-flick
    hairFrontGroup.add(
      makeHairLock(
        [
          [s * 0.4, 0.72, -0.12],
          [s * 0.83, 0.28, 0.16],
          [s * 0.87, -0.24, 0.18],
          [s * 0.82, -0.66, 0.14],
          [s * 0.86, -0.88, 0.1],
        ],
        { width: 0.175, depth: 0.08, colorMat: matHairMid, fullEnd: 0.68 }
      )
    );
  }

  // Maid headdress band
  const headdress = new THREE.Group();
  headdress.position.set(0, 0.66, -0.05);
  headdress.rotation.x = -0.2;
  const hdWhite = new THREE.Mesh(
    new THREE.TorusGeometry(0.47, 0.064, 12, 24, Math.PI * 0.68),
    matFluff
  );
  hdWhite.rotation.z = Math.PI * 0.16;
  hdWhite.scale.set(1.0, 0.7, 0.62);
  const hdTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.495, 0.028, 10, 24, Math.PI * 0.64),
    matCloak
  );
  hdTrim.rotation.z = Math.PI * 0.18;
  hdTrim.position.set(0, 0.02, -0.02);
  hdTrim.scale.set(1.0, 0.7, 0.62);
  headdress.add(hdWhite, hdTrim);
  headPivot.add(headdress);

  // Two hairpins (viewer's left)
  const pinGroup = new THREE.Group();
  pinGroup.position.set(-0.59, 0.14, 0.74);
  pinGroup.rotation.set(0.04, -0.64, 0.05);
  const pin1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.15, 6, 10), matPinDark);
  pin1.rotation.z = Math.PI / 2;
  pin1.position.y = 0.035;
  const pin2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.15, 6, 10), matBowPink);
  pin2.rotation.z = Math.PI / 2;
  pin2.position.y = -0.028;
  pinGroup.add(pin1, pin2);
  headPivot.add(pinGroup);

  // Golden wing + magenta gem clip (viewer's right)
  const wingClip = new THREE.Group();
  wingClip.position.set(0.72, 0.12, 0.64);
  wingClip.rotation.set(0.02, 0.76, -0.24);
  const clipFeather = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.3, 10), matFluff);
  clipFeather.scale.set(1, 1, 0.35);
  clipFeather.position.set(0.05, 0.1, 0);
  clipFeather.rotation.z = -0.35;
  const clipGem = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), matGem);
  clipGem.scale.set(0.85, 1.15, 0.55);
  const clipRim = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.016, 8, 18), matGold);
  clipRim.scale.set(0.85, 1.15, 0.6);
  wingClip.add(clipFeather, clipGem, clipRim);
  headPivot.add(wingClip);

  // Ahoge
  const ahogePivot = new THREE.Group();
  ahogePivot.position.set(-0.04, 0.87, 0.06);
  const ahogeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.07, 0.24, 0.04),
    new THREE.Vector3(0.09, 0.35, 0.08),
    new THREE.Vector3(0.2, 0.25, 0.1),
  ]);
  ahogePivot.add(new THREE.Mesh(new THREE.TubeGeometry(ahogeCurve, 20, 0.03, 10, false), matHair));
  headPivot.add(ahogePivot);

  // Kitsune ears
  const earPivots = [];
  for (const side of [-1, 1]) {
    const earPivot = new THREE.Group();
    earPivot.position.set(side * 0.48, 0.65, -0.02);
    earPivot.rotation.set(0.08, side * 0.2, -side * 0.36);

    const outerEar = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.84, 20), matHairDark);
    outerEar.scale.set(1.0, 1.0, 0.56);
    outerEar.position.y = 0.34;

    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.56, 16), matEarPink);
    innerEar.scale.set(1.0, 1.0, 0.3);
    innerEar.position.set(0, 0.3, 0.095);

    const fluff1 = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), matFluff);
    fluff1.scale.set(1.18, 0.88, 0.62);
    fluff1.position.set(side * 0.08, 0.08, 0.12);

    const fluff2 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), matFluff);
    fluff2.scale.set(1.05, 0.82, 0.58);
    fluff2.position.set(-side * 0.05, 0.16, 0.12);

    const fluff3 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), matFluff);
    fluff3.scale.set(1.0, 0.85, 0.55);
    fluff3.position.set(side * 0.16, 0.19, 0.08);

    earPivot.add(outerEar, innerEar, fluff1, fluff2, fluff3);
    headPivot.add(earPivot);
    earPivots.push({ pivot: earPivot, side, baseZ: -side * 0.36 });
  }

  // Long flowing twin-tails + bows with trailing ribbons
  function makeLongTwintail(side, { length = 2.45, radius = 0.23, spread = 0.42, wave = 0.14, colorMat = matHair } = {}) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * (spread * 0.55), -length * 0.28, -0.05),
      new THREE.Vector3(side * (spread * 0.95), -length * 0.62, wave),
      new THREE.Vector3(side * (spread * 1.12), -length, 0.04),
    ]);
    const segs = 28;
    const radSegs = 14;
    const geo = new THREE.TubeGeometry(curve, segs, radius, radSegs, false);
    const pos = geo.attributes.position;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const center = curve.getPointAt(t);
      const scale = Math.sin(Math.min(1, t * 1.35) * Math.PI * 0.42 + 0.32) * (1 - Math.pow(t, 2.2) * 0.78);
      for (let j = 0; j <= radSegs; j++) {
        const idx = i * (radSegs + 1) + j;
        const vx = pos.getX(idx) - center.x;
        const vy = pos.getY(idx) - center.y;
        const vz = pos.getZ(idx) - center.z;
        pos.setXYZ(idx, center.x + vx * scale, center.y + vy * scale, center.z + vz * scale * 0.85);
      }
    }
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, colorMat);
  }

  const tailPivots = [];
  for (const side of [-1, 1]) {
    const tailPivot = new THREE.Group();
    tailPivot.position.set(side * 0.76, 0.36, -0.14);

    const mainTail = makeLongTwintail(side, { length: 2.45, radius: 0.23, spread: 0.46, wave: 0.12, colorMat: matHair });
    const innerTail = makeLongTwintail(side, { length: 2.15, radius: 0.15, spread: 0.24, wave: -0.06, colorMat: matHairDark });
    innerTail.position.set(-side * 0.05, -0.04, -0.08);
    const outerTail = makeLongTwintail(side, { length: 1.95, radius: 0.11, spread: 0.56, wave: 0.16, colorMat: matHair });
    outerTail.position.set(side * 0.04, -0.02, 0.04);
    tailPivot.add(mainTail, innerTail, outerTail);

    const bow = new THREE.Group();
    bow.position.set(side * 0.1, 0.08, 0.24);
    bow.rotation.set(0.08, side * 0.28, -side * 0.22);
    const bL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), matBowLilac);
    bL.scale.set(1.42, 0.84, 0.42);
    bL.position.x = -0.12;
    bL.rotation.z = 0.28;
    const bR = bL.clone();
    bR.position.x = 0.12;
    bR.rotation.z = -0.28;
    const bMid = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), matBowPink);
    const bLace = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), matFluff);
    bLace.scale.set(1.38, 0.94, 0.3);
    bLace.position.set(0, -0.06, -0.03);
    const rib1 = makeStrand({ width: 0.072, length: 0.52, thickness: 0.24, colorMat: matBowLilac, curveIn: -0.04, flare: 0.06 });
    rib1.position.set(-0.04, -0.04, 0.03);
    rib1.rotation.z = -0.22;
    const rib2 = makeStrand({ width: 0.065, length: 0.44, thickness: 0.24, colorMat: matFluff, curveIn: -0.03, flare: 0.05 });
    rib2.position.set(0.05, -0.04, 0.02);
    rib2.rotation.z = 0.24;
    bow.add(bLace, rib1, rib2, bL, bR, bMid);
    tailPivot.add(bow);

    headPivot.add(tailPivot);
    tailPivots.push({ pivot: tailPivot, side });
  }

  // ---------------- Animation & Interaction ----------------
  let targetYaw = 0;
  let targetPitch = 0;
  let curYaw = 0;
  let curPitch = 0;
  let curEyeX = 0;
  let curEyeY = 0;
  let blinkAmount = 0;
  let blinkTimer = 2.6;
  let blinkPhase = -1;
  let happyUntil = 0;
  let patElapsed = -1;
  let patEnd = 0;
  let rafId = 0;
  let disposed = false;

  const PAT_IN = 0.24;
  const PAT_OUT = 0.34;
  const PAT_CYCLE = 0.52;
  const HEART_STARTS = [0.22, 0.72, 1.22];
  const HEART_LIFETIME = 1.05;

  const resetPatVisuals = () => {
    if (patHand) {
      patHand.style.opacity = "0";
      patHand.style.transform = "translate3d(-34px, -22px, 0) rotate(-14deg)";
    }
    for (const h of patHearts) {
      h.style.opacity = "0";
      h.style.transform = "translate3d(0, 0, 0) scale(0.5)";
    }
    headPivot.scale.set(1, 1, 1);
    ahogePivot.scale.set(1, 1, 1);
  };

  const triggerHeadpat = () => {
    const now = performance.now();
    happyUntil = now + 2400;

    if (REDUCE_MOTION_MQ.matches) {
      drawFace({ happy: true });
      renderer.render(scene, camera);
      if (patHand) {
        patHand.style.opacity = "1";
        patHand.style.transform = "translate3d(0px, 2px, 0) rotate(2deg)";
      }
      if (patHearts[0]) {
        patHearts[0].style.opacity = "0.95";
        patHearts[0].style.transform = "translate3d(-4px, -10px, 0) scale(1)";
      }
      window.setTimeout(() => {
        if (!disposed) {
          resetPatVisuals();
          drawFace({ happy: false });
          renderer.render(scene, camera);
        }
      }, 1400);
      return;
    }

    if (patElapsed < 0) {
      patElapsed = 0;
      patEnd = 2.12;
    } else {
      // Seamlessly extend patting if clicked again
      patEnd = Math.max(patEnd, patElapsed + 1.42);
    }
  };

  wrap.addEventListener("click", triggerHeadpat);
  wrap.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      triggerHeadpat();
    }
  });

  let touchRelaxTimer = 0;

  const updateGazeFromPoint = (clientX, clientY, isTouch = false) => {
    if (disposed || minimized || dock.hidden || REDUCE_MOTION_MQ.matches) return;
    const rect = wrap.getBoundingClientRect();
    if (!rect.width) return;
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.46;
    const nx = Math.max(-1, Math.min(1, (clientX - cx) / Math.max(window.innerWidth * 0.52, 220)));
    const ny = Math.max(-1, Math.min(1, (clientY - cy) / Math.max(window.innerHeight * 0.52, 220)));
    targetYaw = nx * 0.56;
    targetPitch = ny * 0.36;
    if (isTouch) {
      window.clearTimeout(touchRelaxTimer);
      touchRelaxTimer = window.setTimeout(() => {
        targetYaw = 0;
        targetPitch = 0;
      }, 2400);
    }
  };

  const onPointerMove = (e) => {
    const isTouch = e.pointerType === "touch";
    updateGazeFromPoint(e.clientX, e.clientY, isTouch);
  };

  const onPointerDown = (e) => {
    if (e.pointerType === "touch") {
      updateGazeFromPoint(e.clientX, e.clientY, true);
    }
  };

  const onPointerLeave = () => {
    targetYaw = 0;
    targetPitch = 0;
  };

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerdown", onPointerDown, { passive: true });
  window.addEventListener("pointerleave", onPointerLeave);

  const clock = new THREE.Clock();
  let lastDrawKey = "";

  const startLoop = () => {
    if (disposed || minimized || document.hidden) return;
    if (REDUCE_MOTION_MQ.matches) {
      renderer.render(scene, camera);
      return;
    }
    if (!rafId) {
      clock.getDelta();
      animate();
    }
  };

  minimizeBtn?.addEventListener("click", (e) => {
    patElapsed = -1;
    resetPatVisuals();
    applyMinimizedUI(true);
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (e.detail === 0) restoreBtn?.focus();
  });

  restoreBtn?.addEventListener("click", (e) => {
    applyMinimizedUI(false);
    startLoop();
    if (e.detail === 0) wrap.focus();
  });

  function animate() {
    if (disposed || minimized || document.hidden) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const now = performance.now();

    // Headpat animation state
    let handPresence = 0;
    let press = 0;
    if (patElapsed >= 0) {
      patElapsed += dt;
      if (patElapsed >= patEnd) {
        patElapsed = -1;
        resetPatVisuals();
      } else {
        const inRaw = Math.min(1, patElapsed / PAT_IN);
        const inEase = 1 - Math.pow(1 - inRaw, 3);
        const outStart = patEnd - PAT_OUT;
        const outRaw = patElapsed > outStart ? Math.min(1, (patElapsed - outStart) / PAT_OUT) : 0;
        const outEase = Math.pow(outRaw, 2.2);
        handPresence = inEase * (1 - outEase);

        if (patElapsed > PAT_IN * 0.65) {
          const cyclePos = ((patElapsed - PAT_IN * 0.65) / PAT_CYCLE) % 1;
          press = Math.pow(Math.sin(cyclePos * Math.PI), 1.5) * handPresence;
        }

        if (patHand) {
          const sx = (1 - handPresence) * -34;
          const sy = (1 - handPresence) * -22;
          const px = press * 4.0;
          const py = press * 9.5;
          const rot = (1 - handPresence) * -14 + press * 5.2;
          patHand.style.opacity = handPresence.toFixed(3);
          patHand.style.transform = `translate3d(${(sx + px).toFixed(1)}px, ${(sy + py).toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg)`;
        }

        patHearts.forEach((heart, idx) => {
          const localT = (patElapsed - HEART_STARTS[idx]) % 1.56;
          if (patElapsed < HEART_STARTS[idx] || localT > HEART_LIFETIME || outRaw > 0.6) {
            heart.style.opacity = "0";
            return;
          }
          const u = localT / HEART_LIFETIME;
          const alpha = Math.sin(u * Math.PI) * (1 - outRaw);
          const sway = Math.sin(u * Math.PI * 2 + idx) * 6;
          const rise = -u * 30;
          const sc = 0.65 + Math.sin(u * Math.PI) * 0.42;
          heart.style.opacity = Math.max(0, alpha * 0.92).toFixed(3);
          heart.style.transform = `translate3d(${sway.toFixed(1)}px, ${rise.toFixed(1)}px, 0) scale(${sc.toFixed(2)})`;
        });
      }
    }

    const goalYaw = handPresence > 0.01 ? targetYaw * (1 - handPresence) + -0.10 * handPresence : targetYaw;
    const goalPitch = handPresence > 0.01 ? targetPitch * (1 - handPresence) + (0.06 + press * 0.09) * handPresence : targetPitch;

    const damp = 1 - Math.exp(-8.5 * dt);
    curYaw += (goalYaw - curYaw) * damp;
    curPitch += (goalPitch - curPitch) * damp;
    curEyeX += (goalYaw / 0.56 - curEyeX) * (1 - Math.exp(-12 * dt));
    curEyeY += (goalPitch / 0.36 - curEyeY) * (1 - Math.exp(-12 * dt));

    const breath = Math.sin(t * 2.1) * 0.028;
    root.position.y = -0.62 + breath - press * 0.09;
    headPivot.rotation.y = curYaw;
    headPivot.rotation.x = curPitch;
    headPivot.rotation.z = -curYaw * 0.16 + handPresence * (0.06 + press * 0.04);

    // Adorable anime head squish on each pat
    headPivot.scale.set(1 + press * 0.06, 1 - press * 0.10, 1 + press * 0.045);

    ahogePivot.rotation.z = Math.sin(t * 2.6) * 0.07 - curYaw * 0.25 + press * 0.28;
    ahogePivot.rotation.x = -curPitch * 0.2;
    ahogePivot.scale.set(1, 1 - press * 0.48, 1);

    for (const e of earPivots) {
      const twitch = handPresence < 0.1 && Math.sin(t * 1.4 + e.side) > 0.97 ? Math.sin(t * 22) * 0.08 : 0;
      const earSquish = -e.side * press * 0.26;
      e.pivot.rotation.z = e.baseZ + twitch + earSquish - curYaw * 0.08 * e.side;
    }
    for (const tail of tailPivots) {
      tail.pivot.rotation.z = Math.sin(t * 2.0 + tail.side) * 0.05 - curYaw * 0.22 - tail.side * press * 0.10;
      tail.pivot.rotation.x = curPitch * 0.25;
    }

    const isHappy = patElapsed >= 0 || now < happyUntil;
    if (!isHappy) {
      if (blinkPhase < 0) {
        blinkTimer -= dt;
        if (blinkTimer <= 0) {
          blinkPhase = 0;
          blinkTimer = 2.4 + Math.random() * 3.0;
        }
      } else {
        blinkPhase += dt * 7.5;
        if (blinkPhase >= 1) {
          blinkPhase = -1;
          blinkAmount = 0;
        } else {
          blinkAmount = Math.sin(blinkPhase * Math.PI);
        }
      }
    } else {
      blinkAmount = 0;
    }

    const key = `${Math.round(curEyeX * 20)}:${Math.round(curEyeY * 20)}:${Math.round(blinkAmount * 14)}:${isHappy ? 1 : 0}`;
    if (key !== lastDrawKey) {
      lastDrawKey = key;
      drawFace({ eyeX: curEyeX, eyeY: curEyeY, blink: blinkAmount, happy: isHappy });
    }

    renderer.render(scene, camera);
  }

  function onVisibility() {
    if (!document.hidden) startLoop();
  }

  document.addEventListener("visibilitychange", onVisibility);
  MOBILE_MQ.addEventListener("change", () => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MOBILE_MQ.matches ? 1.75 : 2));
    renderer.setSize(W, H, false);
  });

  renderer.render(scene, camera);
  notifyChibiReady();
  startLoop();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initChibiMascot, { once: true });
} else {
  initChibiMascot();
}
