// v6.1 — L'ÉDITION DÉFINITIVE : générateur d'illustrations vectorielles.
// Produit une scène SVG originale par cinématique (43) + le visuel du titre
// et celui de l'écran de fin. Aucun raster, aucun texte : uniquement des formes,
// des dégradés, de la lumière et des particules, adaptés à la nuit.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'public/art/scenes';
mkdirSync(OUT, { recursive: true });

const CINES = [
  ['prologue_2011', 0], ['n1_intro', 1], ['n1_outro', 1], ['n2_intro', 2], ['n2_outro', 2],
  ['n3_intro', 3], ['n3_outro', 3], ['n4_intro', 4], ['n4_rings', 4], ['n4_blood', 4], ['n4_outro', 4],
  ['n5_intro', 5], ['n5_mirror', 5], ['n5_outro', 5], ['n6_intro', 6], ['n6_corpse', 6], ['n6_final', 6],
  ['n1_badge', 1], ['n2_loop', 2], ['n3_tape', 3], ['n5_corridor', 5], ['n6_batie', 6], ['n3_suture', 3], ['n5_leo', 5],
  ['n7_scene_reveil', 7], ['n7_scene_couloir', 7], ['n7_scene_bureau', 7], ['n7_scene_surveillance', 7],
  ['n7_scene_archives', 7], ['n7_scene_sanitaires', 7], ['n7_scene_repos', 7], ['n7_scene_technique', 7],
  ['n0_intro', 0], ['n0_outro', 0], ['n8_intro', 8], ['n8_outro', 8], ['n9_intro', 9], ['n9_outro', 9],
  ['n10_intro', 10], ['n10_outro', 10], ['n11_intro', 11], ['n11_mid', 11], ['n11_outro', 11],
];

// Palettes par nuit : ciel haut, ciel bas, horizon, accent, brume, sol.
const PAL = {
  0: ['#120807', '#3b120a', '#d2541f', '#ffb15c', '#ff7a2f', '#0a0606'],
  1: ['#06101c', '#12283f', '#2f5f7c', '#7fd4e8', '#3c7c96', '#050b12'],
  2: ['#071516', '#123038', '#2e6a6a', '#e2b56a', '#2f6f70', '#050d0e'],
  3: ['#18130a', '#3a2c15', '#7a5c2c', '#e8c47a', '#6b5327', '#0d0a06'],
  4: ['#110607', '#2d0c0f', '#6e1d20', '#ff6a5a', '#7c2a26', '#080405'],
  5: ['#0b0d1a', '#1c2440', '#4a5680', '#c9d6ff', '#55648f', '#07080f'],
  6: ['#07070a', '#18121a', '#3a2430', '#d8a05a', '#402832', '#040406'],
  7: ['#0d1620', '#2b4254', '#9fc4d8', '#f4fbff', '#b9d6e3', '#101b25'],
  8: ['#06131a', '#10323c', '#2c6a70', '#f0c987', '#33737a', '#050d11'],
  9: ['#100a1c', '#261936', '#5a2c4e', '#ff7b6b', '#6b3355', '#090611'],
  10: ['#140a1e', '#2b1740', '#6f2a6e', '#ffb56b', '#7a326f', '#0a0610'],
  11: ['#081020', '#1c2848', '#6d5a7a', '#ffd69a', '#8a6f86', '#060913'],
};

function rng(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (n) => Math.round(n * 10) / 10;

function motifFor(id) {
  const s = id.toLowerCase();
  if (s.includes('prologue')) return 'fire';
  if (s.includes('blood') || s.includes('corpse')) return 'hand';
  if (s.includes('suture')) return 'archive';
  if (s.includes('tape') || s.includes('archives')) return 'tape';
  if (s.includes('mirror') || s.includes('sanitaires')) return 'mirror';
  if (s.includes('camera') || s.includes('surveillance')) return 'camera';
  if (s.includes('corridor') || s.includes('couloir') || s.includes('leo') || s.includes('repos') || s.includes('reveil') || s.includes('bureau') || s.includes('combine')) return 'corridor';
  if (s.includes('batie') || s.includes('badge') || s.includes('rings')) return 'switchboard';
  if (s.includes('mirror') || s.includes('loop')) return 'waveform';
  if (s.includes('technique')) return 'cable';
  if (s.includes('n9') || s.includes('n11_mid')) return 'thread';
  if (s.includes('n10') || s.includes('emetteur')) return 'radio';
  if (s.includes('n11_intro')) return 'switchboard';
  if (s.includes('n11_outro') || s.includes('n0_outro') || s.includes('n8_outro') || s.includes('outro')) return 'dawn';
  if (s.includes('n8')) return 'parking';
  if (s.includes('n11')) return 'register';
  if (s.includes('n0_intro')) return 'hall';
  return 'phone';
}

function particles(r, night, palette) {
  const [, , , accent, mist] = palette;
  let out = '';
  if (night === 7) {
    for (let i = 0; i < 46; i++) out += `<circle cx="${f(r() * 1280)}" cy="${f(r() * 720)}" r="${f(1 + r() * 2.6)}" fill="#fff" opacity="${f(0.25 + r() * 0.5)}"/>`;
    return out;
  }
  if (night === 0) {
    for (let i = 0; i < 34; i++) {
      const x = f(r() * 1280), y = f(300 + r() * 380);
      out += `<circle cx="${x}" cy="${y}" r="${f(1 + r() * 2.4)}" fill="${accent}" opacity="${f(0.25 + r() * 0.55)}"/>`;
    }
    return out;
  }
  if (night === 4 || night === 6 || night === 10 || night === 11) {
    for (let i = 0; i < 30; i++) out += `<circle cx="${f(r() * 1280)}" cy="${f(r() * 620)}" r="${f(0.8 + r() * 1.8)}" fill="${accent}" opacity="${f(0.12 + r() * 0.32)}"/>`;
  } else if (night !== 6) {
    for (let i = 0; i < 34; i++) {
      const x = f(r() * 1320), y = f(r() * 640), len = f(18 + r() * 42);
      out += `<path d="M${x} ${y}l-${f(len * 0.22)} ${len}" stroke="${accent}" stroke-width="1" opacity="${f(0.1 + r() * 0.22)}"/>`;
    }
  }
  return out;
}

function skyline(r, night, p, opts = {}) {
  const [top, bottom, horizon, , , ground] = p;
  const baseY = opts.baseY ?? 470;
  let out = '';
  let x = -40;
  let i = 0;
  while (x < 1320) {
    const w = 70 + r() * 120;
    const h = (opts.maxH ?? 190) * (0.35 + r() * 0.65);
    const y = baseY - h;
    out += `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h + 240)}" fill="${i % 2 ? ground : '#0a1018'}" opacity="${f(0.72 + r() * 0.2)}"/>`;
    if (night >= 1 && night <= 5 && r() > 0.35) {
      out += `<rect x="${f(x + 8)}" y="${f(y - 14)}" width="${f(w * 0.35)}" height="10" fill="${horizon}" opacity=".7"/>`;
    }
    for (let j = 0; j < 5; j++) {
      if (r() > 0.58) {
        const wx = x + 12 + r() * (w - 26);
        const wy = y + 18 + r() * Math.max(10, h - 36);
        out += `<rect x="${f(wx)}" y="${f(wy)}" width="${f(7 + r() * 7)}" height="${f(10 + r() * 12)}" fill="${r() > 0.82 ? '#ffcf8a' : horizon}" opacity="${f(0.22 + r() * 0.5)}"/>`;
      }
    }
    x += w + 6 + r() * 20;
    i++;
  }
  return out;
}

function farHills(p, y, color) {
  return `<path d="M0 ${y} C220 ${y - 58} 400 ${y - 10} 640 ${y - 44} C880 ${y - 76} 1060 ${y - 18} 1280 ${y - 52} L1280 720 L0 720Z" fill="${color}"/>`;
}

function fog(p, y, opacity = 0.22) {
  return `<ellipse cx="640" cy="${y}" rx="760" ry="46" fill="${p[4]}" opacity="${opacity}"/><ellipse cx="360" cy="${y + 34}" rx="520" ry="30" fill="${p[4]}" opacity="${opacity * 0.7}"/>`;
}

function figure(x, y, scale, color, opacity = 0.92) {
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(scale)})" fill="${color}" opacity="${opacity}">` +
    `<ellipse cx="0" cy="-92" rx="15" ry="18"/><path d="M-20 -74 C-30 -48 -24 -18 -16 -2 L16 -2 C24 -18 30 -48 20 -74 C10 -80 -10 -80 -20 -74Z"/>` +
    `<path d="M-16 -2 L-19 58 L-7 58 L-2 12 L3 58 L16 58 L14 -2Z"/></g>`;
}

function phone(x, y, s, accent, color = '#0b1117') {
  return `<g transform="translate(${x} ${y}) scale(${s})">` +
    `<path d="M-120 60 C-60 30 60 30 120 60 L132 86 C70 58 -70 58 -132 86Z" fill="${color}" stroke="${accent}" stroke-opacity=".5" stroke-width="3"/>` +
    `<path d="M-112 20 C-60 0 60 0 112 20 L104 44 C56 26 -56 26 -104 44Z" fill="${color}" stroke="${accent}" stroke-opacity=".38" stroke-width="3"/>` +
    `<rect x="-26" y="34" width="52" height="44" rx="8" fill="${color}" stroke="${accent}" stroke-opacity=".45" stroke-width="3"/>` +
    `<circle cx="-36" cy="60" r="4" fill="${accent}" opacity=".8"/><circle cx="-18" cy="60" r="4" fill="${accent}" opacity=".5"/><circle cx="0" cy="60" r="4" fill="${accent}" opacity=".65"/>` +
    `<path d="M-132 86 C-160 130 -110 160 -150 210 S-120 280 -160 330" fill="none" stroke="${accent}" stroke-width="4" stroke-opacity=".35"/>` +
    `</g>`;
}

function radioTower(x, y, h, accent, color = '#070b10') {
  let out = `<g stroke="${color}" stroke-linecap="round" fill="none">` +
    `<path d="M${x} ${y} L${x - 18} ${y - h} L${x + 18} ${y - h} L${x} ${y}Z" stroke-width="5"/>`;
  for (let k = 1; k <= 5; k++) {
    const yy = y - (h * k) / 6;
    const half = 18 * (k / 6) + 5;
    out += `<path d="M${x - half} ${yy} L${x + half} ${yy} M${x - half} ${yy} L${x + half * 0.4} ${yy - h / 6} M${x + half} ${yy} L${x - half * 0.4} ${yy - h / 6}" stroke-width="2.5"/>`;
  }
  out += `<path d="M${x} ${y - h} L${x} ${y - h - 42}" stroke-width="4"/></g>`;
  for (let k = 1; k <= 3; k++) {
    out += `<circle cx="${x}" cy="${y - h - 26}" r="${34 + k * 30}" fill="none" stroke="${accent}" stroke-width="2" opacity="${0.3 - k * 0.07}" stroke-dasharray="${10 + k * 6} ${14 + k * 5}"/>`;
  }
  return out;
}

function switchboard(r, p, opts = {}) {
  const accent = p[3], horizon = p[2];
  let out = `<rect x="0" y="0" width="1280" height="720" fill="url(#sky)"/>`;
  out += `<ellipse cx="${opts.glowX ?? 860}" cy="270" rx="420" ry="260" fill="${accent}" opacity=".08"/>`;
  // Panneau de brassage
  const px = opts.px ?? 120, py = opts.py ?? 150, pw = opts.pw ?? 700, ph = opts.ph ?? 360;
  out += `<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="10" fill="#080d12" stroke="${horizon}" stroke-width="5"/>`;
  out += `<rect x="${px + 14}" y="${py + 14}" width="${pw - 28}" height="${ph * 0.14}" rx="4" fill="${accent}" opacity=".14"/>`;
  const cols = 9, rows = 4;
  const jacks = [];
  for (let c = 0; c < cols; c++) {
    for (let row = 0; row < rows; row++) {
      const jx = px + 48 + (c * (pw - 96)) / (cols - 1);
      const jy = py + ph * 0.26 + row * ((ph * 0.62) / (rows - 1));
      jacks.push([jx, jy]);
      const lit = r() > 0.55;
      out += `<circle cx="${f(jx)}" cy="${f(jy)}" r="10" fill="#0b141b" stroke="${lit ? accent : horizon}" stroke-width="3" opacity="${lit ? 0.95 : 0.55}"/>`;
      if (lit) out += `<circle cx="${f(jx)}" cy="${f(jy)}" r="4" fill="${accent}" opacity=".9"/>`;
      out += `<rect x="${f(jx - 22)}" y="${f(jy + 18)}" width="44" height="5" rx="2" fill="${horizon}" opacity=".35"/>`;
    }
  }
  // Câbles suspendus
  for (let k = 0; k < 14; k++) {
    const a = jacks[Math.floor(r() * jacks.length)];
    const b = jacks[Math.floor(r() * jacks.length)];
    if (!a || !b || a === b) continue;
    const sag = 60 + r() * 150;
    out += `<path d="M${f(a[0])} ${f(a[1])} C${f(a[0] + (r() - 0.5) * 120)} ${f(a[1] + sag)} ${f(b[0] + (r() - 0.5) * 120)} ${f(b[1] + sag)} ${f(b[0])} ${f(b[1])}" fill="none" stroke="${r() > 0.72 ? accent : '#05080b'}" stroke-width="${f(3 + r() * 3)}" opacity="${f(0.5 + r() * 0.4)}"/>`;
  }
  out += `<path d="M0 560 L1280 540 L1280 720 L0 720Z" fill="#05080c"/>`;
  out += `<rect x="${px + 40}" y="560" width="${pw - 80}" height="22" rx="6" fill="#101a22" stroke="${horizon}" stroke-opacity=".4"/>`;
  // opérateur et chaise
  out += figure(px + pw * 0.34, 650, 1.45, '#030507', 0.95);
  out += `<path d="M${px + pw * 0.34 - 62} 690 L${px + pw * 0.34 + 62} 690 L${px + pw * 0.34 + 46} 640 L${px + pw * 0.34 - 46} 640Z" fill="#0c141b" stroke="${horizon}" stroke-opacity=".4" stroke-width="2"/>`;
  return out;
}

function corridor(r, p, opts = {}) {
  const accent = p[3], horizon = p[2];
  const vx = opts.vx ?? 640, vy = opts.vy ?? 330;
  let out = `<rect width="1280" height="720" fill="url(#sky)"/>`;
  out += `<ellipse cx="${vx}" cy="${vy}" rx="${opts.glow ?? 150}" ry="${(opts.glow ?? 150) * 0.72}" fill="${accent}" opacity=".2"/>`;
  out += `<path d="M0 0 L${vx - 130} ${vy - 80} L${vx - 130} ${vy + 86} L0 720Z" fill="#070b10" opacity=".86"/>`;
  out += `<path d="M1280 0 L${vx + 130} ${vy - 80} L${vx + 130} ${vy + 86} L1280 720Z" fill="#090e14" opacity=".9"/>`;
  out += `<path d="M0 0 L1280 0 L${vx + 130} ${vy - 80} L${vx - 130} ${vy - 80}Z" fill="#0a1016" opacity=".85"/>`;
  out += `<path d="M0 720 L${vx - 130} ${vy + 86} L${vx + 130} ${vy + 86} L1280 720Z" fill="#0b1218"/>`;
  // Portes en perspective
  for (let side = -1; side <= 1; side += 2) {
    for (let k = 0; k < 4; k++) {
      const t0 = 0.1 + k * 0.2, t1 = t0 + 0.12;
      const xNear = side < 0 ? 0 : 1280;
      const xFar = vx + side * 130;
      const xa = xNear + (xFar - xNear) * t0, xb = xNear + (xFar - xNear) * t1;
      const yTopA = 0 + ((vy - 80) - 0) * t0, yTopB = 0 + ((vy - 80) - 0) * t1;
      const yBotA = 720 + ((vy + 86) - 720) * t0, yBotB = 720 + ((vy + 86) - 720) * t1;
      const door = r() > 0.45;
      out += `<path d="M${f(xa)} ${f(yTopA + (yBotA - yTopA) * 0.18)} L${f(xb)} ${f(yTopB + (yBotB - yTopB) * 0.18)} L${f(xb)} ${f(yBotB - (yBotB - yTopB) * 0.04)} L${f(xa)} ${f(yBotA - (yBotA - yTopA) * 0.04)}Z" fill="${door ? '#0e1820' : '#060a0e'}" stroke="${horizon}" stroke-opacity=".35" stroke-width="2"/>`;
      if (door && r() > 0.55) out += `<rect x="${f((xa + xb) / 2 - 3)}" y="${f((yTopA + yBotA + yTopB + yBotB) / 4 - 8)}" width="6" height="16" fill="${accent}" opacity=".65"/>`;
    }
  }
  // Plafonniers
  for (let k = 0; k < 3; k++) {
    const t = 0.18 + k * 0.2;
    const y = 40 + ((vy - 80) - 40) * t;
    out += `<rect x="${f(vx - 70 * (1 - t))}" y="${f(y)}" width="${f(140 * (1 - t))}" height="6" rx="3" fill="${accent}" opacity="${f(0.85 - t * 0.5)}"/>`;
  }
  // Reflet au sol
  out += `<ellipse cx="${vx}" cy="${vy + 220}" rx="90" ry="180" fill="${accent}" opacity=".08"/>`;
  if (opts.figure) out += figure(vx + 6, vy + 200, opts.figure, '#020405', 0.94);
  return out;
}

function hall(r, p) {
  const accent = p[3], horizon = p[2];
  let out = `<rect width="1280" height="720" fill="url(#sky)"/>`;
  out += `<rect x="0" y="430" width="1280" height="290" fill="#060b10"/>`;
  out += `<rect x="140" y="120" width="1000" height="330" rx="8" fill="#081018" stroke="${horizon}" stroke-width="5"/>`;
  out += `<rect x="180" y="160" width="920" height="250" fill="#0c1c28" opacity=".85"/>`;
  // Baies vitrées pluie
  for (let k = 1; k < 4; k++) out += `<path d="M${180 + k * 230} 160 L${180 + k * 230} 410" stroke="${horizon}" stroke-width="5" opacity=".5"/>`;
  for (let k = 0; k < 22; k++) {
    const x = 190 + r() * 900, y = 165 + r() * 235;
    out += `<path d="M${f(x)} ${f(y)}l-8 42" stroke="${accent}" stroke-width="2" opacity="${f(0.18 + r() * 0.3)}"/>`;
  }
  // Enseigne SUTURE stylisée (barres lumineuses, sans texte)
  out += `<rect x="500" y="64" width="280" height="34" rx="6" fill="#0a1218" stroke="${accent}" stroke-opacity=".5"/>`;
  for (let k = 0; k < 6; k++) out += `<rect x="${522 + k * 40}" y="74" width="24" height="14" rx="2" fill="${k % 2 ? accent : horizon}" opacity="${k % 2 ? 0.9 : 0.55}"/>`;
  out += `<rect x="440" y="452" width="400" height="30" rx="6" fill="#0e1a22" stroke="${horizon}" stroke-opacity=".5"/>`;
  out += figure(620, 610, 1.5, '#03060a', 0.95);
  out += `<rect x="1060" y="360" width="120" height="200" rx="6" fill="#0d1a22" stroke="${horizon}" stroke-opacity=".4"/>`;
  out += `<rect x="1080" y="384" width="80" height="60" rx="4" fill="${accent}" opacity=".25"/>`;
  return out;
}

function phoneMotif(r, p) {
  let out = `<rect width="1280" height="720" fill="url(#sky)"/>`;
  out += skyline(r, 2, p, { baseY: 430, maxH: 150 });
  out += `<rect x="0" y="470" width="1280" height="250" fill="#050a0d" opacity=".95"/>`;
  out += `<rect x="380" y="420" width="520" height="180" rx="10" fill="#0a1117" stroke="${p[2]}" stroke-opacity=".55" stroke-width="4"/>`;
  out += `<ellipse cx="640" cy="470" rx="300" ry="60" fill="${p[3]}" opacity=".08"/>`;
  out += phone(640, 430, 1.15, p[3]);
  out += `<circle cx="860" cy="170" r="54" fill="${p[3]}" opacity=".85"/><circle cx="842" cy="160" r="54" fill="${p[0]}" opacity=".75"/>`;
  return out;
}

function tapeMotif(r, p) {
  const accent = p[3], horizon = p[2];
  let out = `<rect width="1280" height="720" fill="url(#sky)"/>`;
  for (let col = 0; col < 5; col++) {
    const x = 90 + col * 235;
    out += `<rect x="${x}" y="120" width="190" height="420" fill="#0a0906" stroke="${horizon}" stroke-width="4" opacity=".95"/>`;
    for (let row = 0; row < 6; row++) {
      const y = 136 + row * 66;
      out += `<rect x="${x + 10}" y="${y}" width="170" height="54" fill="#15110a" stroke="${horizon}" stroke-opacity=".35"/>`;
      for (let b = 0; b < 4; b++) {
        if (r() > 0.22) out += `<rect x="${x + 20 + b * 38}" y="${y + 10}" width="14" height="34" rx="2" fill="${r() > 0.82 ? accent : '#3a2c17'}" opacity="${f(0.45 + r() * 0.5)}"/>`;
      }
    }
  }
  // Magnétophone premier plan
  out += `<rect x="250" y="470" width="780" height="190" rx="14" fill="#080706" stroke="${accent}" stroke-opacity=".5" stroke-width="5"/>`;
  for (let k = 0; k < 2; k++) {
    const cx = 470 + k * 340, cy = 565;
    out += `<circle cx="${cx}" cy="${cy}" r="74" fill="#0d0c0a" stroke="${accent}" stroke-width="5" opacity=".9"/>`;
    out += `<circle cx="${cx}" cy="${cy}" r="22" fill="${accent}" opacity=".75"/>`;
    for (let a = 0; a < 6; a++) out += `<path d="M${cx + Math.cos((a * Math.PI) / 3) * 28} ${cy + Math.sin((a * Math.PI) / 3) * 28} L${cx + Math.cos((a * Math.PI) / 3) * 68} ${cy + Math.sin((a * Math.PI) / 3) * 68}" stroke="${accent}" stroke-width="3" opacity=".45"/>`;
  }
  out += `<path d="M544 565 L606 565" stroke="${accent}" stroke-width="4" opacity=".6"/>`;
  return out;
}

function mirrorMotif(r, p) {
  const accent = p[3], horizon = p[2];
  let out = `<rect width="1280" height="720" fill="url(#sky)"/>`;
  out += `<rect x="0" y="440" width="1280" height="280" fill="#070910"/>`;
  for (let k = 0; k < 3; k++) {
    const x = 170 + k * 330;
    out += `<rect x="${x}" y="120" width="270" height="330" rx="10" fill="#0b1220" stroke="${horizon}" stroke-width="5"/>`;
    out += `<rect x="${x + 18}" y="138" width="234" height="294" rx="5" fill="#17243a" opacity=".7"/>`;
    out += `<path d="M${x + 40} 150 L${x + 100} 150 L${x + 50} 420 L${x + 18} 420Z" fill="${accent}" opacity=".07"/>`;
    if (k === 1) out += figure(x + 136, 400, 1.1, '#c9d6ff', 0.22);
  }
  out += `<rect x="0" y="500" width="1280" height="40" fill="#0d1420" stroke="${horizon}" stroke-opacity=".4"/>`;
  for (let k = 0; k < 2; k++) {
    const x = 360 + k * 520;
    out += `<ellipse cx="${x + 40}" cy="548" rx="86" ry="24" fill="#0a1018" stroke="${accent}" stroke-opacity=".4" stroke-width="3"/>`;
    out += `<path d="M${x + 40} 528 L${x + 40} 512 L${x + 62} 512" fill="none" stroke="${accent}" stroke-width="5" opacity=".55"/>`;
  }
  return out;
}

function cameraMotif(r, p) {
  const accent = p[3], horizon = p[2];
  let out = `<rect width="1280" height="720" fill="url(#sky)"/>`;
  out += `<rect x="90" y="70" width="1100" height="580" rx="14" fill="#070d12" stroke="${horizon}" stroke-width="6"/>`;
  for (let gy = 0; gy < 2; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      const x = 124 + gx * 350, y = 104 + gy * 264, w = 326, h = 236;
      out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#0b1620" stroke="${horizon}" stroke-opacity=".5" stroke-width="2"/>`;
      out += `<path d="M${x} ${y + h * 0.62} L${x + w} ${y + h * 0.58} L${x + w} ${y + h} L${x} ${y + h}Z" fill="#060b0f"/>`;
      out += `<path d="M${x + w * 0.2} ${y} L${x + w * 0.32} ${y + h} M${x + w * 0.8} ${y} L${x + w * 0.68} ${y + h}" stroke="${horizon}" stroke-width="2" opacity=".25"/>`;
      if (gx === 1 && gy === 0) out += figure(x + w / 2, y + h * 0.82, 0.9, '#d9e6ee', 0.5);
      if (gx !== 1) out += `<rect x="${x + 12}" y="${y + 12}" width="${w - 24}" height="${h - 24}" fill="none" stroke="${accent}" stroke-opacity=".14" stroke-dasharray="4 8"/>`;
    }
  }
  return out;
}

function radioMotif(r, p) {
  const accent = p[3], horizon = p[2];
  let out = `<rect width="1280" height="720" fill="url(#sky)"/>`;
  out += `<circle cx="960" cy="170" r="150" fill="${p[4]}" opacity=".22"/>`;
  out += farHills(p, 500, '#090612');
  out += `<path d="M0 560 C260 520 520 566 780 536 C960 516 1100 540 1280 520 L1280 720 L0 720Z" fill="#06040b"/>`;
  out += radioTower(900, 540, 290, accent);
  // Console de studio
  out += `<rect x="80" y="420" width="600" height="220" rx="14" fill="#090714" stroke="${accent}" stroke-opacity=".55" stroke-width="5"/>`;
  for (let k = 0; k < 4; k++) {
    const cx = 180 + k * 120, cy = 520;
    out += `<circle cx="${cx}" cy="${cy}" r="42" fill="#0f0b1c" stroke="${accent}" stroke-width="4" opacity=".85"/>`;
    out += `<path d="M${cx} ${cy} L${cx + Math.cos(-0.9 + k * 0.5) * 32} ${cy + Math.sin(-0.9 + k * 0.5) * 32}" stroke="${accent}" stroke-width="4"/>`;
  }
  out += `<path d="M470 490 L530 470 L590 500 L650 450" fill="none" stroke="${accent}" stroke-width="4" opacity=".8"/>`;
  out += `<rect x="110" y="600" width="540" height="16" rx="8" fill="${accent}" opacity=".3"/>`;
  return out;
}

function threadMotif(r, p) {
  const accent = p[3], horizon = p[2];
  let out = `<rect width="1280" height="720" fill="url(#sky)"/>`;
  out += `<rect x="120" y="90" width="1040" height="540" rx="12" fill="#0b0714" stroke="${horizon}" stroke-width="6" opacity=".95"/>`;
  const pts = Array.from({ length: 16 }, () => [f(170 + r() * 940), f(140 + r() * 440)]);
  for (let k = 0; k < 22; k++) {
    const a = pts[Math.floor(r() * pts.length)], b = pts[Math.floor(r() * pts.length)];
    if (a === b) continue;
    const mx = (a[0] + b[0]) / 2 + (r() - 0.5) * 80, my = (a[1] + b[1]) / 2 + (r() - 0.5) * 80;
    out += `<path d="M${a[0]} ${a[1]} Q${f(mx)} ${f(my)} ${b[0]} ${b[1]}" fill="none" stroke="${k % 3 === 0 ? '#ffd36b' : accent}" stroke-width="${f(1.6 + r() * 2.4)}" opacity="${f(0.4 + r() * 0.45)}"/>`;
  }
  pts.forEach(([x, y], i) => {
    out += `<circle cx="${x}" cy="${y}" r="${i % 4 === 0 ? 9 : 5}" fill="${i % 4 === 0 ? '#ffd36b' : accent}" opacity=".9"/>`;
    out += `<circle cx="${x}" cy="${y}" r="${i % 4 === 0 ? 20 : 13}" fill="none" stroke="${accent}" stroke-width="2" opacity=".25"/>`;
  });
  out += `<path d="M0 640 L1280 640 L1280 720 L0 720Z" fill="#05040a"/>`;
  return out;
}

function registerMotif(r, p) {
  const accent = p[3], horizon = p[2];
  let out = `<rect width="1280" height="720" fill="url(#sky)"/>`;
  out += `<ellipse cx="640" cy="230" rx="460" ry="240" fill="${accent}" opacity=".09"/>`;
  // Livre ouvert
  out += `<path d="M160 430 C330 380 500 392 640 430 C780 392 950 380 1120 430 L1080 610 C930 568 780 580 640 614 C500 580 350 568 200 610Z" fill="#2a0d12" stroke="${accent}" stroke-opacity=".55" stroke-width="5"/>`;
  out += `<path d="M640 430 L640 614" stroke="${accent}" stroke-opacity=".4" stroke-width="4"/>`;
  for (let side = 0; side < 2; side++) {
    for (let k = 0; k < 6; k++) {
      const x1 = side === 0 ? 230 + k * 12 : 690 + k * 12, x2 = side === 0 ? 540 - k * 10 : 1000 - k * 10;
      const y = 455 + k * 22;
      out += `<path d="M${x1} ${y} L${x2} ${y - 6}" stroke="${k === 4 && side === 1 ? '#ffd36b' : accent}" stroke-width="${k === 4 && side === 1 ? 5 : 2}" opacity="${k === 4 && side === 1 ? 0.9 : 0.32}"/>`;
    }
  }
  out += `<path d="M640 614 L640 660" stroke="${accent}" stroke-width="6" opacity=".55"/>`;
  out += `<circle cx="640" cy="660" r="10" fill="${accent}" opacity=".8"/>`;
  // Plumes / particules
  for (let k = 0; k < 12; k++) out += `<circle cx="${f(240 + r() * 800)}" cy="${f(100 + r() * 280)}" r="${f(1.5 + r() * 2.5)}" fill="${accent}" opacity="${f(0.25 + r() * 0.5)}"/>`;
  return out;
}

function fireMotif(r, p) {
  const accent = p[3];
  let out = `<rect width="1280" height="720" fill="url(#sky)"/>`;
  out += `<ellipse cx="880" cy="380" rx="360" ry="280" fill="${accent}" opacity=".2"/>`;
  // Immeuble en feu
  out += `<rect x="690" y="130" width="420" height="460" fill="#0c0807"/>`;
  for (let gy = 0; gy < 6; gy++) for (let gx = 0; gx < 3; gx++) {
    const x = 716 + gx * 124, y = 160 + gy * 68;
    const lit = r() > 0.42;
    out += `<rect x="${x}" y="${y}" width="86" height="48" fill="${lit ? accent : '#050303'}" opacity="${lit ? f(0.55 + r() * 0.4) : 0.9}"/>`;
    if (lit) out += `<path d="M${x + 8} ${y + 48} C${x + 20} ${y + 10} ${x + 56} ${y + 64} ${x + 78} ${y + 48}Z" fill="#ff7a2f" opacity=".55"/>`;
  }
  // Flammes, fumée
  for (let k = 0; k < 9; k++) {
    const x = 710 + k * 46, y = 300 + r() * 120, s = 0.6 + r() * 0.9;
    out += `<path d="M${x} ${y} C${x + 24 * s} ${y - 46 * s} ${x + 6 * s} ${y - 78 * s} ${x + 30 * s} ${y - 122 * s} C${x + 46 * s} ${y - 62 * s} ${x + 54 * s} ${y - 22 * s} ${x + 36 * s} ${y}Z" fill="${k % 2 ? '#ff8f3a' : accent}" opacity="${f(0.35 + r() * 0.4)}"/>`;
  }
  for (let k = 0; k < 7; k++) out += `<ellipse cx="${f(740 + r() * 360)}" cy="${f(40 + r() * 140)}" rx="${f(60 + r() * 90)}" ry="${f(26 + r() * 34)}" fill="#1a1110" opacity="${f(0.3 + r() * 0.3)}"/>`;
  // Escalier gauche, enfant
  out += `<path d="M0 600 L380 600 L440 680 L0 680Z" fill="#070505"/>`;
  out += `<path d="M80 520 L80 600 M160 500 L160 600 M240 480 L240 600" stroke="#3a2018" stroke-width="8" opacity=".8"/>`;
  out += figure(212, 590, 0.86, '#030202', 0.96);
  out += `<path d="M0 680 L1280 680 L1280 720 L0 720Z" fill="#050303"/>`;
  return out;
}

function handMotif(r, p) {
  const accent = p[3];
  let out = `<rect width="1280" height="720" fill="url(#sky)"/>`;
  out += skyline(r, 4, p, { baseY: 420, maxH: 140 });
  out += `<rect x="0" y="460" width="1280" height="260" fill="#050405"/>`;
  // Main sanglante stylisée (paume + doigts)
  out += `<g transform="translate(640 410) rotate(-12)" fill="#0a0607" stroke="${accent}" stroke-opacity=".55" stroke-width="4">`;
  out += `<path d="M-86 84 C-104 20 -78 -34 -42 -48 L-46 -150 C-46 -174 -18 -174 -18 -150 L-14 -66 L-6 -186 C-6 -212 24 -212 24 -186 L24 -62 L40 -170 C44 -194 72 -190 70 -166 L62 -52 L86 -118 C94 -140 120 -132 114 -108 L84 14 C98 50 92 92 66 122 L-42 122 C-66 112 -80 100 -86 84Z"/>`;
  for (let k = 0; k < 5; k++) out += `<path d="M${-142 - k * 16} ${130 - k * 4} C${-100 + k * 14} ${150 + k * 6} ${20 + k * 18} ${156 + k * 4} ${128 + k * 14} ${128 - k * 5}" fill="none" stroke="${accent}" stroke-width="${6 - k}" opacity="${0.5 - k * 0.08}"/>`;
  out += `</g>`;
  out += `<circle cx="240" cy="160" r="72" fill="${p[4]}" opacity=".25"/>`;
  out += figure(990, 500, 1.25, '#030203', 0.95);
  return out;
}

function cableMotif(r, p) {
  const accent = p[3], horizon = p[2];
  let out = `<rect width="1280" height="720" fill="url(#sky)"/>`;
  out += `<circle cx="980" cy="150" r="110" fill="${p[4]}" opacity=".22"/>`;
  out += farHills(p, 520, '#060b11');
  out += `<path d="M0 600 C280 560 600 596 900 566 C1080 548 1180 570 1280 556 L1280 720 L0 720Z" fill="#050a0f"/>`;
  // Pylône / poteau et câble montant
  out += `<rect x="360" y="130" width="22" height="470" fill="#04090d"/><rect x="300" y="200" width="150" height="14" rx="4" fill="#04090d"/><rect x="316" y="260" width="116" height="10" rx="3" fill="#04090d"/>`;
  out += `<path d="M371 140 C520 40 760 190 1080 20" fill="none" stroke="#03070a" stroke-width="9"/>`;
  out += `<path d="M371 140 C520 40 760 190 1080 20" fill="none" stroke="${accent}" stroke-width="2" opacity=".4" stroke-dasharray="10 16"/>`;
  // Local technique en coupe
  out += `<rect x="620" y="380" width="520" height="240" rx="10" fill="#070c11" stroke="${horizon}" stroke-opacity=".5" stroke-width="4"/>`;
  for (let k = 0; k < 5; k++) out += `<rect x="${650 + k * 92}" y="420" width="70" height="160" rx="4" fill="#0c141b" stroke="${accent}" stroke-opacity=".3"/>`;
  for (let k = 0; k < 5; k++) out += `<circle cx="${685 + k * 92}" cy="458" r="9" fill="${k % 2 ? accent : '#101c25'}" opacity=".85"/>`;
  return out;
}

function dawnMotif(r, p) {
  const accent = p[3], horizon = p[2];
  let out = `<rect width="1280" height="720" fill="url(#sky)"/>`;
  out += `<circle cx="920" cy="470" r="${86}" fill="#ffe3b0" opacity=".88"/>`;
  out += `<circle cx="920" cy="470" r="180" fill="${accent}" opacity=".12"/>`;
  out += farHills(p, 520, '#17242d');
  out += `<path d="M0 590 C320 550 600 600 900 562 C1080 544 1200 570 1280 552 L1280 720 L0 720Z" fill="#070c10"/>`;
  out += radioTower(1000, 500, 190, accent, '#0b1319');
  // Centre 911 au premier plan
  out += `<rect x="100" y="360" width="430" height="210" rx="8" fill="#101c25" stroke="${horizon}" stroke-width="5"/>`;
  out += `<rect x="100" y="346" width="430" height="18" rx="6" fill="#0c151c"/>`;
  for (let k = 0; k < 5; k++) out += `<rect x="${130 + k * 76}" y="410" width="48" height="66" rx="4" fill="${k % 2 ? '#ffd899' : '#3a4f63'}" opacity="${k % 2 ? 0.8 : 0.45}"/>`;
  out += `<rect x="270" y="510" width="80" height="60" rx="4" fill="#060c11"/>`;
  out += `<path d="M100 570 L560 570 L590 640 L70 640Z" fill="#080f15"/>`;
  return out;
}

function parkingMotif(r, p) {
  const accent = p[3], horizon = p[2];
  let out = `<rect width="1280" height="720" fill="url(#sky)"/>`;
  out += `<rect x="0" y="420" width="1280" height="300" fill="#060d11"/>`;
  // Centre 911
  out += `<rect x="700" y="180" width="460" height="330" rx="8" fill="#0a151b" stroke="${horizon}" stroke-width="5"/>`;
  for (let k = 0; k < 6; k++) for (let j = 0; j < 2; j++) out += `<rect x="${730 + k * 68}" y="${220 + j * 96}" width="40" height="56" rx="3" fill="${r() > 0.45 ? '#ffd899' : '#1b2c36'}" opacity="${r() > 0.4 ? 0.78 : 0.6}"/>`;
  out += `<rect x="880" y="450" width="70" height="60" fill="#04090c"/>`;
  // Lampadaires et voiture
  for (let k = 0; k < 3; k++) {
    const x = 130 + k * 270;
    out += `<rect x="${x}" y="290" width="10" height="260" fill="#03080b"/><ellipse cx="${x + 5}" cy="290" rx="52" ry="14" fill="${accent}" opacity=".7"/>`;
    out += `<path d="M${x + 5} 300 L${x - 120} 620 L${x + 130} 620Z" fill="${accent}" opacity=".06"/>`;
  }
  out += `<g transform="translate(520 560)"><path d="M-150 40 L-130 -10 L-70 -30 L50 -30 L112 -6 L150 10 L150 44 L-150 44Z" fill="#0b141a" stroke="${horizon}" stroke-opacity=".5" stroke-width="3"/><path d="M-74 -24 L-40 -58 L36 -58 L70 -24Z" fill="#0e1c25"/><circle cx="-86" cy="44" r="22" fill="#030607"/><circle cx="92" cy="44" r="22" fill="#030607"/><circle cx="118" cy="22" r="9" fill="${accent}" opacity=".9"/></g>`;
  return out;
}

function waveformMotif(r, p) {
  const accent = p[3], horizon = p[2];
  let out = `<rect width="1280" height="720" fill="url(#sky)"/>`;
  out += `<rect x="110" y="100" width="1060" height="480" rx="16" fill="#060c0f" stroke="${horizon}" stroke-width="6"/>`;
  for (let g = 0; g < 6; g++) out += `<path d="M110 ${180 + g * 68} L1170 ${180 + g * 68}" stroke="${horizon}" stroke-opacity=".2"/>`;
  for (let g = 0; g < 14; g++) out += `<path d="M${150 + g * 76} 100 L${150 + g * 76} 580" stroke="${horizon}" stroke-opacity=".14"/>`;
  for (let line = 0; line < 2; line++) {
    const pts = [];
    for (let x = 150; x <= 1130; x += 14) {
      const t = (x - 150) / 980;
      const amp = (line === 0 ? 90 : 58) * Math.sin(t * Math.PI) * (0.35 + 0.65 * Math.sin(t * 22 + line * 2));
      const y = 300 + line * 90 + amp * (0.4 + 0.6 * Math.sin(t * 46 + line));
      pts.push(`${x} ${f(y)}`);
    }
    out += `<path d="M${pts.join(' L')}" fill="none" stroke="${line === 0 ? accent : '#7fe0d0'}" stroke-width="${line === 0 ? 5 : 3}" opacity="${line === 0 ? 0.9 : 0.55}"/>`;
  }
  out += `<circle cx="1130" cy="300" r="9" fill="${accent}"/><circle cx="190" cy="390" r="9" fill="#7fe0d0" opacity=".8"/>`;
  out += `<rect x="110" y="610" width="1060" height="18" rx="9" fill="${horizon}" opacity=".25"/>`;
  return out;
}

const MOTIFS = { fire: fireMotif, switchboard, corridor, hall, phone: phoneMotif, tape: tapeMotif, mirror: mirrorMotif, camera: cameraMotif, radio: radioMotif, thread: threadMotif, register: registerMotif, hand: handMotif, cable: cableMotif, dawn: dawnMotif, parking: parkingMotif, waveform: waveformMotif, archive: tapeMotif };

function buildSvg(id, night, kind) {
  const r = rng(id);
  const p = PAL[night] ?? PAL[1];
  const [top, bottom, horizon, accent, mist, ground] = p;
  const motif = kind === 'title' ? 'switchboard' : kind === 'ending' ? 'dawn' : motifFor(id);
  let body = '';
  if (kind === 'title') {
    body = switchboard(r, p, { px: 80, py: 110, pw: 760, ph: 400, glowX: 980 });
    body += `<circle cx="1020" cy="150" r="96" fill="#f3c98a" opacity=".82"/><circle cx="992" cy="132" r="96" fill="#0b1520" opacity=".72"/>`;
    body += `<path d="M0 560 L1280 540 L1280 720 L0 720Z" fill="#04080c"/>`;
    body += figure(1040, 600, 1.5, '#020507', 0.96);
    body += phone(880, 590, 0.7, accent, '#070d12');
  } else if (kind === 'ending') {
    body = dawnMotif(r, p);
    body += phone(260, 620, 0.62, accent, '#070d12');
  } else if (motif === 'switchboard') body = switchboard(r, p, { px: 100 + Math.floor(r() * 80), py: 130 + Math.floor(r() * 30) });
  else if (motif === 'corridor') body = corridor(r, p, { vx: 560 + Math.floor(r() * 170), vy: 310 + Math.floor(r() * 36), figure: id.includes('leo') || id.includes('corpse') ? 1.1 : 0, glow: 120 + r() * 70 });
  else if (motif === 'dawn') body = dawnMotif(r, p);
  else if (motif === 'thread') body = threadMotif(r, p);
  else if (motif === 'register') body = registerMotif(r, p);
  else if (motif === 'radio') body = radioMotif(r, p);
  else if (motif === 'fire') body = fireMotif(r, p);
  else if (motif === 'hand') body = handMotif(r, p);
  else if (motif === 'mirror') body = mirrorMotif(r, p);
  else if (motif === 'camera') body = cameraMotif(r, p);
  else if (motif === 'tape') body = tapeMotif(r, p);
  else if (motif === 'hall') body = hall(r, p);
  else if (motif === 'parking') body = parkingMotif(r, p);
  else if (motif === 'cable') body = cableMotif(r, p);
  else if (motif === 'waveform') body = waveformMotif(r, p);
  else body = phoneMotif(r, p);

  // Ambiance commune : brume, particules, pluie/neige, vignette, grain.
  const weather = night === 7 ? particles(r, night, p) : particles(r, night, p);
  const bars = night === 7
    ? `<rect x="0" y="0" width="1280" height="42" fill="#f4fbff" opacity=".28"/><rect x="0" y="678" width="1280" height="42" fill="#f4fbff" opacity=".2"/>`
    : `<ellipse cx="${f(r() * 1280)}" cy="${f(260 + r() * 200)}" rx="${f(220 + r() * 240)}" ry="${f(40 + r() * 50)}" fill="${mist}" opacity=".12"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden="true" data-night="${night}" data-motif="${motif}">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".55" stop-color="${bottom}"/><stop offset=".82" stop-color="${horizon}"/><stop offset="1" stop-color="${ground}"/></linearGradient>
<radialGradient id="vig" cx=".5" cy=".5" r=".72"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".62"/></radialGradient>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${Math.floor(r() * 90) + 1}" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope=".11"/></feComponentTransfer></filter>
</defs>
${body}
${bars}
${weather}
<rect width="1280" height="720" filter="url(#grain)" opacity=".5"/>
<rect width="1280" height="720" fill="url(#vig)"/>
</svg>
`;
}

let written = 0;
for (const [id, night] of CINES) {
  const svg = buildSvg(id, night, 'cine');
  writeFileSync(join(OUT, `cine-${id}.svg`), svg);
  written++;
}
writeFileSync(join(OUT, 'title-v61.svg'), buildSvg('title-v61', 1, 'title'));
writeFileSync(join(OUT, 'ending-v61.svg'), buildSvg('ending-v61', 11, 'ending'));
console.log(`v6.1 art: ${written} cinématiques + title-v61.svg + ending-v61.svg`);
