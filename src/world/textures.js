/**
 * ============================================================================
 * Procedural CanvasTextures for Roads, Architecture, Billboards & Signage
 * ============================================================================
 */

import * as THREE from "three";

export function createAsphaltTexture() {
  const cvs = document.createElement("canvas");
  cvs.width = 256;
  cvs.height = 256;
  const ctx = cvs.getContext("2d");

  ctx.fillStyle = "#34383e";
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2400; i++) {
    const v = 42 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  ctx.fillStyle = "rgba(20, 22, 26, 0.28)";
  ctx.fillRect(46, 0, 44, 256);
  ctx.fillRect(166, 0, 44, 256);

  const tex = new THREE.CanvasTexture(cvs);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCobblestoneTexture(tint = "#9c9181") {
  const cvs = document.createElement("canvas");
  cvs.width = 256;
  cvs.height = 256;
  const ctx = cvs.getContext("2d");

  ctx.fillStyle = "#7e7467";
  ctx.fillRect(0, 0, 256, 256);

  const tones = ["#aba08f", tint, "#b8ad9b", "#8f8576"];
  const rows = 8;
  const cols = 6;
  const rw = 256 / cols;
  const rh = 256 / rows;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (rw * 0.5);
    for (let c = -1; c <= cols; c++) {
      ctx.fillStyle = tones[(r * 3 + c + 10) % tones.length];
      ctx.fillRect(c * rw + offset + 2, r * rh + 2, rw - 4, rh - 4);
    }
  }

  const tex = new THREE.CanvasTexture(cvs);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBrickPatternTexture(colorA = "#b65a3c", colorB = "#e2d4bc") {
  const cvs = document.createElement("canvas");
  cvs.width = 256;
  cvs.height = 256;
  const ctx = cvs.getContext("2d");
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = (y / 32) % 2 === 0 ? colorA : colorB;
    ctx.fillRect(0, y, 256, 32);
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTimberTexture(baseHex = "#8b5a34", trimHex = "#5e3b20") {
  const cvs = document.createElement("canvas");
  cvs.width = 256;
  cvs.height = 256;
  const ctx = cvs.getContext("2d");

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = trimHex;
  for (let y = 0; y < 256; y += 18) {
    ctx.fillRect(0, y, 256, 2.5);
  }
  ctx.fillRect(0, 0, 10, 256);
  ctx.fillRect(246, 0, 10, 256);

  const tex = new THREE.CanvasTexture(cvs);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStripedAwningTexture(colorA = "#e83482", colorB = "#ffffff") {
  const cvs = document.createElement("canvas");
  cvs.width = 256;
  cvs.height = 128;
  const ctx = cvs.getContext("2d");
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(i * 32, 0, 32, 128);
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crisp sign texture. The canvas aspect ratio follows the physical sign (`aspect` = width / height)
 * so lettering is never stretched, and the font is shrunk until the text fits the panel.
 */
export function createSignTexture(text, bgColor, textColor, borderColor = "rgba(255,255,255,0.55)", aspect = 4) {
  const cvs = document.createElement("canvas");
  const W = 1024;
  const H = Math.max(96, Math.min(512, Math.round(W / Math.max(1.2, aspect))));
  cvs.width = W;
  cvs.height = H;
  const ctx = cvs.getContext("2d");

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = Math.max(6, H * 0.05);
  ctx.strokeRect(ctx.lineWidth * 0.6, ctx.lineWidth * 0.6, W - ctx.lineWidth * 1.2, H - ctx.lineWidth * 1.2);

  // fit text: start from panel height, shrink until it fits within ~90% of the width
  const family = "Segoe UI, Arial, Helvetica, sans-serif";
  let size = Math.floor(H * 0.52);
  ctx.font = `bold ${size}px ${family}`;
  const maxW = W * 0.9;
  let guard = 0;
  while (ctx.measureText(text).width > maxW && size > 14 && guard++ < 80) {
    size -= 2;
    ctx.font = `bold ${size}px ${family}`;
  }
  ctx.fillStyle = textColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, W / 2, H / 2 + size * 0.04);

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

/**
 * A shop sign: lettering on the +Z face (and a mirrored-safe copy on the back), plain edges.
 * The canvas texture is available as `mesh.userData.texture`.
 */
export function createShopSignMesh(text, bgColor, textColor, width = 7, height = 1.5, borderColor = "rgba(255,255,255,0.55)") {
  const tex = createSignTexture(text, bgColor, textColor, borderColor, width / height);
  const face = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.45,
    emissive: new THREE.Color(bgColor),
    emissiveMap: tex,
    emissiveIntensity: 0.22
  });
  const edge = new THREE.MeshStandardMaterial({ color: new THREE.Color(bgColor).multiplyScalar(0.55), roughness: 0.6 });
  // BoxGeometry face order: +x, -x, +y, -y, +z (front), -z (back)
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.24), [edge, edge, edge, edge, face, edge]);
  mesh.userData.texture = tex;
  return mesh;
}

export function createCircularWoodSign(text, width = 3.2) {
  const cvs = document.createElement("canvas");
  cvs.width = 256;
  cvs.height = 256;
  const ctx = cvs.getContext("2d");

  ctx.fillStyle = "#7a4c28";
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#f2d68a";
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = "#fff5d6";
  ctx.font = "bold 26px Segoe UI, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("TARİHİ", 128, 112);
  ctx.font = "bold 30px Segoe UI, Arial, sans-serif";
  ctx.fillText(text, 128, 152);

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(width * 0.5, width * 0.5, 0.22, 24),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 })
  );
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

export function createTekYonSign() {
  const cvs = document.createElement("canvas");
  cvs.width = 256;
  cvs.height = 128;
  const ctx = cvs.getContext("2d");
  ctx.fillStyle = "#1258b8";
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(45, 58);
  ctx.lineTo(175, 58);
  ctx.lineTo(175, 36);
  ctx.lineTo(222, 68);
  ctx.lineTo(175, 100);
  ctx.lineTo(175, 78);
  ctx.lineTo(45, 78);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#1258b8";
  ctx.font = "bold 20px Segoe UI, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("TEK YÖN", 125, 74);

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createShellPriceTotemTexture() {
  const cvs = document.createElement("canvas");
  cvs.width = 160;
  cvs.height = 340;
  const ctx = cvs.getContext("2d");

  ctx.fillStyle = "#dd1d21";
  ctx.fillRect(0, 0, 160, 340);
  ctx.fillStyle = "#fbce07";
  ctx.fillRect(10, 12, 140, 80);

  ctx.fillStyle = "#dd1d21";
  ctx.font = "bold 36px Segoe UI, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SHELL", 80, 65);

  ctx.fillStyle = "#16181a";
  ctx.fillRect(12, 106, 136, 214);
  ctx.font = "bold 24px monospace";
  ctx.fillStyle = "#8aff8a";
  ctx.fillText("20.39", 80, 152);
  ctx.fillStyle = "#ffe675";
  ctx.fillText("20.44", 80, 214);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("20.51", 80, 276);

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBillboardMesh(title, subtitle, bgHex, fgHex, w = 5.4, h = 2.8) {
  const cvs = document.createElement("canvas");
  cvs.width = 512;
  cvs.height = 256;
  const ctx = cvs.getContext("2d");

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 244);

  ctx.fillStyle = fgHex;
  ctx.font = "bold 44px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(title, 256, 112);
  ctx.font = "bold 28px Segoe UI, sans-serif";
  ctx.fillText(subtitle, 256, 168);

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 0.25),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })
  );
}
