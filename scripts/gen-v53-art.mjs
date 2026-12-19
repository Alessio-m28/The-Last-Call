/**
 * v5.3 — générateur d'illustrations vectorielles (aucun asset externe).
 *
 * Produit :
 *  - 14 pièces × 3 ambiances (calme, tendu, panique) dans public/art/rooms/
 *  - 6 documents illustrés dans public/art/docs/
 *
 * Chaque SVG est autonome, léger, avec perspective, lumières, textures,
 * silhouettes et détails au premier plan / à l'arrière-plan.
 * Usage : node scripts/gen-v53-art.mjs
 */
import { mkdirSync, writeFileSync, statSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ROOMS_DIR = join(ROOT, 'public/art/rooms');
const DOCS_DIR = join(ROOT, 'public/art/docs');
mkdirSync(ROOMS_DIR, { recursive: true });
mkdirSync(DOCS_DIR, { recursive: true });

const ROOMS = [
  'accueil', 'salle', 'couloir', 'repos', 'sanitaires', 'bureau', 'surveillance',
  'archives', 'vestiaire', 'palier', 'sous_sol', 'technique', 'cage', 'toit',
];
const MOODS = ['calme', 'tendu', 'panique'];

const MOOD = {
  calme: { wall: '#1d3035', wall2: '#142227', floor: '#18262a', ceil: '#101a1e', accent: '#ffc278', accent2: '#8fd8d2', glow: 0.55, vignette: 0.5, figure: 0.22, tilt: 0 },
  tendu: { wall: '#2a2019', wall2: '#1c1612', floor: '#201712', ceil: '#120d0b', accent: '#ff9d4d', accent2: '#d96a3a', glow: 0.7, vignette: 0.66, figure: 0.5, tilt: 0.6 },
  panique: { wall: '#2c1113', wall2: '#180a0c', floor: '#1d0c0d', ceil: '#100607', accent: '#ff5646', accent2: '#ffb199', glow: 0.85, vignette: 0.82, figure: 0.85, tilt: 1.2 },
};

const ROOM_PALETTE = {
  accueil: ['#22434a', '#e8b56d'], salle: ['#1a3a40', '#ffc278'], couloir: ['#20383c', '#c9e6dd'],
  repos: ['#2c3b33', '#ffd08f'], sanitaires: ['#263b40', '#cfe7ea'], bureau: ['#302e2a', '#ffc687'],
  surveillance: ['#172a33', '#82d6e8'], archives: ['#332a21', '#efbf82'], vestiaire: ['#25313b', '#c2d6e6'],
  palier: ['#26323d', '#d5e2ef'], sous_sol: ['#212b29', '#c6e4ce'], technique: ['#2d2822', '#ffb55e'],
  cage: ['#2a2a30', '#d9d7e8'], toit: ['#141f2d', '#e6e2c8'],
};

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function defs(prefix, m, pal, seed) {
  const r = rng(seed);
  return `<defs>
<linearGradient id="${prefix}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal[0]}"/><stop offset="1" stop-color="${m.wall2}"/></linearGradient>
<linearGradient id="${prefix}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${m.floor}"/><stop offset="1" stop-color="#070b0c"/></linearGradient>
<linearGradient id="${prefix}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050809"/><stop offset="1" stop-color="${m.ceil}"/></linearGradient>
<radialGradient id="${prefix}g" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${m.accent}" stop-opacity="${m.glow}"/><stop offset="0.45" stop-color="${m.accent}" stop-opacity="${m.glow * 0.28}"/><stop offset="1" stop-color="${m.accent}" stop-opacity="0"/></radialGradient>
<radialGradient id="${prefix}g2" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${pal[1]}" stop-opacity="${m.glow * 0.8}"/><stop offset="1" stop-color="${pal[1]}" stop-opacity="0"/></radialGradient>
<radialGradient id="${prefix}v" cx="50%" cy="48%" r="72%"><stop offset="0.42" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="${m.vignette}"/></radialGradient>
<pattern id="${prefix}t" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M0 13.5H14M13.5 0V14" stroke="#ffffff" stroke-opacity="0.045" stroke-width="1"/><rect x="2" y="2" width="3" height="3" fill="#000" fill-opacity="0.12"/></pattern>
<pattern id="${prefix}p" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="0.7" fill="${m.accent2}" fill-opacity="${0.08 + r() * 0.08}"/><circle cx="6" cy="5" r="0.5" fill="#000" fill-opacity="0.2"/></pattern>
<filter id="${prefix}n"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${seed % 97}" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope="0.09"/></feComponentTransfer><feComposite operator="in" in2="SourceGraphic"/></filter>
</defs>`;
}

/* Perspective helpers — pièce en one-point perspective, fenêtre 640×360. */
const BACK = { x0: 172, y0: 86, x1: 468, y1: 276 };
const VP = { x: 320, y: 178 };
const lerp = (a, b, t) => a + (b - a) * t;
function quad(a, b, c, d, fill, extra = '') {
  return `<polygon points="${a.join(',')} ${b.join(',')} ${c.join(',')} ${d.join(',')}" fill="${fill}" ${extra}/>`;
}
function box(x, y, w, h, front, top, side) {
  return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${front}"/>` +
    (top ? `<polygon points="${x},${y} ${x + w},${y} ${x + w + 8},${y - 7} ${x + 8},${y - 7}" fill="${top}"/>` : '') +
    (side ? `<polygon points="${x + w},${y} ${x + w + 8},${y - 7} ${x + w + 8},${y + h - 7} ${x + w},${y + h}" fill="${side}"/>` : '') + '</g>';
}
function figure(x, y, s, opacity, color = '#050708', redEyes = false, arms = false) {
  const head = `<circle cx="${x}" cy="${y - 46 * s}" r="${10 * s}" fill="${color}"/>`;
  const body = `<path d="M${x - 13 * s} ${y - 35 * s} Q${x} ${y - 41 * s} ${x + 13 * s} ${y - 35 * s} L${x + 10 * s} ${y - 14 * s} L${x + 8 * s} ${y} L${x - 8 * s} ${y} L${x - 10 * s} ${y - 14 * s} Z" fill="${color}"/>`;
  const arm = arms ? `<path d="M${x - 12 * s} ${y - 33 * s} Q${x - 26 * s} ${y - 22 * s} ${x - 22 * s} ${y - 8 * s}" stroke="${color}" stroke-width="${5 * s}" fill="none" stroke-linecap="round"/>` : '';
  const eyes = redEyes ? `<circle cx="${x - 3.6 * s}" cy="${y - 47 * s}" r="${1.7 * s}" fill="#ff5a4a"/><circle cx="${x + 3.6 * s}" cy="${y - 47 * s}" r="${1.7 * s}" fill="#ff5a4a"/>` : '';
  return `<g opacity="${opacity}">${body}${head}${arm}${eyes}</g>`;
}
function cracks(r, n, color) {
  let out = '';
  for (let i = 0; i < n; i++) {
    let x = 180 + r() * 280, y = 92 + r() * 170;
    let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    for (let j = 0; j < 4; j++) {
      x += (r() - 0.5) * 24;
      y += 6 + r() * 13;
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    out += `<path d="${d}" stroke="${color}" stroke-opacity="0.35" stroke-width="1" fill="none"/>`;
  }
  return out;
}
function dust(r, n, color) {
  let out = '';
  for (let i = 0; i < n; i++) {
    out += `<circle cx="${(40 + r() * 560).toFixed(0)}" cy="${(30 + r() * 280).toFixed(0)}" r="${(0.6 + r() * 1.3).toFixed(1)}" fill="${color}" fill-opacity="${(0.08 + r() * 0.16).toFixed(2)}"/>`;
  }
  return out;
}

function roomSvg(room, mood) {
  const m = MOOD[mood];
  const seed = hash(`${room}|${mood}|v53`);
  const r = rng(seed);
  const pal = ROOM_PALETTE[room] ?? ['#22343a', '#ffc278'];
  const P = `r-${room}-${mood}-`;
  const moodTilt = m.tilt;
  const floorPoly = [[0, 360], [640, 360], [BACK.x1, BACK.y1], [BACK.x0, BACK.y1]];
  const ceilPoly = [[0, 0], [640, 0], [BACK.x1, BACK.y0], [BACK.x0, BACK.y0]];
  const leftWall = [[0, 0], [BACK.x0, BACK.y0], [BACK.x0, BACK.y1], [0, 360]];
  const rightWall = [[640, 0], [BACK.x1, BACK.y0], [BACK.x1, BACK.y1], [640, 360]];
  let out = '';
  // Structure : plafond, murs, sol, plinthes.
  out += quad(...ceilPoly, `url(#${P}c)`);
  out += quad(...leftWall, `url(#${P}w)`);
  out += quad(...rightWall, `url(#${P}w)`);
  out += quad(...floorPoly, `url(#${P}f)`);
  out += `<rect x="${BACK.x0}" y="${BACK.y0}" width="${BACK.x1 - BACK.x0}" height="${BACK.y1 - BACK.y0}" fill="url(#${P}w)"/>`;
  // Textures murales et plancher en perspective.
  out += `<rect x="${BACK.x0}" y="${BACK.y0}" width="${BACK.x1 - BACK.x0}" height="${BACK.y1 - BACK.y0}" fill="url(#${P}t)"/>`;
  out += `<polygon points="${floorPoly.map((p) => p.join(',')).join(' ')}" fill="url(#${P}p)"/>`;
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    out += `<line x1="${lerp(0, 640, t).toFixed(1)}" y1="360" x2="${lerp(BACK.x0, BACK.x1, t).toFixed(1)}" y2="${BACK.y0 + 12}" stroke="#000" stroke-opacity="0.28" stroke-width="1"/>`;
  }
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    const y = lerp(BACK.y1, 360, t);
    const xa = lerp(BACK.x0, 0, t), xb = lerp(BACK.x1, 640, t);
    out += `<line x1="${xa.toFixed(1)}" y1="${y.toFixed(1)}" x2="${xb.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#000" stroke-opacity="0.25" stroke-width="1"/>`;
  }
  // Plinthes et arêtes lumineuses.
  out += `<path d="M0 332 L${BACK.x0} ${BACK.y1 - 4} H${BACK.x1} L640 332" stroke="#000" stroke-opacity="0.5" stroke-width="5" fill="none"/>`;
  out += `<path d="M0 0 L${BACK.x0} ${BACK.y0} M640 0 L${BACK.x1} ${BACK.y0} M0 360 L${BACK.x0} ${BACK.y1} M640 360 L${BACK.x1} ${BACK.y1}" stroke="${pal[1]}" stroke-opacity="0.16" stroke-width="1.5"/>`;
  out += cracks(r, mood === 'calme' ? 2 : 5, mood === 'panique' ? '#ff8f7a' : '#000');

  // Lumière principale au plafond.
  const lampX = room === 'couloir' ? 320 : 320;
  out += `<ellipse cx="${lampX}" cy="66" rx="150" ry="74" fill="url(#${P}g)" opacity="${mood === 'panique' ? 0.8 : 0.95}"/>`;
  out += `<ellipse cx="${lampX}" cy="${BACK.y0 + 8}" rx="${room === 'couloir' ? 90 : 130}" ry="60" fill="url(#${P}g)" opacity="0.55"/>`;
  out += `<rect x="${lampX - 42}" y="24" width="84" height="7" rx="3" fill="#0a0e10"/><rect x="${lampX - 34}" y="28" width="68" height="4" rx="2" fill="${m.accent}" opacity="${0.65 + r() * 0.3}"/>`;

  // ── Éléments par pièce (arrière-plan, milieu, premier plan) ──────────────
  switch (room) {
    case 'salle': {
      // Standard téléphonique : console, rangées de touches, fauteuil, combiné.
      out += `<rect x="196" y="152" width="250" height="86" rx="6" fill="#0e1719" stroke="${m.accent}" stroke-opacity="0.35"/>`;
      for (let row = 0; row < 4; row++) for (let col = 0; col < 12; col++) {
        const on = r() > 0.55;
        out += `<rect x="${206 + col * 19}" y="${161 + row * 14}" width="13" height="8" rx="1.5" fill="${on ? m.accent : '#26383c'}" opacity="${on ? 0.85 : 0.75}"/>`;
      }
      out += `<rect x="208" y="219" width="226" height="6" fill="#223236"/>`;
      // Vitre au fond avec pluie.
      out += `<rect x="356" y="102" width="92" height="54" fill="#0b1a20" stroke="#3a555a"/>`;
      for (let i = 0; i < 10; i++) out += `<line x1="${362 + r() * 78}" y1="${104 + r() * 20}" x2="${358 + r() * 78}" y2="${126 + r() * 24}" stroke="#bfe9ff" stroke-opacity="0.35" stroke-width="1"/>`;
      // Fauteuil silhouette au premier plan.
      out += `<path d="M70 360 Q78 286 140 278 Q186 276 194 316 L206 360 Z" fill="#050809"/>`;
      out += `<path d="M118 360 Q120 320 158 312 Q188 312 192 360 Z" fill="#0b1113"/>`;
      out += `<rect x="188" y="298" width="112" height="9" rx="4" fill="#0a0e10"/>`;
      out += `<path d="M232 306 Q220 282 236 268" stroke="#0a0e10" stroke-width="8" fill="none" stroke-linecap="round"/>`;
      // Combiné et câble.
      out += `<path d="M418 238 Q446 228 462 246 Q476 262 496 250" stroke="#050809" stroke-width="4" fill="none"/><rect x="430" y="232" width="34" height="10" rx="4" fill="#080b0d" transform="rotate(-12 447 237)"/>`;
      out += figure(320, 292, 0.9, m.figure * 0.65, '#040607', mood === 'panique');
      break;
    }
    case 'accueil': {
      out += box(196, 196, 252, 80, '#152326', '#22363a', '#0c1517');
      out += `<rect x="206" y="204" width="140" height="44" fill="#0b1518" stroke="${m.accent2}" stroke-opacity="0.3"/>`;
      out += `<text x="216" y="230" font-family="monospace" font-size="10" fill="${m.accent2}" opacity="0.75">ACCUEIL — BÂT. B</text>`;
      // Portes vitrées au fond.
      out += `<rect x="382" y="112" width="68" height="160" fill="#0a171c" stroke="#39545a" stroke-width="3"/><line x1="416" y1="112" x2="416" y2="272" stroke="#39545a" stroke-width="2"/>`;
      out += `<rect x="382" y="112" width="68" height="20" fill="#1b3036"/>`;
      // Plante en pot.
      out += `<path d="M596 360 L620 360 L614 314 L602 314 Z" fill="#0a0e0f"/><path d="M608 314 Q584 276 600 244 M608 314 Q628 272 638 252 M608 314 Q608 272 612 240" stroke="#1b3a2c" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      out += `<ellipse cx="606" cy="250" rx="26" ry="58" fill="url(#${P}g2)" opacity="0.3"/>`;
      out += figure(322, 196, 0.72, m.figure, '#050708', mood === 'panique', true);
      out += dust(r, 16, m.accent2);
      break;
    }
    case 'couloir': {
      // Couloir profond : portes qui rétrécissent vers le point de fuite.
      out += `<polygon points="172,86 468,86 468,276 172,276" fill="#0a1417"/>`;
      for (let i = 0; i < 4; i++) {
        const t = i / 4;
        const xl = lerp(236, 60, t), xr = lerp(404, 580, t), yt = lerp(120, 20, t), yb = lerp(248, 350, t);
        const dl = lerp(22, 54, t), dr = lerp(22, 54, t);
        out += `<rect x="${xl}" y="${yt}" width="${dl}" height="${yb - yt}" fill="${i % 2 ? '#101d21' : '#0c1619'}" stroke="${m.accent}" stroke-opacity="0.16"/><rect x="${xr - dr}" y="${yt}" width="${dr}" height="${yb - yt}" fill="${i % 2 ? '#0d181b' : '#101d21'}" stroke="${m.accent}" stroke-opacity="0.16"/>`;
      }
      // Porte du fond entrouverte + silhouette.
      out += `<rect x="286" y="136" width="68" height="140" fill="#132428" stroke="${m.accent}" stroke-opacity="0.35"/><polygon points="354,136 386,150 386,304 354,276" fill="#050809"/>`;
      out += figure(344, 272, 0.98, Math.min(1, m.figure + 0.22), '#030405', mood === 'panique', true);
      // Appliques murales qui fuient.
      for (let i = 0; i < 3; i++) {
        const s = 1 - i * 0.24;
        out += `<rect x="${320 - 150 * s}" y="${168 - 14 * s}" width="${10 * s + 4}" height="${4 * s + 2}" fill="${m.accent}" opacity="${0.8 - i * 0.16}"/>`;
        out += `<circle cx="${320 - 150 * s}" cy="${168 - 14 * s}" r="${40 * s}" fill="url(#${P}g)" opacity="0.32"/>`;
      }
      out += `<rect x="0" y="330" width="640" height="30" fill="#05090a" opacity="0.82"/>`;
      break;
    }
    case 'repos': {
      out += `<rect x="190" y="138" width="190" height="118" rx="5" fill="#15231e" stroke="#374b40"/>`;
      out += `<rect x="200" y="146" width="86" height="48" fill="#d9c7a2" opacity="0.32"/><rect x="292" y="146" width="78" height="24" fill="#b9d6c6" opacity="0.24"/>`;
      out += `<path d="M190 214 H380 V246 Q380 256 368 256 H202 Q190 256 190 246 Z" fill="#0f1c18"/>`;
      // Table basse + tasse.
      out += `<ellipse cx="356" cy="306" rx="76" ry="20" fill="#0b1311"/><rect x="346" y="284" width="26" height="20" rx="3" fill="#d9b184" opacity="0.7"/>`;
      out += `<path d="M346 288 Q330 288 330 296 Q330 302 346 300" stroke="#d9b184" stroke-width="3" fill="none" opacity="0.6"/>`;
      // Lampe sur pied.
      out += `<path d="M468 272 L452 184 L484 184 Z" fill="#e8bb7c" opacity="0.42"/><line x1="468" y1="184" x2="468" y2="306" stroke="#090d0c" stroke-width="5"/><ellipse cx="468" cy="312" rx="28" ry="8" fill="#070b0a"/>`;
      out += `<ellipse cx="468" cy="190" rx="86" ry="80" fill="url(#${P}g)"/>`;
      out += figure(268, 258, 0.78, m.figure * 0.75, '#050708', mood === 'panique', false);
      break;
    }
    case 'sanitaires': {
      out += `<rect x="188" y="100" width="260" height="112" fill="#162a2e" stroke="#3d585c"/>`;
      // Miroirs et lavabos.
      out += `<rect x="206" y="114" width="86" height="62" fill="#0e1c20" stroke="#68878a"/><rect x="304" y="114" width="86" height="62" fill="#0e1c20" stroke="#68878a"/>`;
      out += `<path d="M214 168 L256 122 M316 168 L356 122" stroke="#cfe7ea" stroke-opacity="0.22" stroke-width="8"/>`;
      out += `<rect x="204" y="198" width="92" height="20" rx="8" fill="#d5e2e2" opacity="0.5"/><rect x="302" y="198" width="92" height="20" rx="8" fill="#d5e2e2" opacity="0.5"/>`;
      // Portes de cabines à gauche.
      out += `<rect x="24" y="84" width="112" height="220" fill="#0d1719" stroke="#365055" stroke-width="2"/><rect x="34" y="94" width="44" height="200" fill="#132326" stroke="#365055"/><circle cx="140" cy="204" r="4" fill="#7a8f91"/>`;
      // Sol carrelé mouillé.
      out += `<path d="M250 360 Q310 332 390 340 Q450 346 520 360 Z" fill="${m.accent2}" opacity="0.1"/>`;
      out += `<rect x="560" y="130" width="4" height="190" fill="#4b6366"/><path d="M544 128 Q560 112 580 130" stroke="#6e888a" stroke-width="5" fill="none"/>`;
      out += dust(r, 12, '#d5f0f2');
      break;
    }
    case 'bureau': {
      // Fenêtre à stores au fond.
      out += `<rect x="290" y="102" width="150" height="94" fill="#0c1a22" stroke="#4a4034" stroke-width="3"/>`;
      for (let i = 0; i < 9; i++) out += `<line x1="292" y1="${110 + i * 10}" x2="438" y2="${110 + i * 10}" stroke="#1d2b31" stroke-width="3"/>`;
      out += `<rect x="290" y="102" width="150" height="94" fill="url(#${P}g2)" opacity="0.35"/>`;
      // Bureau et chaise.
      out += `<polygon points="196,232 444,232 474,262 176,262" fill="#2a241d"/><rect x="188" y="262" width="278" height="42" fill="#17130f"/>`;
      out += `<rect x="300" y="176" width="94" height="54" fill="#d8d0bc" opacity="0.5"/><rect x="308" y="184" width="78" height="4" fill="#4a3c2d" opacity="0.6"/><rect x="308" y="194" width="56" height="3" fill="#4a3c2d" opacity="0.5"/>`;
      out += `<rect x="222" y="204" width="42" height="28" rx="3" fill="#e0b56f" opacity="0.5"/><path d="M236 204 Q238 194 250 198" stroke="#e0b56f" stroke-width="4" fill="none" opacity="0.6"/>`;
      out += `<path d="M90 360 Q98 300 146 292 Q188 292 194 330 L200 360 Z" fill="#070a0b"/>`;
      out += figure(390, 236, 0.66, m.figure, '#060809', mood === 'panique', false);
      break;
    }
    case 'surveillance': {
      // Mur de moniteurs.
      out += `<rect x="188" y="100" width="256" height="106" fill="#071015" stroke="#314954"/>`;
      for (let row = 0; row < 2; row++) for (let col = 0; col < 4; col++) {
        const x = 196 + col * 61, y = 108 + row * 46;
        out += `<rect x="${x}" y="${y}" width="52" height="36" fill="#0d2733" stroke="#4b7b8c"/>`;
        if ((row + col) % 3 === 0) out += `<rect x="${x + 4}" y="${y + 4}" width="44" height="28" fill="none" stroke="#9be4f2" stroke-opacity="0.35" stroke-dasharray="4 3"/>`;
        if (r() > 0.5) out += `<path d="M${x + 4} ${y + 30} L${x + 22} ${y + 12} L${x + 32} ${y + 22} L${x + 46} ${y + 8}" stroke="#82d6e8" stroke-opacity="0.4" fill="none"/>`;
        out += `<circle cx="${x + 45}" cy="${y + 7}" r="1.6" fill="#ff6b5c" opacity="0.85"/>`;
      }
      // Console et clavier.
      out += `<polygon points="170,238 470,238 500,286 140,286" fill="#0d181d"/><rect x="140" y="286" width="360" height="30" fill="#070d10"/>`;
      out += `<rect x="228" y="246" width="160" height="22" rx="3" fill="#152a31" stroke="#3b5f6a"/>`;
      for (let i = 0; i < 12; i++) out += `<rect x="${236 + i * 12}" y="${252}" width="7" height="5" fill="#9be4f2" opacity="${0.25 + r() * 0.35}"/>`;
      out += `<ellipse cx="320" cy="210" rx="230" ry="90" fill="url(#${P}g2)" opacity="0.35"/>`;
      out += `<path d="M540 360 Q512 300 538 250 Q566 286 560 360 Z" fill="#040708"/>`;
      out += figure(322, 292, 0.9, m.figure * 0.6, '#030506', mood === 'panique', true);
      break;
    }
    case 'archives': {
      // Rayonnages en perspective des deux côtés.
      for (let side = 0; side < 2; side++) {
        for (let i = 0; i < 4; i++) {
          const t = i / 4;
          const x = side === 0 ? lerp(0, BACK.x0 - 24, t) : lerp(640, BACK.x1 + 24, t);
          const w = side === 0 ? lerp(90, 26, t) : lerp(-90, -26, t);
          const y0 = lerp(44, 112, t), y1 = lerp(320, 266, t);
          const xa = Math.min(x, x + w), ww = Math.abs(w);
          out += `<rect x="${xa}" y="${y0}" width="${ww}" height="${y1 - y0}" fill="#1b1611" stroke="#3d3125"/>`;
          for (let s = 1; s < 5; s++) {
            const yy = lerp(y0, y1, s / 5);
            out += `<line x1="${xa}" y1="${yy}" x2="${xa + ww}" y2="${yy}" stroke="#3d3125" stroke-width="2"/>`;
            for (let b = 0; b < 3; b++) if (r() > 0.25) {
              const bw = ww / 4.2;
              out += `<rect x="${xa + 3 + b * (bw + 2)}" y="${yy - 13 * (1 - t * 0.4)}" width="${bw}" height="${11 * (1 - t * 0.4)}" fill="${['#5a4630', '#473724', '#6b563a'][Math.floor(r() * 3)]}" opacity="0.85"/>`;
            }
          }
        }
      }
      // Boîte au sol et lampe suspendue.
      out += box(276, 226, 92, 58, '#32281d', '#4a3a29', '#1d1711');
      out += `<rect x="292" y="238" width="60" height="16" fill="#d8c39d" opacity="0.35" transform="rotate(-4 322 246)"/>`;
      out += `<line x1="320" y1="0" x2="320" y2="48" stroke="#0a0d0d" stroke-width="2"/><path d="M296 48 L344 48 L336 62 L304 62 Z" fill="#0a0d0d"/><ellipse cx="320" cy="64" rx="12" ry="4" fill="${m.accent}"/>`;
      out += `<ellipse cx="320" cy="140" rx="170" ry="130" fill="url(#${P}g)" opacity="0.5"/>`;
      out += figure(432, 268, 1.15, m.figure * 1.05, '#040506', mood === 'panique');
      break;
    }
    case 'vestiaire': {
      // Casiers métalliques.
      out += `<rect x="188" y="112" width="250" height="158" fill="#132029" stroke="#37505e"/>`;
      for (let i = 0; i < 4; i++) {
        const x = 196 + i * 60;
        out += `<rect x="${x}" y="120" width="52" height="142" fill="#182b36" stroke="#3e5b6b"/>`;
        for (let v = 0; v < 3; v++) out += `<line x1="${x + 12}" y1="${136 + v * 6}" x2="${x + 40}" y2="${136 + v * 6}" stroke="#324b59" stroke-width="2"/>`;
        out += `<circle cx="${x + 40}" cy="196" r="3" fill="#b9c9d1"/><text x="${x + 8}" y="254" font-family="monospace" font-size="9" fill="#9fb8c6" opacity="0.7">${String(i + 4).padStart(2, '0')}</text>`;
      }
      // Banc et manteau au premier plan.
      out += `<polygon points="60,328 520,300 536,320 74,352" fill="#121b20"/><rect x="84" y="350" width="10" height="10" fill="#080c0e"/><rect x="494" y="320" width="10" height="10" fill="#080c0e"/>`;
      out += `<path d="M430 108 Q474 106 470 150 L462 236 Q456 262 440 250 L436 172 Q430 136 408 128 Z" fill="#0a0f12"/>`;
      out += `<path d="M446 112 Q458 160 452 240" stroke="#1e2c34" stroke-width="3" fill="none"/>`;
      out += figure(322, 262, 0.86, m.figure * 0.8, '#050708', mood === 'panique', true);
      break;
    }
    case 'palier': {
      // Fenêtre palière et rampe d'escalier.
      out += `<rect x="270" y="102" width="104" height="112" fill="#10222e" stroke="#4c5d6e" stroke-width="4"/><line x1="322" y1="102" x2="322" y2="214" stroke="#4c5d6e" stroke-width="3"/><line x1="270" y1="158" x2="374" y2="158" stroke="#4c5d6e" stroke-width="3"/>`;
      out += `<rect x="270" y="102" width="104" height="112" fill="url(#${P}g2)" opacity="0.4"/>`;
      // Escalier descendant à gauche.
      for (let i = 0; i < 5; i++) out += `<rect x="${0 + i * 10}" y="${246 + i * 24}" width="${170 - i * 18}" height="14" fill="${i % 2 ? '#18252c' : '#131d23'}" stroke="#32424d"/>`;
      out += `<path d="M20 236 L180 236 L180 262" stroke="#070b0d" stroke-width="6" fill="none"/>`;
      for (let i = 0; i < 5; i++) out += `<line x1="${28 + i * 34}" y1="${238}" x2="${28 + i * 34}" y2="${268}" stroke="#070b0d" stroke-width="4"/>`;
      // Porte palière à droite.
      out += `<rect x="404" y="120" width="82" height="156" fill="#101b22" stroke="#3f515f" stroke-width="3"/><circle cx="416" cy="200" r="3.5" fill="#c6b284"/>`;
      out += `<rect x="392" y="100" width="40" height="14" rx="2" fill="#1f6b4c"/><text x="398" y="110" font-family="monospace" font-size="7" fill="#d9ffe9">SORTIE</text>`;
      out += figure(446, 250, 0.9, m.figure, '#040607', mood === 'panique');
      break;
    }
    case 'sous_sol': {
      // Tuyaux, chaudière, flaque.
      out += `<path d="M0 92 H640" stroke="#3c4a45" stroke-width="12"/><path d="M0 100 H640" stroke="#0a0e0d" stroke-width="3"/>`;
      for (let i = 0; i < 5; i++) out += `<rect x="${50 + i * 132}" y="84" width="14" height="24" fill="#1d2825" stroke="#4d5c56"/>`;
      out += `<rect x="208" y="168" width="140" height="112" rx="8" fill="#14201d" stroke="#40524b" stroke-width="3"/>`;
      out += `<circle cx="278" cy="218" r="30" fill="#0b1211" stroke="${m.accent}" stroke-opacity="0.45" stroke-width="3"/><circle cx="278" cy="218" r="12" fill="${m.accent}" opacity="0.25"/>`;
      out += `<path d="M348 212 H440 Q462 212 462 190 V150" stroke="#3b4a44" stroke-width="10" fill="none"/>`;
      out += `<ellipse cx="320" cy="330" rx="150" ry="22" fill="#0a1010"/><ellipse cx="330" cy="330" rx="100" ry="12" fill="${m.accent2}" opacity="0.13"/>`;
      out += `<line x1="456" y1="0" x2="456" y2="94" stroke="#070a09" stroke-width="2"/><circle cx="456" cy="100" r="8" fill="${m.accent}" opacity="0.9"/><ellipse cx="456" cy="160" rx="120" ry="100" fill="url(#${P}g)" opacity="0.48"/>`;
      out += figure(120, 300, 1.15, m.figure, '#030505', mood === 'panique', true);
      out += dust(r, 20, '#b8d6c0');
      break;
    }
    case 'technique': {
      // Armoires électriques et gros levier ligne 0.
      for (let i = 0; i < 3; i++) {
        const x = 182 + i * 86;
        out += `<rect x="${x}" y="102" width="74" height="174" fill="#1b211f" stroke="#4a5a55" stroke-width="2"/>`;
        out += `<rect x="${x + 8}" y="112" width="58" height="40" fill="#0d1312" stroke="#394a44"/>`;
        for (let l = 0; l < 4; l++) out += `<circle cx="${x + 16 + l * 14}" cy="128" r="3.4" fill="${l === 1 ? m.accent : '#3e5c52'}" opacity="${l === 1 ? 0.9 : 0.7}"/>`;
        for (let c = 0; c < 5; c++) out += `<path d="M${x + 12} ${166 + c * 18} Q${x + 36} ${158 + c * 18} ${x + 62} ${172 + c * 18}" stroke="#0a0f0e" stroke-width="3" fill="none"/>`;
      }
      out += `<rect x="454" y="140" width="54" height="128" rx="5" fill="#141917" stroke="${m.accent}" stroke-opacity="0.4"/>`;
      out += `<circle cx="481" cy="176" r="17" fill="#0a0e0d" stroke="${m.accent}" stroke-width="3"/><line x1="481" y1="176" x2="494" y2="156" stroke="${m.accent}" stroke-width="4" stroke-linecap="round"/>`;
      out += `<text x="462" y="222" font-family="monospace" font-size="8" fill="${m.accent}" opacity="0.8">LIGNE 0</text>`;
      // Chaise technique au premier plan.
      out += `<path d="M244 360 L252 292 Q320 278 388 292 L396 360 Z" fill="#070a0a"/><rect x="252" y="282" width="136" height="12" rx="5" fill="#0e1413"/>`;
      out += `<ellipse cx="320" cy="150" rx="220" ry="140" fill="url(#${P}g)" opacity="0.38"/>`;
      out += figure(392, 278, 0.82, m.figure * 0.85, '#030505', mood === 'panique', true);
      break;
    }
    case 'cage': {
      // Cage d'ascenseur / grille métallique.
      out += `<rect x="198" y="98" width="244" height="176" fill="#0b1014" stroke="#49535e" stroke-width="4"/>`;
      for (let i = 0; i < 9; i++) out += `<line x1="${212 + i * 27}" y1="100" x2="${212 + i * 27}" y2="272" stroke="#3a444d" stroke-width="5"/>`;
      for (let j = 0; j < 4; j++) out += `<line x1="200" y1="${120 + j * 42}" x2="440" y2="${120 + j * 42}" stroke="#2b333a" stroke-width="4"/>`;
      out += `<rect x="298" y="100" width="44" height="176" fill="#070b0e" opacity="0.65"/>`;
      out += `<rect x="292" y="84" width="56" height="14" rx="3" fill="#131a20" stroke="#55616d"/><text x="306" y="94" font-family="monospace" font-size="9" fill="${m.accent}">-1</text>`;
      // Câbles et poulie.
      out += `<line x1="288" y1="0" x2="288" y2="84" stroke="#2b343c" stroke-width="3"/><line x1="352" y1="0" x2="352" y2="84" stroke="#2b343c" stroke-width="3"/><circle cx="320" cy="42" r="18" fill="#0c1115" stroke="#48535e" stroke-width="3"/>`;
      out += figure(320, 268, 0.95, Math.min(1, m.figure + 0.25), '#020304', mood === 'panique', true);
      out += `<rect x="0" y="326" width="640" height="34" fill="#070a0c" opacity="0.8"/>`;
      break;
    }
    case 'toit': {
      // Ciel, lune, skyline, antennes, parapet.
      out += `<rect x="0" y="0" width="640" height="210" fill="#0b1520"/>`;
      out += `<circle cx="486" cy="74" r="42" fill="url(#${P}g2)" opacity="0.7"/><circle cx="486" cy="74" r="20" fill="#e9e5cf" opacity="0.85"/>`;
      for (let i = 0; i < 22; i++) out += `<circle cx="${r() * 640}" cy="${r() * 120}" r="${0.6 + r() * 1.1}" fill="#fff" opacity="${0.15 + r() * 0.5}"/>`;
      // Skyline.
      let x = 0;
      while (x < 640) {
        const w = 22 + r() * 34, h = 26 + r() * 84;
        out += `<rect x="${x.toFixed(0)}" y="${(230 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${(h + 130).toFixed(0)}" fill="#070c11"/>`;
        for (let wy = 238 - h + 10; wy < 230; wy += 12) for (let wx = x + 5; wx < x + w - 5; wx += 9) if (r() > 0.72) out += `<rect x="${wx.toFixed(0)}" y="${wy.toFixed(0)}" width="4" height="5" fill="${m.accent}" opacity="${0.35 + r() * 0.45}"/>`;
        x += w + 3;
      }
      // Parapet et sol du toit.
      out += `<polygon points="150,270 490,270 640,360 0,360" fill="#182428"/>`;
      out += `<rect x="150" y="232" width="340" height="42" fill="#0c1418" stroke="#3b4a50" stroke-width="2"/><rect x="142" y="224" width="356" height="12" fill="#1d2b30"/>`;
      // Antenne et château d'eau.
      out += `<line x1="530" y1="150" x2="530" y2="300" stroke="#05080a" stroke-width="5"/><path d="M500 160 L560 160 M510 184 L550 184 M516 206 L544 206" stroke="#05080a" stroke-width="3"/>`;
      out += `<rect x="70" y="176" width="66" height="100" rx="4" fill="#0a1013"/><polygon points="64,176 76,152 130,152 142,176" fill="#070c0f"/>`;
      out += figure(308, 272, 0.9, Math.min(1, m.figure + 0.15), '#030506', mood === 'panique', true);
      out += dust(r, 24, '#dfe9ef');
      break;
    }
    default:
      out += figure(320, 276, 1, m.figure, '#040607');
  }

  // Ambiance : voile coloré, lignes de tension, vignette, grain.
  if (mood === 'tendu') {
    out += `<rect x="0" y="0" width="640" height="360" fill="#ff7a3c" opacity="0.05"/>`;
    out += `<path d="M0 300 Q160 288 320 296 T640 286" stroke="#ffb07a" stroke-opacity="0.12" fill="none"/>`;
  } else if (mood === 'panique') {
    out += `<rect x="0" y="0" width="640" height="360" fill="#ff2e2e" opacity="0.09"/>`;
    out += `<path d="M0 76 L640 52 M0 268 L640 292" stroke="#ff6a58" stroke-opacity="0.28" stroke-width="2" stroke-dasharray="20 9 5 9"/>`;
    out += `<rect x="0" y="0" width="640" height="360" fill="none" stroke="#ff4a3a" stroke-opacity="0.35" stroke-width="18"/>`;
    out += `<ellipse cx="320" cy="180" rx="250" ry="154" fill="none" stroke="#ff5646" stroke-opacity="0.18" stroke-width="2" stroke-dasharray="4 8"/>`;
  }
  out += `<rect x="0" y="0" width="640" height="360" fill="url(#${P}v)"/>`;
  out += `<rect x="0" y="0" width="640" height="360" filter="url(#${P}n)" opacity="0.55"/>`;
  // Foreground dark framing (coins).
  out += `<path d="M0 0 H92 Q24 30 0 96 Z M640 0 H548 Q616 30 640 96 Z" fill="#020405" opacity="0.75"/>`;
  out += `<g transform="rotate(${moodTilt} 320 180) translate(${moodTilt ? -moodTilt * 2 : 0} ${moodTilt ? -moodTilt : 0})"><rect x="0" y="0" width="640" height="360" fill="none"/></g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360" role="img" aria-label="${esc(`${room} — ${mood}`)}" data-art="room" data-room-art="${room}" data-mood="${mood}">
<title>${esc(`THE LAST CALL — ${room} (${mood})`)}</title>
${defs(P, m, pal, seed)}
${out}
</svg>
`;
}

/* ─────────────────────────── Documents illustrés ─────────────────────────── */
function scribbleLines(r, x, y, w, rows, gap, color, opacity = 0.7, size = 8) {
  let out = '';
  for (let i = 0; i < rows; i++) {
    let cx = x;
    const yy = y + i * gap;
    let d = `M${cx} ${yy}`;
    const end = x + w * (0.62 + r() * 0.38);
    while (cx < end) {
      const step = 4 + r() * 7;
      d += ` q${(step / 2).toFixed(1)} ${(r() * 6 - 3).toFixed(1)} ${step.toFixed(1)} ${(r() * 2 - 1).toFixed(1)}`;
      cx += step;
      if (r() > 0.86) {
        d += ` m${(-r() * 4).toFixed(1)} ${(gap * 0.9).toFixed(1)} l3 0 m-1.5 -${gap} `;
        cx += 4;
      }
    }
    out += `<path d="${d}" stroke="${color}" stroke-width="${size / 8}" fill="none" stroke-linecap="round" opacity="${opacity}"/>`;
  }
  return out;
}
function paperBg(prefix, w, h, base = '#e8dcc3') {
  return `<defs>
<linearGradient id="${prefix}pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${base}"/><stop offset="0.5" stop-color="#d9c9aa"/><stop offset="1" stop-color="#c3b08d"/></linearGradient>
<radialGradient id="${prefix}st" cx="72%" cy="80%" r="26%"><stop offset="0" stop-color="#6b4a2a" stop-opacity="0.32"/><stop offset="1" stop-color="#6b4a2a" stop-opacity="0"/></radialGradient>
<filter id="${prefix}gr"><feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="7" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncA type="linear" slope="0.12"/></feComponentTransfer><feComposite operator="in" in2="SourceGraphic"/></filter>
</defs>
<rect x="0" y="0" width="${w}" height="${h}" fill="#0b1012"/>
<rect x="20" y="18" width="${w - 40}" height="${h - 38}" rx="3" fill="url(#${prefix}pg)" stroke="#8f7d5f"/>
<rect x="20" y="18" width="${w - 40}" height="${h - 38}" rx="3" fill="url(#${prefix}st)"/>`;
}
function tape(x, y, w, rot = -8) {
  return `<rect x="${x}" y="${y}" width="${w}" height="18" fill="#d8c79c" opacity="0.62" transform="rotate(${rot} ${x + w / 2} ${y + 9})"/>`;
}
function stamp(prefix, x, y, text, color = '#9c2b24') {
  return `<g transform="rotate(-9 ${x} ${y})"><rect x="${x - 78}" y="${y - 22}" width="156" height="40" rx="4" fill="none" stroke="${color}" stroke-width="3" opacity="0.82"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="17" letter-spacing="2" fill="${color}" opacity="0.82">${esc(text)}</text></g>`;
}

function docSvg(id) {
  const W = 420, H = 560, P = `d-${id}-`;
  const r = rng(hash(`doc|${id}|v53`));
  let out = '';
  if (id === 'dossier_voss') {
    out += paperBg(P, W, H, '#e6d8bc');
    out += `<text x="44" y="58" font-family="Georgia,serif" font-size="17" fill="#2a231b" letter-spacing="1">DOSSIER — I. VOSS</text>`;
    out += `<line x1="44" y1="68" x2="376" y2="68" stroke="#6b5a41" stroke-width="1.5"/>`;
    out += `<rect x="300" y="84" width="78" height="86" fill="#233036" stroke="#c8b998" stroke-width="4"/><rect x="308" y="92" width="62" height="70" fill="#3e5057"/>`;
    out += `<path d="M316 150 Q330 120 338 132 Q348 104 362 134" stroke="#0d1518" stroke-width="4" fill="none"/>`;
    out += scribbleLines(r, 44, 96, 236, 11, 23, '#2f2a43', 0.78, 9);
    out += `<path d="M56 132 Q140 122 214 136" stroke="#9c2b24" stroke-width="2" fill="none" opacity="0.65"/>`;
    out += `<path d="M44 438 q42 -30 92 -2 t86 6" stroke="#24324f" stroke-width="2.4" fill="none" opacity="0.8"/><path d="M58 462 q64 -12 126 4" stroke="#24324f" stroke-width="1.8" fill="none" opacity="0.7"/>`;
    out += `<circle cx="340" cy="446" r="26" fill="none" stroke="#9c2b24" stroke-width="2" opacity="0.5"/><text x="340" y="452" text-anchor="middle" font-family="Georgia,serif" font-size="11" fill="#9c2b24" opacity="0.75">VOSS</text>`;
    out += stamp(P, 292, 480, 'CONFIDENTIEL');
    out += `<path d="M366 66 V132 Q366 142 352 142 Q338 142 338 132 V66" stroke="#6e6a5e" stroke-width="3" fill="none"/>`;
    out += tape(48, 28, 76, -11) + tape(304, 526, 70, 8);
    out += `<rect x="20" y="18" width="${W - 40}" height="${H - 38}" rx="3" filter="url(#${P}gr)" opacity="0.5"/>`;
  } else if (id === 'carnet_ilya') {
    out += `<rect x="0" y="0" width="${W}" height="${H}" fill="#10161a"/>`;
    out += `<rect x="22" y="26" width="${W - 44}" height="${H - 54}" rx="6" fill="#1d2b2a"/>`;
    out += `<rect x="34" y="38" width="168" height="${H - 78}" fill="#e7dfc6"/><rect x="210" y="38" width="176" height="${H - 78}" fill="#ded5ba"/>`;
    out += `<line x1="118" y1="38" x2="118" y2="${H - 40}" stroke="#8e8268" stroke-width="2" opacity="0.5"/>`;
    for (let i = 0; i < 8; i++) out += `<circle cx="${118 + (i % 2 ? 26 : -26)}" cy="${58 + Math.floor(i / 2) * 64}" r="7" fill="none" stroke="#7d7a70" stroke-width="3"/>`;
    for (let y = 64; y < H - 56; y += 21) {
      out += `<line x1="44" y1="${y}" x2="192" y2="${y}" stroke="#7e98a0" stroke-opacity="0.35"/><line x1="220" y1="${y}" x2="376" y2="${y}" stroke="#7e98a0" stroke-opacity="0.35"/>`;
    }
    out += scribbleLines(r, 46, 82, 138, 12, 21, '#1c2a45', 0.82, 8);
    out += scribbleLines(r, 222, 82, 142, 6, 21, '#1c2a45', 0.8, 8);
    // Croquis : maison + bande.
    out += `<g stroke="#1c2a45" stroke-width="2" fill="none" opacity="0.8"><path d="M238 318 L288 280 L338 318 V390 H238 Z"/><rect x="274" y="346" width="28" height="44"/><circle cx="342" cy="300" r="13"/><path d="M328 300 H356"/></g>`;
    out += scribbleLines(r, 222, 412, 138, 5, 20, '#1c2a45', 0.75, 7);
    out += `<rect x="250" y="220" width="112" height="26" rx="10" fill="#b89d63" opacity="0.55"/>`;
    out += `<path d="M52 500 q40 -18 88 0" stroke="#7a2b26" stroke-width="2" fill="none"/><text x="52" y="524" font-family="Georgia,serif" font-size="11" fill="#4c4335" opacity="0.8">I. V. — 2011</text>`;
  } else if (id === 'rh_nora') {
    out += `<rect x="0" y="0" width="${W}" height="${H}" fill="#0d1316"/>`;
    out += `<rect x="40" y="46" width="${W - 80}" height="404" fill="#d7d1c2" transform="rotate(-2 210 248)"/>`;
    out += `<g transform="rotate(-2 210 248)"><rect x="56" y="62" width="${W - 112}" height="336" fill="#253238"/>`;
    out += `<rect x="56" y="62" width="${W - 112}" height="336" fill="url(#${P}gl)"/>`;
    out += `<defs><radialGradient id="${P}gl" cx="50%" cy="30%" r="70%"><stop offset="0" stop-color="#9fd7cf" stop-opacity="0.35"/><stop offset="1" stop-color="#061012" stop-opacity="0.65"/></radialGradient></defs>`;
    // Portrait : silhouette de femme, chemise de travail, badge.
    out += `<ellipse cx="212" cy="160" rx="46" ry="56" fill="#131b1f"/><path d="M164 150 Q162 100 212 96 Q264 98 262 154 Q250 122 212 124 Q176 126 164 150 Z" fill="#0b1114"/>`;
    out += `<path d="M142 398 Q150 262 212 248 Q278 262 290 398 Z" fill="#16242b"/><path d="M198 250 L212 286 L228 250" stroke="#c9d8d5" stroke-width="5" fill="none" opacity="0.65"/>`;
    out += `<rect x="236" y="300" width="34" height="22" rx="2" fill="#d9d5c8"/><text x="253" y="314" text-anchor="middle" font-family="monospace" font-size="7" fill="#223036">N. V.</text>`;
    out += `<rect x="70" y="76" width="${W - 140}" height="8" fill="#8fd8d2" opacity="0.3"/>`;
    out += `<text x="378" y="388" text-anchor="end" font-family="monospace" font-size="12" fill="#ffb86b" opacity="0.9">14 03 2011  03:12</text></g>`;
    out += `<text x="52" y="494" font-family="Georgia,serif" font-style="italic" font-size="15" fill="#d9d0bd">Nora Vasseur — poste 04, nuit de l’incendie</text>`;
    out += `<text x="52" y="518" font-family="monospace" font-size="10" fill="#8fa4a8">SERVICE RH — SUTURE TÉLÉCOMS — PHOTO D’IDENTITÉ</text>`;
    out += tape(54, 34, 92, -10) + tape(288, 430, 84, 7);
  } else if (id === 'lettre_leo') {
    out += `<rect x="0" y="0" width="${W}" height="${H}" fill="#121313"/>`;
    out += `<rect x="34" y="30" width="${W - 68}" height="${H - 60}" rx="4" fill="#2a251e"/>`;
    out += `<rect x="50" y="48" width="${W - 100}" height="${H - 96}" fill="#e9e1cd"/>`;
    out += `<path d="M50 48 L${W - 50} 264 L50 480 Z" fill="#d7ccb2" opacity="0.45"/>`;
    out += `<path d="M${W - 50} 48 L50 264 L${W - 50} 480 Z" fill="#cbbf9f" opacity="0.25"/>`;
    for (let y = 100; y < 440; y += 26) out += `<line x1="72" y1="${y}" x2="${W - 72}" y2="${y}" stroke="#a9b8b5" stroke-opacity="0.3"/>`;
    out += `<text x="72" y="88" font-family="Georgia,serif" font-size="15" fill="#2b3247">Léo,</text>`;
    out += scribbleLines(r, 72, 110, 268, 10, 25, '#232c47', 0.82, 9);
    out += `<path d="M242 412 q24 -34 48 -4 q10 14 -6 18 q-18 2 -12 -18 q10 -28 44 -10" stroke="#232c47" stroke-width="2.4" fill="none" opacity="0.85"/>`;
    out += `<text x="72" y="470" font-family="Georgia,serif" font-size="11" fill="#5a5040" opacity="0.8">SUTURE TÉLÉCOMS — COURRIER INTERNE</text>`;
    out += `<circle cx="196" cy="418" r="5" fill="none" stroke="#8f2f2a" stroke-width="2" opacity="0.6"/>`;
    out += `<rect x="292" y="60" width="58" height="70" fill="#b45a46" opacity="0.55"/><circle cx="321" cy="95" r="18" fill="none" stroke="#f1d8bf" stroke-width="2" opacity="0.55"/>`;
  } else if (id === 'rapport_suture') {
    out += paperBg(P, W, H, '#e2e0d4');
    out += `<text x="44" y="56" font-family="Georgia,serif" font-weight="bold" font-size="15" fill="#1c2b31" letter-spacing="1">SUTURE TÉLÉCOMS</text>`;
    out += `<text x="44" y="74" font-family="monospace" font-size="9" fill="#53646a">CENTRE 911 DE BELLGRAVE — RAPPORT D’INCIDENT</text>`;
    out += `<line x1="44" y1="84" x2="376" y2="84" stroke="#34464d" stroke-width="2"/>`;
    out += `<rect x="44" y="98" width="160" height="22" fill="#d5d2c4" stroke="#7c8a8d"/><text x="52" y="113" font-family="monospace" font-size="9" fill="#34464d">N° 0411-B — NUIT 4</text>`;
    out += `<rect x="216" y="98" width="160" height="22" fill="#d5d2c4" stroke="#7c8a8d"/><text x="224" y="113" font-family="monospace" font-size="9" fill="#34464d">DESTINATAIRE : KESSLER</text>`;
    // Tableau.
    out += `<rect x="44" y="136" width="332" height="28" fill="#2f4148"/><text x="54" y="154" font-family="monospace" font-size="9" fill="#e6edea" letter-spacing="1">HEURE</text><text x="130" y="154" font-family="monospace" font-size="9" fill="#e6edea" letter-spacing="1">APPEL</text><text x="280" y="154" font-family="monospace" font-size="9" fill="#e6edea" letter-spacing="1">STATUT</text>`;
    for (let i = 0; i < 9; i++) {
      const y = 164 + i * 28;
      out += `<rect x="44" y="${y}" width="332" height="28" fill="${i % 2 ? '#d9d7cb' : '#e9e7dc'}" stroke="#9aa5a4" stroke-width="0.8"/>`;
      out += `<text x="54" y="${y + 18}" font-family="monospace" font-size="9" fill="#35454b">${String(23 + Math.floor(i / 3)).padStart(2, '0')}:${String((i * 17) % 60).padStart(2, '0')}</text>`;
      out += `<text x="130" y="${y + 18}" font-family="monospace" font-size="9" fill="#35454b">LIGNE ${i === 4 ? '0' : String(3 + i).padStart(2, '0')}</text>`;
      out += `<text x="280" y="${y + 18}" font-family="monospace" font-size="9" fill="${i === 4 ? '#9c2b24' : '#35454b'}">${i === 4 ? 'INCLASSABLE' : i % 3 === 0 ? 'CLASSÉ' : 'TRAITÉ'}</text>`;
    }
    out += `<path d="M44 452 q60 -32 118 -4 t126 2" stroke="#1e335a" stroke-width="2.2" fill="none" opacity="0.8"/>`;
    out += `<text x="44" y="492" font-family="monospace" font-size="8.5" fill="#586569">CONFORMITÉ DE CONTINUITÉ — AUCUNE SUITE</text>`;
    out += stamp(P, 308, 462, 'CLASSÉ');
    out += tape(46, 30, 70, -9) + tape(300, 520, 70, 6);
  } else {
    // n7_manuel_standard — plan technique.
    out += `<rect x="0" y="0" width="${W}" height="${H}" fill="#0a1a2b"/>`;
    out += `<rect x="26" y="26" width="${W - 52}" height="${H - 52}" fill="#0d2438" stroke="#9fd0ee" stroke-width="2"/>`;
    out += `<defs><pattern id="${P}grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#7fb9dc" stroke-opacity="0.16"/></pattern></defs>`;
    out += `<rect x="26" y="26" width="${W - 52}" height="${H - 52}" fill="url(#${P}grid)"/>`;
    out += `<text x="44" y="56" font-family="monospace" font-size="13" letter-spacing="2" fill="#cfeaff">STANDARD — LIGNE 0</text>`;
    out += `<text x="44" y="74" font-family="monospace" font-size="9" fill="#8fc3e2">PLAN DU BÂTIMENT B — NIVEAU -1 / NUIT BLANCHE</text>`;
    out += `<line x1="44" y1="84" x2="376" y2="84" stroke="#9fd0ee" stroke-width="1.5"/>`;
    // Plan schématique.
    const rooms = [[58, 104, 128, 84, 'ACCUEIL'], [194, 104, 74, 84, 'STANDARD'], [276, 104, 94, 48, 'LOCAL'], [276, 160, 94, 28, 'ARCHIVES'], [58, 196, 128, 54, 'COULOIR'], [194, 196, 176, 54, 'SALLE 04'], [58, 258, 128, 70, 'CAGE'], [194, 258, 176, 70, 'SOUS-SOL']];
    for (const [x, y, w, h, label] of rooms) {
      out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#bfe4fb" stroke-width="2"/>`;
      out += `<text x="${x + 6}" y="${y + 15}" font-family="monospace" font-size="8.5" fill="#bfe4fb">${label}</text>`;
    }
    out += `<path d="M122 188 V196 M230 188 V196 M230 250 V258 M322 152 V160" stroke="#bfe4fb" stroke-width="2"/>`;
    out += `<path d="M58 250 Q120 232 194 250" stroke="#ff8a7a" stroke-width="2" stroke-dasharray="6 4" fill="none"/><circle cx="122" cy="252" r="8" fill="none" stroke="#ff8a7a" stroke-width="2"/><text x="134" y="256" font-family="monospace" font-size="8.5" fill="#ffb3a6">LIGNE 0</text>`;
    out += `<circle cx="230" cy="222" r="5" fill="#ffd08a"/><text x="240" y="226" font-family="monospace" font-size="8.5" fill="#ffd08a">POSTE 04</text>`;
    // Cartouche.
    out += `<rect x="44" y="352" width="330" height="164" fill="#0a1c2d" stroke="#9fd0ee"/>`;
    out += `<line x1="44" y1="394" x2="374" y2="394" stroke="#7fb9dc"/><line x1="44" y1="446" x2="374" y2="446" stroke="#7fb9dc"/><line x1="230" y1="352" x2="230" y2="516" stroke="#7fb9dc"/>`;
    out += `<text x="54" y="378" font-family="monospace" font-size="9" fill="#cfeaff">SUTURE TÉLÉCOMS — SERVICE CONTINUITÉ</text>`;
    out += `<text x="54" y="422" font-family="monospace" font-size="8.5" fill="#9fd0ee">DESSINÉ PAR : N. VASSEUR</text><text x="54" y="438" font-family="monospace" font-size="8.5" fill="#9fd0ee">VÉRIFIÉ : I. VOSS</text>`;
    out += `<text x="240" y="422" font-family="monospace" font-size="8.5" fill="#9fd0ee">PLAN N° 7 — RÉV. 0</text><text x="240" y="438" font-family="monospace" font-size="8.5" fill="#9fd0ee">14.03.2011</text>`;
    out += `<text x="54" y="474" font-family="monospace" font-size="8.5" fill="#ffb3a6">NE JAMAIS LAISSER LA LIGNE 0 SANS RÉPONSE.</text>`;
    out += `<text x="54" y="494" font-family="monospace" font-size="8.5" fill="#8fc3e2">LE STANDARD RESTE ALLUMÉ JUSQU’AU MATIN.</text>`;
    out += `<circle cx="322" cy="474" r="24" fill="none" stroke="#ff8a7a" stroke-width="2" opacity="0.8"/><text x="322" y="478" text-anchor="middle" font-family="monospace" font-size="9" fill="#ff8a7a">N° 7</text>`;
    out += `<circle cx="330" cy="70" r="46" fill="#9fd0ee" fill-opacity="0.05"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 560" width="420" height="560" role="img" aria-label="Document illustré — ${esc(id)}" data-art="doc" data-doc-art="${esc(id)}">
<title>${esc(`THE LAST CALL — document ${id}`)}</title>
${out}
</svg>
`;
}

let total = 0;
const sizes = [];
for (const room of ROOMS) {
  for (const mood of MOODS) {
    const file = join(ROOMS_DIR, `${room}-${mood}.svg`);
    const svg = roomSvg(room, mood);
    writeFileSync(file, svg, 'utf8');
    total += Buffer.byteLength(svg);
    sizes.push([`${room}-${mood}`, Buffer.byteLength(svg)]);
  }
}
const DOC_IDS = ['dossier_voss', 'carnet_ilya', 'rh_nora', 'lettre_leo', 'rapport_suture', 'n7_manuel_standard'];
for (const id of DOC_IDS) {
  const file = join(DOCS_DIR, `${id}.svg`);
  const svg = docSvg(id);
  writeFileSync(file, svg, 'utf8');
  total += Buffer.byteLength(svg);
  sizes.push([id, Buffer.byteLength(svg)]);
}
const max = sizes.reduce((a, b) => (b[1] > a[1] ? b : a));
console.log(`[v5.3 art] ${ROOMS.length * MOODS.length} pièces + ${DOC_IDS.length} documents = ${sizes.length} SVG, ${(total / 1024).toFixed(1)} Ko au total, plus gros ${max[0]} ${(max[1] / 1024).toFixed(1)} Ko`);
const roomFiles = readdirSync(ROOMS_DIR).filter((f) => f.endsWith('.svg'));
const docFiles = readdirSync(DOCS_DIR).filter((f) => f.endsWith('.svg'));
console.log(`[v5.3 art] vérification : ${roomFiles.length} fichiers rooms, ${docFiles.length} fichiers docs`);
