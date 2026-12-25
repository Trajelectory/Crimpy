// Dessins des connecteurs. Tout est généré : un nouveau type n'a besoin que d'un style et d'une couleur.
import { COULEURS as COL } from "./etat.js";
const U = 22;
export const shade = (h, f) =>
  "#" +
  [1, 3, 5]
    .map((i) => {
      let v = parseInt(h.substr(i, 2), 16);
      v = f < 0 ? v * (1 + f) : v + (255 - v) * f;
      return Math.round(v).toString(16).padStart(2, "0");
    })
    .join("");
export const lum = (h) => [1, 3, 5].reduce((s, i, j) => s + parseInt(h.substr(i, 2), 16) * [0.3, 0.59, 0.11][j], 0);
export const inkOn = (h) => (lum(h) > 140 ? "#16191c" : "#fff");
export function positions(t, n) {
  // position des broches, face
  const cols = Math.ceil(n / t.rangees),
    o = [];
  for (let i = 0; i < n; i++) {
    let c, r;
    if (t.style === "db9") {
      r = i < 5 ? 0 : 1;
      c = r ? i - 4.5 : i;
    } else if (t.rangees === 1) {
      r = 0;
      c = i;
    } else if (t.zigzag) {
      r = i % 2;
      c = i >> 1;
    } else {
      r = i < cols ? 0 : 1;
      c = i % cols;
    }
    o.push([c, r]);
  }
  return { cols, o };
}
function geo(t, n) {
  const { cols, o } = positions(t, n),
    m = t.style === "xt" ? 12 : t.style === "db9" ? 18 : t.style === "bor" ? 2 : t.style === "idc" ? 14 : 5,
    u = t.style === "xt" ? 30 : t.style === "jack" ? 40 : U;
  const H =
    t.style === "jack"
      ? 44
      : t.style === "xt"
        ? 34
        : t.style === "bor"
          ? 42
          : t.style === "dup"
            ? t.rangees * U
            : t.rangees === 2
              ? t.rangees * U + 8
              : t.pas >= 3.9
                ? 36
                : t.pas <= 1.25
                  ? 24
                  : 30;
  const W = t.style === "jack" ? 44 : cols * u + 2 * m;
  const P =
    t.style === "jack"
      ? [
          [22, 22],
          [22, 38],
        ]
      : o.map(([c, r]) => [m + u * (c + 0.5), t.style === "bor" ? 31 : t.rangees === 2 ? H / 2 + ((r ? 1 : -1) * U) / 2 : H / 2]);
  return { W, H, P, cols };
}
function outline(t, W, H) {
  if (t.style === "xt") return `M0 0H${W - 10}L${W} 9V${H - 9}L${W - 10} ${H}H0Z`;
  if (t.style === "db9")
    return `M8 0H${W - 8}Q${W} 0 ${W - 2} 8L${W - 9} ${H - 7}Q${W - 11} ${H} ${W - 18} ${H}H18Q11 ${H} 9 ${H - 7}L2 8Q0 0 8 0Z`;
  if (t.style === "jack") return `M0 22a22 22 0 1 0 44 0a22 22 0 1 0 -44 0Z`;
  return `M0 0H${W}V${H}H0Z`;
}
function front(t, n, g) {
  const { W, H, P } = g,
    e = shade(t.couleur, -0.35),
    dk = lum(t.couleur) < 90,
    hole = dk ? "#0c0d0e" : "#4a4a46",
    me = "#c9a552";
  let s = "";
  if (t.style === "nu") return "";
  s += `<path d="${outline(t, W, H)}" fill="${t.couleur}" stroke="${dk ? "#6c7278" : e}" stroke-width="1"/>`;
  if (t.nervures) s += [0.25, 0.75].map((f) => `<path d="M${W * f - 4} 0v-4h8v4" fill="${t.couleur}" stroke="${e}"/>`).join("");
  if (t.verrou)
    s += `<rect x="${W / 2 - Math.min(W * 0.3, 24)}" y="-5" width="${Math.min(W * 0.6, 48)}" height="9" rx="1.5" fill="${shade(t.couleur, dk ? 0.18 : -0.08)}" stroke="${dk ? "#6c7278" : e}"/>`;
  if (t.style === "idc")
    s += `<rect x="${W / 2 - 8}" y="-4" width="16" height="7" fill="${shade(t.couleur, 0.15)}" stroke="#6c7278"/><rect x="4" y="5" width="${W - 8}" height="${H - 10}" fill="${shade(t.couleur, -0.3)}"/>`;
  if (t.style === "db9")
    s += `<path d="${outline(t, W, H)}" fill="#c3c9ce" stroke="#737a80"/><g transform="translate(${W * 0.05} ${H * 0.09}) scale(.9 .82)"><path d="${outline(t, W, H)}" fill="${t.couleur}"/></g>`;
  if (t.style === "bor")
    s += P.map(
      ([x], i) =>
        `${i ? `<path d="M${x - U / 2} 0V${H}" stroke="${e}"/>` : ""}<circle cx="${x}" cy="11" r="7" fill="#cfd4d8" stroke="#6f767c"/><path d="M${x - 4.5} 14.5L${x + 4.5} 7.5" stroke="#5a6167" stroke-width="2"/>`,
    ).join("");
  if (t.style === "jack")
    return (
      s +
      `<circle cx="22" cy="22" r="13" fill="#0c0d0e" stroke="#8c9399" stroke-width="2"/><circle cx="22" cy="22" r="4" fill="${me}"/>`
    );
  s += P.map(([x, y], i) => {
    if (t.style === "xt")
      return `<circle cx="${x}" cy="${y}" r="9" fill="${shade(t.couleur, -0.3)}"/><circle cx="${x}" cy="${y}" r="6.5" fill="${me}" stroke="#8a6d25"/><circle cx="${x}" cy="${y}" r="3" fill="#5f4a18"/>`;
    if (t.style === "db9") return `<circle cx="${x}" cy="${y}" r="3.6" fill="${me}" stroke="#1d2c45"/>`;
    if (t.style === "bor")
      return `<rect x="${x - 7}" y="24" width="14" height="13" rx="1" fill="#10331f"/><rect x="${x - 5}" y="33" width="10" height="3" fill="#cfd4d8"/>`;
    if (t.style === "mf") {
      const b = i % 3 === 1 ? 0 : 4;
      return `<path d="M${x - 8 + b} ${y - 8}H${x + 8 - b}L${x + 8} ${y - 8 + b}V${y + 8}H${x - 8}V${y - 8 + b}Z" fill="${hole}"/><circle cx="${x}" cy="${y}" r="3.6" fill="${me}"/>`;
    }
    if (t.style === "dup")
      return `<rect x="${x - U / 2}" y="${y - U / 2}" width="${U}" height="${U}" fill="none" stroke="#5a6066" stroke-width=".8"/><rect x="${x - 6}" y="${y - 6}" width="12" height="12" fill="#0c0d0e"/><rect x="${x - 3.5}" y="${y - 3.5}" width="7" height="7" fill="${me}"/>`;
    if (t.style === "idc")
      return `<rect x="${x - 4}" y="${y - 4}" width="8" height="8" fill="#0c0d0e"/><rect x="${x - 2.4}" y="${y - 2.4}" width="4.8" height="4.8" fill="${me}"/>`;
    const h = H * 0.5;
    return `<rect x="${x - 6.5}" y="${y - h / 2}" width="13" height="${h}" rx="1" fill="${hole}"/><rect x="${x - 3.5}" y="${y - h / 2 + 3}" width="7" height="${h - 6}" fill="#c5cacf"/>`;
  }).join("");
  return s;
}
const COULEURS_ILLU = ["RD", "BK", "YE", "GN", "BU", "WH", "OG", "VT", "GY", "BN"];
export function iso(t, n) {
  if (t.style === "epi") return isoEpissure(); // vue 3/4 avec les fils
  const g = geo(t, n),
    { W, H, P } = g,
    d = t.style === "xt" || t.style === "mf" ? 20 : 15,
    wh = 34,
    cx = W / 2 + d;
  let s = "";
  P.forEach(([x], i) => {
    const k =
        t.style === "idc"
          ? i % 10
            ? "GY"
            : "RD"
          : t.style === "xt" || t.style === "jack"
            ? ["RD", "BK"][i]
            : COULEURS_ILLU[i % 10],
      X = x + d + (t.rangees === 2 && t.style !== "db9" ? (positions(t, n).o[i][1] ? 5 : -3) : 0),
      ex = cx + (X - cx) * 0.7 + 16,
      b = t.style === "nu" ? H : -d + 6,
      p = `M${X} ${b}C${X} ${-d - 14} ${ex} ${-d - 12} ${ex} ${-d - wh}`,
      w = t.style === "xt" ? 9 : t.style === "idc" ? 5 : 5.5;
    s += `<path d="${p}" fill="none" stroke="${shade(COL[k][1], -0.4)}" stroke-width="${w + 1.4}"/><path d="${p}" fill="none" stroke="${COL[k][1]}" stroke-width="${w}"/>`;
    if (t.style === "nu") s += `<path d="M${X} ${H - 1}v14" stroke="#c98b4e" stroke-width="3.6"/>`;
  });
  if (t.style !== "nu") {
    const o = outline(t, W, H);
    if (o.endsWith(`V${H}H0Z`) && t.style !== "xt") {
      const e = shade(t.couleur, -0.4);
      s += `<path d="M0 0L${d} ${-d}H${W + d}L${W} 0Z" fill="${shade(t.couleur, lum(t.couleur) < 90 ? 0.22 : -0.07)}" stroke="${e}" stroke-width=".8"/><path d="M${W} 0L${W + d} ${-d}V${H - d}L${W} ${H}Z" fill="${shade(t.couleur, -0.24)}" stroke="${e}" stroke-width=".8"/>`;
    } else
      for (let k = d; k > 0; k -= 0.8)
        s += `<path d="${o}" transform="translate(${k} ${-k})" fill="${shade(t.style === "db9" ? "#9aa1a7" : t.couleur, -0.22)}"/>`;
    s += front(t, n, g);
  }
  const x0 = -10,
    y0 = -d - wh - 2,
    w = W + d + 30,
    h = H + d + wh + (t.style === "nu" ? 18 : 8);
  return `<svg viewBox="${x0} ${y0} ${w} ${h}" aria-hidden="true">${s}</svg>`;
}

const isoEpissure = () =>
  `<svg viewBox="0 0 130 90" aria-hidden="true">${[
    ["RD", "M4 45H60"],
    ["RD", "M66 45C92 45 88 20 126 18"],
    ["RD", "M66 45H126"],
    ["RD", "M66 45C92 45 88 70 126 72"],
  ]
    .map(
      ([c, d]) =>
        `<path d="${d}" fill="none" stroke="${shade(COL[c][1], -0.4)}" stroke-width="8"/><path d="${d}" fill="none" stroke="${COL[c][1]}" stroke-width="6.4"/>`,
    )
    .join(
      "",
    )}<rect x="38" y="35" width="42" height="20" rx="7" fill="#2a2d31" stroke="#777e85"/><path d="M44 40H74" stroke="#5c636a" stroke-width="2"/></svg>`;
// Face numérotée. t.p1 donne le coin de la broche 1 vu côté fils : hg, hd, bg ou bd.
export function face(t, n, coteContact) {
  if (t.style === "nu" || t.style === "epi") return "";
  const g = geo(t, n),
    { W, H, P } = g;
  const num =
    t.style === "jack"
      ? ""
      : P.map(([x0, y0], i) => {
          let x = t.p1[1] === "d" ? W - x0 : x0;
          const y = t.rangees === 2 && t.p1[0] === "b" ? H - y0 : y0;
          if (coteContact) x = W - x;
          const enHaut = t.rangees === 2 && y < H / 2;
          return `<text x="${x}" y="${enHaut ? -9 : H + 15}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--ink)">${t.style === "xt" ? ["+", "−"][i] : i + 1}</text>`;
        }).join("");
  return `<svg viewBox="-10 -24 ${W + 20} ${H + 46}" role="img" aria-label="Face du connecteur, ${n} broches"><g ${coteContact ? `transform="translate(${W} 0) scale(-1 1)"` : ""}>${front(t, n, g)}</g>${num}</svg>`;
}
