// Dessins des connecteurs. Tout est généré : un nouveau type n'a besoin que d'un style et d'une couleur.
import { COULEURS as COL } from "./etat.js";
import { tr } from "./langue.js";
import { FORMES, FICHES, contacts } from "./formes.js";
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
function front(t, n, g, genre) {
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
  if (t.style === "jack" && genre === "M")
    return s + `<circle cx="22" cy="22" r="12" fill="#c3c9ce" stroke="#737a80"/><circle cx="22" cy="22" r="5" fill="#0c0d0e" stroke="${me}" stroke-width="2"/>`;
  if (t.style === "jack")
    return (
      s +
      `<circle cx="22" cy="22" r="13" fill="#0c0d0e" stroke="#8c9399" stroke-width="2"/><circle cx="22" cy="22" r="4" fill="${me}"/>`
    );
  const collerette = genre === "M" && t.genres && /^(jst|mf|idc|xt)$/.test(t.style);
  if (collerette)
    // Mâle : une cuvette, avec les broches au fond
    return (
      s +
      `<path d="${outline(t, W, H)}" transform="translate(${W * 0.04} ${H * 0.1}) scale(.92 .8)" fill="${shade(t.couleur, dk ? -0.55 : -0.72)}"/>` +
      P.map(([x, y]) =>
        t.style === "xt"
          ? `<circle cx="${x}" cy="${y}" r="6.5" fill="${me}" stroke="#6d541b"/><circle cx="${x - 1.5}" cy="${y - 1.5}" r="2.4" fill="#f0d998"/>`
          : `<rect x="${x - 4}" y="${y - 4}" width="8" height="8" rx="1" fill="${me}" stroke="#6d541b"/><path d="M${x - 2.5} ${y - 2}h5" stroke="#f0d998" stroke-width="1.4"/>`,
      ).join("")
    );
  s += P.map(([x, y], i) => {
    if (t.style === "xt")
      return `<circle cx="${x}" cy="${y}" r="9" fill="${shade(t.couleur, -0.3)}"/><circle cx="${x}" cy="${y}" r="6.5" fill="${me}" stroke="#8a6d25"/><circle cx="${x}" cy="${y}" r="3" fill="#5f4a18"/>`;
    if (t.style === "db9" && genre === "F") return `<circle cx="${x}" cy="${y}" r="4" fill="#0c0d0e" stroke="${me}" stroke-width="1.6"/>`;
    if (t.style === "db9") return `<circle cx="${x}" cy="${y}" r="3.6" fill="${me}" stroke="#1d2c45"/>`;
    if (t.style === "bor")
      return `<rect x="${x - 7}" y="24" width="14" height="13" rx="1" fill="#10331f"/><rect x="${x - 5}" y="33" width="10" height="3" fill="#cfd4d8"/>`;
    if (t.style === "mf") {
      const b = i % 3 === 1 ? 0 : 4;
      return `<path d="M${x - 8 + b} ${y - 8}H${x + 8 - b}L${x + 8} ${y - 8 + b}V${y + 8}H${x - 8}V${y - 8 + b}Z" fill="${hole}"/><circle cx="${x}" cy="${y}" r="3.6" fill="${me}"/>`;
    }
    if (t.style === "dup" && genre === "M")
      return `<rect x="${x - U / 2}" y="${y - U / 2}" width="${U}" height="${U}" fill="none" stroke="#5a6066" stroke-width=".8"/><rect x="${x - 4}" y="${y - 4}" width="8" height="8" rx="1" fill="${shade(me, 0.25)}" stroke="#7d6120"/>`;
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
const cable = (d, e = 11) =>
  `<path d="${d}" fill="none" stroke="#5c636a" stroke-width="${e + 1.6}"/><path d="${d}" fill="none" stroke="#2b2d31" stroke-width="${e}"/>`;
const pile = (d, de, a, coul, pas = 1.6) => {
  let s = "";
  for (let k = de; k > a; k -= pas) s += `<path d="${d}" transform="translate(${k} ${-k})" fill="${coul}"/>`;
  return s;
};
// Un contact vu de face : plein pour un mâle, creux pour une femelle.
function contact(f, x, y, genre, etiquette) {
  const m = genre !== "F",
    fond = m ? "#d9b45c" : "#15171a",
    texte = m ? "#2a1f06" : "#fff",
    long = etiquette.length > 2;
  const forme = f.peigne
    ? `<rect x="${x - 3.5}" y="${y - 11}" width="7" height="24" rx="1" fill="#d9b45c" stroke="#8a6d25" stroke-width=".7"/>`
    : f.plat
      ? `<rect x="${x - (long ? 7.2 : 6.6)}" y="${y - 6.5}" width="${long ? 14.4 : 13.2}" height="13" rx="2" fill="${fond}" stroke="${m ? "#8a6d25" : "#d9b45c"}"/>`
      : `<circle cx="${x}" cy="${y}" r="7.6" fill="${fond}" stroke="${m ? "#8a6d25" : "#d9b45c"}" stroke-width="1.2"/>`;
  return (
    forme +
    (etiquette && !f.peigne
      ? `<text x="${x}" y="${y + 3.2}" text-anchor="middle" font-size="${long ? 7.4 : 9.4}" font-weight="600" fill="${texte}">${etiquette}</text>`
      : "")
  );
}
// genre : M ou F. miroir : vue inversée. Les étiquettes restent toujours lisibles.
function faceForme(t, n, genre, miroir, etiquettes, retourne) {
  const f = FORMES[t.dispo],
    dans =
      t.dispo === "rj45" || t.dispo === "rj11"
        ? shade(t.couleur, 0.25)
        : lum(t.couleur) < 90
          ? shade(t.couleur, 0.14)
          : "#33373c";
  let deco = `<path d="${f.d}" fill="${t.couleur}" stroke="${shade(t.couleur, lum(t.couleur) < 90 ? 0.35 : -0.4)}"/><g transform="translate(${f.W * 0.035 + 1} ${f.H * 0.06 + 1}) scale(${0.93 - 2 / f.W} ${0.88 - 2 / f.H})"><path d="${f.d}" fill="${dans}"/></g>`;
  if (f.clip)
    deco += `<rect x="${f.clip[0]}" y="${f.clip[1]}" width="${f.clip[2]}" height="${f.clip[3]}" rx="2" fill="${shade(t.couleur, -0.12)}" stroke="${shade(t.couleur, -0.4)}"/>`;
  if (f.langue)
    deco += `<rect x="${f.langue[0]}" y="${f.langue[1]}" width="${f.langue[2]}" height="${f.langue[3]}" fill="#e9ecee"/>`;
  if (f.lame)
    deco += `<rect x="${f.lame[0]}" y="${f.lame[1]}" width="${f.lame[2]}" height="${f.lame[3]}" rx="1" fill="${genre === "F" ? "#15171a" : "#d9b45c"}" stroke="#8a6d25"/>`;
  if (f.cle)
    deco += `<rect x="${f.W / 2 - 5}" y="${f.cle === "haut" ? 0 : f.H - 8}" width="10" height="8" fill="${t.couleur}" stroke="${shade(t.couleur, -0.4)}"/>`;
  const droite = miroir !== (t.p1[1] === "d");
  const pts = contacts(t.dispo, n)
    .map(([x, y], i) =>
      contact(f, droite ? f.W - x : x, retourne ? f.H - y : y, genre, etiquettes ? t.etiq[i] || String(i + 1) : ""),
    )
    .join("");
  const sous =
    f.peigne && etiquettes
      ? contacts(t.dispo, n)
          .map(
            ([x], i) =>
              `<text x="${droite ? f.W - x : x}" y="46" text-anchor="middle" font-size="11" font-weight="600" fill="#16191c">${i + 1}</text>`,
          )
          .join("")
      : "";
  return `<g ${miroir ? `transform="translate(${f.W} 0) scale(-1 1)"` : ""}>${deco}</g>${pts}${sous}`;
}
function isoForme(t, n, genre) {
  const f = FORMES[t.dispo],
    { W, H } = f,
    metal = f.pl || t.dispo.startsWith("rj") || t.dispo === "scart" ? shade(t.couleur, -0.2) : "#8f969c";
  const g = 1.12,
    capot = f.pl ? t.couleur : lum(t.couleur) < 90 ? "#3a3e44" : "#34383d",
    x = W / 2 + 34,
    y = H / 2 - 36;
  const hood = (de, a, c) =>
    `<g transform="translate(${(-W * (g - 1)) / 2} ${(-H * (g - 1)) / 2})"><g transform="scale(${g})">${pile(f.d, de / g, a / g, c)}</g></g>`;
  const s =
    cable(`M${x} ${y}C${x + 34} ${y - 34} ${x + 6} ${-58} ${x + 44} ${-70}`, Math.min(15, H * 0.24)) +
    hood(36, 13, f.pl ? shade(t.couleur, -0.35) : "#23262a") +
    hood(14.5, 13, capot) +
    pile(f.d, 13, 0, metal) +
    faceForme(t, n, genre, false, false);
  return `<svg viewBox="-12 -74 ${W + 66} ${H + 88}" aria-hidden="true">${s}</svg>`;
}
// Fiche jack, RCA ou banane, vue de côté
function fiche(t, etiquettes, genre = "M") {
  const l = FICHES[t.dispo],
    gros = t.id?.startsWith("jack635"),
    h = t.dispo === "rca" ? 26 : t.dispo === "banane" ? 15 : gros ? 22 : 15,
    y = 45,
    or = "#d3ab50",
    bo = "#8a6d25";
  let s =
    cable(`M-20 ${y}H20`, 11) +
    `<path d="M14 ${y - 9}L30 ${y - 17}H92V${y + 17}H30L14 ${y + 9}Z" fill="${t.couleur}" stroke="${shade(t.couleur, lum(t.couleur) < 90 ? 0.35 : -0.35)}"/><path d="M36 ${y - 12}H86" stroke="${shade(t.couleur, 0.35)}" stroke-width="2.4" stroke-linecap="round"/><rect x="92" y="${y - h / 2 - 3}" width="8" height="${h + 6}" fill="#aeb5ba" stroke="#737a80"/>`;
  let x = [];
  if (genre === "F")
    return `<svg viewBox="-18 10 222 84" aria-hidden="true">${s}<rect x="100" y="${y - 17}" width="46" height="34" rx="3" fill="#c3c9ce" stroke="#737a80"/><ellipse cx="146" cy="${y}" rx="7" ry="17" fill="#aeb5ba" stroke="#737a80"/><ellipse cx="146" cy="${y}" rx="3.6" ry="${h / 2}" fill="#0c0d0e"/></svg>`;
  if (t.dispo === "rca") {
    s += `<rect x="100" y="${y - 13}" width="34" height="26" rx="2" fill="${or}" stroke="${bo}"/><path d="M106 ${y - 13}v26M116 ${y - 13}v26" stroke="${bo}"/><rect x="134" y="${y - 4}" width="28" height="8" rx="4" fill="${or}" stroke="${bo}"/>`;
    x = [150, 116];
  } else if (/^(bnc|sma|ufl)$/.test(t.dispo)) {
    // Coaxiaux : BNC à baïonnette, SMA à écrou six pans, U.FL à clipser
    const g = "#c3c9ce",
      gb = "#737a80";
    if (t.dispo === "bnc")
      s += `<rect x="100" y="${y - 18}" width="52" height="36" rx="3" fill="${g}" stroke="${gb}"/>${[108, 114, 120].map((k) => `<path d="M${k} ${y - 18}v36" stroke="${gb}"/>`).join("")}<path d="M152 ${y - 6}H136Q130 ${y - 6} 130 ${y}" fill="none" stroke="${gb}" stroke-width="4"/>`;
    else if (t.dispo === "sma")
      s += `<rect x="100" y="${y - 16}" width="36" height="32" rx="2" fill="${or}" stroke="${bo}"/><path d="M100 ${y - 6}h36M100 ${y + 6}h36" stroke="${bo}"/><rect x="136" y="${y - 11}" width="16" height="22" fill="${or}" stroke="${bo}"/>`;
    else s += `<rect x="100" y="${y - 6}" width="26" height="12" fill="${or}" stroke="${bo}"/><rect x="126" y="${y - 13}" width="26" height="26" rx="5" fill="${or}" stroke="${bo}"/>`;
    s += `<rect x="152" y="${y - 2.5}" width="16" height="5" rx="2.5" fill="${or}" stroke="${bo}"/>`;
    x = [160, 118];
  } else if (t.dispo === "banane") {
    s += `<path d="M100 ${y - 5}H112Q132 ${y - 13} 152 ${y - 5}H162Q168 ${y} 162 ${y + 5}H152Q132 ${y + 13} 112 ${y + 5}H100Z" fill="${or}" stroke="${bo}"/><path d="M114 ${y}H152M116 ${y - 4}Q132 ${y - 8} 150 ${y - 4}M116 ${y + 4}Q132 ${y + 8} 150 ${y + 4}" stroke="${bo}" fill="none"/>`;
  } else {
    const k = l.length,
      L = 92,
      bout = 24,
      man = k === 2 ? L - bout : 36,
      an = k > 2 ? (L - bout - man) / (k - 2) : 0;
    s += `<rect x="100" y="${y - h / 2}" width="${L - 14}" height="${h}" fill="${or}" stroke="${bo}"/><path d="M${L + 78} ${y - h / 2}Q${L + 82} ${y - h / 2 + 4} ${L + 88} ${y - h / 2 + 1}L${L + 100} ${y - 3}Q${L + 104} ${y} ${L + 100} ${y + 3}L${L + 88} ${y + h / 2 - 1}Q${L + 82} ${y + h / 2 - 4} ${L + 78} ${y + h / 2}Z" fill="${or}" stroke="${bo}"/>`;
    for (let i = 0; i < k - 1; i++)
      s += `<rect x="${100 + man + i * an - 2.5}" y="${y - h / 2 - 0.5}" width="5" height="${h + 1}" fill="#1b1d20"/>`;
    x = [100 + L - bout / 2 + 4, ...Array.from({ length: k - 2 }, (_, i) => 100 + man + an * (k - 2 - i - 0.5)), 100 + man / 2];
  }
  if (etiquettes)
    s += x
      .map(
        (p, i) =>
          `<path d="M${p} ${y + h / 2 + 2}v9" stroke="var(--mute)"/><text x="${p}" y="${y + h / 2 + 25}" text-anchor="middle" font-size="13" font-weight="600" fill="var(--ink)">${l[i]}</text>`,
      )
      .join("");
  return `<svg viewBox="-18 10 222 84" ${etiquettes ? `role="img" aria-label="${tr("Fiche et ses contacts")}"` : 'aria-hidden="true"'}>${s}</svg>`;
}
const filIllu = (y, x, c = "RD") =>
  `<path d="M-20 ${y}H${x}" stroke="${shade(COL[c][1], -0.45)}" stroke-width="10"/><path d="M-20 ${y}H${x}" stroke="${COL[c][1]}" stroke-width="8.4"/>`;
const manchon = (t, x, l, y, h) =>
  `<rect x="${x}" y="${y - h / 2}" width="${l}" height="${h}" rx="4" fill="${t.couleur}" stroke="${shade(t.couleur, lum(t.couleur) < 90 ? 0.35 : -0.35)}"/>`;
const DESSINS_COSSE = {
  embout: (t, y) =>
    `${filIllu(y, 40)}<rect x="78" y="${y - 6}" width="58" height="12" rx="1" fill="#d5dadd" stroke="#737a80"/><path d="M82 ${y - 3}H132" stroke="#fff" stroke-width="2"/><path d="M38 ${y - 13}H62L80 ${y - 7}V${y + 7}L62 ${y + 13}H38Z" fill="${t.couleur}" stroke="${shade(t.couleur, -0.35)}"/>`,
  embout2: (t, y) =>
    `${filIllu(y - 9, 40)}${filIllu(y + 9, 40, "BK")}<rect x="78" y="${y - 8}" width="58" height="16" rx="1" fill="#d5dadd" stroke="#737a80"/><path d="M82 ${y - 4}H132" stroke="#fff" stroke-width="2"/><path d="M38 ${y - 21}H62L80 ${y - 9}V${y + 9}L62 ${y + 21}H38Z" fill="${t.couleur}" stroke="${shade(t.couleur, -0.35)}"/>`,
  ronde: (t, y, genre) =>
    genre === "M"
      ? `${filIllu(y, 34)}<path d="M78 ${y - 6}H124Q142 ${y - 6} 142 ${y}Q142 ${y + 6} 124 ${y + 6}H78Z" fill="#c3c9ce" stroke="#737a80"/><path d="M122 ${y - 6}v12" stroke="#737a80"/>${manchon(t, 30, 52, y, 26)}`
      : `${filIllu(y, 34)}${manchon(t, 30, 112, y, 28)}<ellipse cx="142" cy="${y}" rx="6" ry="14" fill="${shade(t.couleur, -0.25)}"/><ellipse cx="142" cy="${y}" rx="3.6" ry="8" fill="#15171a" stroke="#c3c9ce" stroke-width="1.6"/>`,
  croco: (t, y) =>
    `${filIllu(y, 20)}<path d="M66 ${y - 6}L92 ${y - 15}L144 ${y - 4}l-5 3l-6 -3l-5 3l-6 -3l-5 3l-6 -3l-8 1H66Z" fill="#c3c9ce" stroke="#737a80"/><path d="M66 ${y + 6}L92 ${y + 15}L144 ${y + 4}l-5 -3l-6 3l-5 -3l-6 3l-5 -3l-6 3l-8 -1H66Z" fill="#aeb5ba" stroke="#737a80"/><path d="M16 ${y - 7}Q40 ${y - 12} 66 ${y - 18}Q86 ${y - 20} 88 ${y - 13}V${y + 13}Q86 ${y + 20} 66 ${y + 18}Q40 ${y + 12} 16 ${y + 7}Z" fill="${t.couleur}" stroke="${shade(t.couleur, -0.35)}"/>`,
  grip: (t, y) =>
    `${filIllu(y, 14)}<rect x="10" y="${y - 13}" width="20" height="26" rx="4" fill="${shade(t.couleur, 0.2)}" stroke="#777e85"/>${manchon(t, 30, 66, y, 16)}<path d="M96 ${y - 5}L118 ${y - 3}V${y + 3}L96 ${y + 5}Z" fill="${shade(t.couleur, 0.2)}" stroke="#777e85"/><path d="M118 ${y}H140Q147 ${y} 147 ${y + 6}Q147 ${y + 11} 140 ${y + 11}" fill="none" stroke="#737a80" stroke-width="4.4"/><path d="M118 ${y}H140Q147 ${y} 147 ${y + 6}Q147 ${y + 11} 140 ${y + 11}" fill="none" stroke="#c3c9ce" stroke-width="2.6"/>`,
};
function cosse(t, genre) {
  const m = "#c3c9ce",
    b = "#737a80",
    y = 40;
  const D = DESSINS_COSSE[t.dispo];
  if (D) return `<svg viewBox="-14 8 170 64" aria-hidden="true">${D(t, y, genre)}</svg>`;
  const tete =
    t.dispo === "oeillet"
      ? `<path d="M78 ${y - 8}H92A22 22 0 1 1 92 ${y + 8}H78Z" fill="${m}" stroke="${b}"/><circle cx="112" cy="${y}" r="10.5" fill="var(--soft)" stroke="${b}"/>`
      : t.dispo === "fourche"
        ? `<path d="M78 ${y - 8}H92Q98 ${y - 20} 112 ${y - 20}H140V${y - 10}H116Q106 ${y - 10} 106 ${y}Q106 ${y + 10} 116 ${y + 10}H140V${y + 20}H112Q98 ${y + 20} 92 ${y + 8}H78Z" fill="${m}" stroke="${b}"/>`
        : genre === "M"
          ? `<path d="M78 ${y - 8}H90V${y - 13}H134L140 ${y - 8}V${y + 8}L134 ${y + 13}H90V${y + 8}H78Z" fill="${m}" stroke="${b}"/><circle cx="126" cy="${y}" r="3" fill="var(--soft)" stroke="${b}"/>`
          : `<path d="M78 ${y - 8}H90V${y - 17}H140V${y + 17}H90V${y + 8}H78Z" fill="${m}" stroke="${b}"/><path d="M90 ${y - 10}H140M90 ${y + 10}H140" stroke="${b}" stroke-width="3"/>`;
  return `<svg viewBox="-14 8 170 64" aria-hidden="true"><path d="M-20 ${y}H34" stroke="#6f1512" stroke-width="12"/><path d="M-20 ${y}H34" stroke="#d5322d" stroke-width="10"/>${tete}<path d="M30 ${y - 12}Q30 ${y - 14} 34 ${y - 14}H72Q80 ${y - 14} 80 ${y - 8}V${y + 8}Q80 ${y + 14} 72 ${y + 14}H34Q30 ${y + 14} 30 ${y + 12}Z" fill="${t.couleur}" stroke="${shade(t.couleur, -0.35)}"/><path d="M42 ${y - 13}v26M66 ${y - 13}v26" stroke="${shade(t.couleur, -0.25)}"/></svg>`;
}
// Bout d'une nappe FFC : contacts nus, renfort bleu derrière, ruban
function nappe(t, n, numeros, miroir) {
  const u = numeros ? 18 : Math.max(5, Math.min(14, 130 / n)),
    W = n * u + 12,
    bas = numeros ? 58 : 70;
  let s = `<path d="M0 0H${W}V${bas}H0Z" fill="${t.couleur}" stroke="${shade(t.couleur, -0.35)}"/><path d="M0 ${bas - 26}H${W}V${bas}H0Z" fill="#2a6fd6" fill-opacity=".85"/>`;
  for (let i = 0; i < n; i++) {
    const x = 6 + u * (i + 0.5),
      l = u * 0.5;
    s += `<path d="M${x} 0V${bas - 18}" stroke="${shade(t.couleur, -0.18)}" stroke-width="${l}"/><path d="M${x} ${bas - 18}V${bas - 1}" stroke="#dfe3e6" stroke-width="${l}"/>`;
    if (numeros)
      s += `<text x="${x}" y="${bas + 15}" text-anchor="middle" font-size="11" font-weight="600" fill="var(--ink)">${(t.p1[1] === "d") !== miroir ? n - i : i + 1}</text>`;
  }
  return `<svg viewBox="-4 -4 ${W + 8} ${bas + (numeros ? 24 : 8)}" ${numeros ? `role="img" aria-label="${tr("Face du connecteur, {0} contacts", n)}"` : 'aria-hidden="true"'}>${s}</svg>`;
}
export function iso(t, n, genre = t.genre) {
  if (t.style === "ffc") return nappe(t, n);
  if (t.style === "forme") return isoForme(t, n, genre);
  if (t.style === "fiche") return fiche(t, false, genre);
  if (t.style === "cosse") return cosse(t, genre);
  if (t.style === "epi") return isoEpissure(t); // vue 3/4 avec les fils
  const g = geo(t, n),
    { W, H, P } = g,
    d = t.style === "xt" || t.style === "mf" ? 20 : 15,
    wh = 34,
    cx = W / 2 + d,
    broches = t.style === "dup" && genre === "M" ? 16 : 0;
  let s = "";
  P.forEach(([x], i) => {
    const k =
        t.style === "idc"
          ? i % 10
            ? "GY"
            : "RD"
          : t.style === "xt" || t.style === "jack"
            ? ["RD", "BK", "BU"][i]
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
    s += front(t, n, g, genre);
    if (broches)
      // Les broches mâles sortent vers l'avant, rangée du fond d'abord
      s += [...P]
        .sort((a, b) => a[1] - b[1] || b[0] - a[0])
        .map(([x, y]) => {
          const b = `x="${x - 3}" y="${y - 3}" width="6" height="6"`;
          let v = "";
          for (let k = 0; k < broches; k += 0.8) v += `<rect ${b} transform="translate(${-k} ${k})" fill="${k < 1 ? "#6d541b" : "#a9863a"}"/>`;
          return `${v}<rect ${b} transform="translate(${-broches} ${broches})" fill="#ecd08a" stroke="#7d6120" stroke-width=".7"/>`;
        })
        .join("");
  }
  const x0 = -10 - broches,
    y0 = -d - wh - 2,
    w = W + d + 30 + broches,
    h = H + d + wh + (t.style === "nu" ? 18 : 8) + broches;
  return `<svg viewBox="${x0} ${y0} ${w} ${h}" aria-hidden="true">${s}</svg>`;
}

const isoEpissure = (t) => (t.dispo === "wago" ? isoWago(t) : t.dispo === "bout" ? isoBout(t) : isoSoudure());
const isoBout = (t) =>
  `<svg viewBox="-14 8 170 64" aria-hidden="true">${filIllu(40, 158)}${manchon(t, 32, 78, 40, 26)}<path d="M50 28v24M92 28v24" stroke="${shade(t.couleur, -0.3)}" stroke-width="5"/></svg>`;
const isoWago = (t) => {
  const k = t.capacite,
    W = k * 22 + 8;
  let s = "";
  for (let i = 0; i < k; i++) {
    const [, c] = COL[["BN", "BU", "BK", "GY", "RD"][i]],
      d = `M${15 + i * 22} 84V112`;
    s += `<path d="${d}" stroke="${shade(c, -0.45)}" stroke-width="9"/><path d="${d}" stroke="${c}" stroke-width="7.4"/>`;
  }
  s += `<rect x="0" y="20" width="${W}" height="66" rx="5" fill="${t.couleur}" stroke="#737a80"/><rect x="5" y="25" width="${W - 10}" height="14" rx="2" fill="#aeb5ba"/>`;
  for (let i = 0; i < k; i++)
    s += `<rect x="${6 + i * 22}" y="44" width="18" height="32" rx="3" fill="#ee7a1c" stroke="#a04c0c"/><path d="M${9 + i * 22} 70h12M${9 + i * 22} 65h12" stroke="#a04c0c" stroke-width="1.6"/>`;
  return `<svg viewBox="-8 12 ${W + 16} 102" aria-hidden="true">${s}</svg>`;
};
const isoSoudure = () =>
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
// genre : celui du connecteur posé. Mâle et femelle se regardent, leurs numéros sont donc en miroir.
export function face(t, n, coteContact = false, genre = t.genre) {
  if (t.style === "nu" || t.style === "epi") return "";
  if (t.style === "ffc") return nappe(t, n, true, coteContact);
  if (t.style === "fiche") return fiche(t, true);
  if (t.style === "cosse") return cosse(t, genre);
  const autreGenre = t.genres && genre !== (t.genre || "M");
  if (t.style === "forme") {
    const f = FORMES[t.dispo];
    return `<svg viewBox="-6 -6 ${f.W + 12} ${f.H + (f.clip ? 20 : 12)}" role="img" aria-label="${tr("Face du connecteur, {0} contacts", n)}">${faceForme(t, n, genre, coteContact !== (t.genres && genre === "F"), true, t.p1[0] === "b")}</svg>`;
  }
  const miroir = coteContact !== !!autreGenre;
  const g = geo(t, n),
    { W, H, P } = g;
  const num =
    t.style === "jack"
      ? ""
      : P.map(([x0, y0], i) => {
          let x = t.p1[1] === "d" ? W - x0 : x0;
          const y = t.rangees === 2 && t.p1[0] === "b" ? H - y0 : y0;
          if (miroir) x = W - x;
          const enHaut = t.rangees === 2 && y < H / 2;
          return `<text x="${x}" y="${enHaut ? -9 : H + 15}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--ink)">${t.style === "xt" && n === 2 ? ["+", "−"][i] : tr(t.etiq?.[i] || String(i + 1))}</text>`;
        }).join("");
  return `<svg viewBox="-10 -24 ${W + 20} ${H + 46}" role="img" aria-label="${tr("Face du connecteur, {0} contacts", n)}"><g ${miroir ? `transform="translate(${W} 0) scale(-1 1)"` : ""}>${front(t, n, g, genre)}</g>${num}</svg>`;
}
