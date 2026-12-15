/** Pollen tokens, symbols and small UI icons for Honeycomb. */
import * as THREE from 'three';
import type { Color } from './rules';

export const POLLEN = [
  { name: 'Sun', color: '#f5c63c', deep: '#d99a12', symbol: 'sun' },
  { name: 'Rose', color: '#f28daa', deep: '#d45f83', symbol: 'heart' },
  { name: 'Sky', color: '#7fb4e6', deep: '#4f86c2', symbol: 'drop' },
  { name: 'Wax', color: '#cbb89a', deep: '#9c8766', symbol: 'wax' },
] as const;

/** Symbol path drawn in a 100×100 box (used for both canvas textures and inline SVG). */
const SYMBOL_SVG: Record<string, string> = {
  sun: '<circle cx="50" cy="50" r="17"/><g stroke-width="9" stroke-linecap="round"><path d="M50 12v12M50 76v12M12 50h12M76 50h12M23 23l8 8M69 69l8 8M77 23l-8 8M31 69l-8 8"/></g>',
  heart: '<path d="M50 84C20 62 12 46 18 32c6-14 26-16 32 0 6-16 26-14 32 0 6 14-2 30-32 52z"/>',
  drop: '<path d="M50 12C40 32 24 48 24 62a26 26 0 0 0 52 0C76 48 60 32 50 12z"/>',
  wax: '<path d="M50 16 80 33v34L50 84 20 67V33z" fill="none" stroke-width="10" stroke-linejoin="round"/>',
};

export function pollenSvg(c: Color, size = 28): string {
  const p = POLLEN[c];
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-label="${p.name} pollen"><circle cx="50" cy="50" r="46" fill="${p.color}" stroke="${p.deep}" stroke-width="5"/><g fill="#fffaf0" stroke="#fffaf0" transform="translate(50 50) scale(0.62) translate(-50 -50)">${SYMBOL_SVG[p.symbol]}</g></svg>`;
}

const texCache = new Map<number, THREE.CanvasTexture>();
function symbolTexture(c: Color): THREE.CanvasTexture {
  let t = texCache.get(c);
  if (t) return t;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d')!;
  g.translate(64, 64); g.scale(1.28 * 0.62, 1.28 * 0.62); g.translate(-50, -50);
  g.fillStyle = g.strokeStyle = '#fffaf0';
  const sym = POLLEN[c].symbol;
  if (sym === 'wax') {
    g.lineWidth = 10; g.lineJoin = 'round';
    g.stroke(new Path2D('M50 16 80 33v34L50 84 20 67V33z'));
  } else if (sym === 'sun') {
    g.beginPath(); g.arc(50, 50, 17, 0, Math.PI * 2); g.fill();
    g.lineWidth = 9; g.lineCap = 'round';
    for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; g.beginPath(); g.moveTo(50 + Math.cos(a) * 27, 50 + Math.sin(a) * 27); g.lineTo(50 + Math.cos(a) * 38, 50 + Math.sin(a) * 38); g.stroke(); }
  } else {
    g.fill(new Path2D(sym === 'heart' ? 'M50 84C20 62 12 46 18 32c6-14 26-16 32 0 6-16 26-14 32 0 6 14-2 30-32 52z' : 'M50 12C40 32 24 48 24 62a26 26 0 0 0 52 0C76 48 60 32 50 12z'));
  }
  t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(c, t);
  return t;
}

const ballGeo = new THREE.SphereGeometry(0.42, 20, 14);
const decalGeo = new THREE.CircleGeometry(0.3, 24);
const ballMats = POLLEN.map((p) => new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.55, emissive: new THREE.Color(p.color), emissiveIntensity: 0.18 }));

const waxGeo = new THREE.IcosahedronGeometry(0.42, 1);
const waxMat = new THREE.MeshStandardMaterial({ color: '#cbb89a', roughness: 0.9, flatShading: true });

/** A fuzzy pollen ball (or a lumpy wax block) facing +z with its symbol on the front. */
export function buildToken(c: Color): THREE.Group {
  const g = new THREE.Group();
  if (c === 3) {
    const lump = new THREE.Mesh(waxGeo, waxMat);
    lump.scale.set(1, 0.9, 0.62); lump.rotation.z = 0.3; lump.castShadow = true;
    g.add(lump);
    const d = new THREE.Mesh(decalGeo, new THREE.MeshBasicMaterial({ map: symbolTexture(c), transparent: true, depthWrite: false, opacity: 0.85 }));
    d.position.z = 0.28; g.add(d);
    g.userData.color = c;
    return g;
  }
  const ball = new THREE.Mesh(ballGeo, ballMats[c]);
  ball.scale.set(1, 1, 0.7);
  ball.castShadow = true;
  g.add(ball);
  const decal = new THREE.Mesh(decalGeo, new THREE.MeshBasicMaterial({ map: symbolTexture(c), transparent: true, depthWrite: false }));
  decal.position.z = 0.3;
  g.add(decal);
  g.userData.color = c;
  return g;
}
