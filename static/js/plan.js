// Dessin du plan en SVG : positions, tracé des fils, connecteurs.
import {
  E,
  COULEURS,
  conn,
  typeDe,
  estEpissure,
  cleLiaison,
  cles,
  gaineDe,
  liaison,
  nomCouleur,
  nomType,
  numero as numeroBroche,
  repereBroche,
  visibles,
  esc,
  fr,
} from "./etat.js";
import { shade, lum, inkOn, positions } from "./illustrations.js";

export const ROW = 30; // hauteur d'une broche
const NW = 100,
  HW = 62; // largeur des noms, largeur du boîtier
export const LARGEUR = NW + HW;
export const largeur = (c) => (estEpissure(c) ? 52 : LARGEUR);
export const hauteur = (c) => (estEpissure(c) ? ROW : visibles(c).length * ROW);
const bord = (hex) => (lum(hex) < 60 ? "#7c848b" : shade(hex, -0.42));

// Point de départ d'un fil : [x, y, sens]. Une épissure sort du côté de son partenaire.
export function point(c, i, autre) {
  if (estEpissure(c)) {
    const droite = autre ? autre.x + largeur(autre) / 2 > c.x + 26 : true;
    return droite ? [c.x + 52, c.y + ROW / 2, 1] : [c.x, c.y + ROW / 2, -1];
  }
  return [c.x + (c.flip ? -7 : LARGEUR + 7), c.y + ROW * (Math.max(0, visibles(c).indexOf(i)) + 0.5), c.flip ? -1 : 1];
}

export function traces() {
  const chemins = {},
    faisceaux = [];
  // Un tronc par gaine commune, sinon un par liaison
  const troncs = new Map();
  for (const cle of cles()) {
    const commune = gaineDe(cle),
      k = commune ? `G:${commune.id}` : cle;
    if (!troncs.has(k)) troncs.set(k, { commune, liaisons: [] });
    troncs.get(k).liaisons.push(cle);
  }
  for (const [cle, { commune, liaisons }] of troncs) {
    let fils = liaisons.flatMap((l) => {
      const [g, d] = l
        .split("|")
        .map(conn)
        .sort((a, b) => a.x + largeur(a) / 2 - b.x - largeur(b) / 2);
      return E.S.fils
        .filter((f) => cleLiaison(f) === l)
        .map((f) => {
          const direct = f.de === g.id;
          return { f, l, p: point(g, direct ? f.deB : f.versB, d), q: point(d, direct ? f.versB : f.deB, g) };
        });
    });
    const memePaire = (a, b) => a.f.paire && a.l === b.l && a.f.paire === b.f.paire;
    // La tresse passe en dernier : elle entoure les autres
    fils.sort((a, b) => (a.f.couleur === "SH") - (b.f.couleur === "SH") || a.p[1] + a.q[1] - b.p[1] - b.q[1] || a.p[1] - b.p[1]);
    // Les deux fils d'une paire torsadée se suivent
    const range = [];
    for (const o of fils) {
      if (range.includes(o)) continue;
      range.push(o);
      const jumeau = fils.find((x) => x !== o && memePaire(x, o));
      if (jumeau && !range.includes(jumeau)) range.push(jumeau);
    }
    fils = range;
    // Le tronc se place dans l'espace libre entre les deux côtés
    const moyenne = (l) => l.reduce((s, x) => s + x, 0) / l.length,
      gauches = fils.map((o) => o.p[0]),
      droites = fils.map((o) => o.q[0]);
    let x1 = Math.max(...gauches),
      x2 = Math.min(...droites);
    if (x2 - x1 < 120) [x1, x2] = [moyenne(gauches), moyenne(droites)];
    const mx = (x1 + x2) / 2;
    const long = Math.max(50, Math.min(200, Math.abs(x2 - x1) * 0.36));
    const my = fils.reduce((s, o) => s + o.p[1] + o.q[1], 0) / 2 / fils.length;
    const y = (j) => my + (j - (fils.length - 1) / 2) * 12;
    let torsade = false;
    fils.forEach((o, j) => {
      const a = mx - long / 2,
        b = mx + long / 2,
        Y = y(j);
      const h1 = Math.max(30, Math.abs(a - o.p[0]) * 0.5),
        h2 = Math.max(30, Math.abs(o.q[0] - b) * 0.5);
      const j2 = fils.findIndex((x) => x !== o && memePaire(x, o));
      let milieu = `H${b}`;
      if (Math.abs(j2 - j) === 1 && j2 >= 0 && fils.filter((x) => memePaire(x, o)).length === 2) {
        torsade = true;
        const n = 2 * Math.max(1, Math.round(long / 44)),
          pas = long / n;
        milieu = "";
        for (let k = 0; k < n; k++) {
          const xa = a + k * pas,
            ya = k % 2 ? y(j2) : Y,
            yb = k % 2 ? Y : y(j2);
          milieu += `C${xa + pas / 2} ${ya} ${xa + pas / 2} ${yb} ${xa + pas} ${yb}`;
        }
      }
      chemins[o.f.id] =
        `M${o.p[0]} ${o.p[1]}C${o.p[0] + o.p[2] * h1} ${o.p[1]} ${a - h1} ${Y} ${a} ${Y}${milieu}` +
        `C${b + h2} ${Y} ${o.q[0] + o.q[2] * h2} ${o.q[1]} ${o.q[0]} ${o.q[1]}`;
    });
    faisceaux.push({
      cle,
      commune,
      liaisons,
      blinde: fils.length > 1 && fils.some((o) => o.f.couleur === "SH"),
      mx,
      my,
      long,
      h: fils.length * 12 + 8,
      torsade,
    });
  }
  return { chemins, faisceaux };
}

function dessinEpissure(c, statique) {
  const choisi = !statique && E.sel?.t === "conn" && E.sel.id === c.id,
    arme = E.arme?.id === c.id;
  const attr = (x) => (x ? `data-pin="${c.id}:0" tabindex="0" role="button" aria-label="Épissure ${c.id}"` : "");
  return `<g ${statique ? "" : `data-node="${c.id}"`} transform="translate(${c.x} ${c.y})">
    ${choisi ? '<rect x="-14" y="-24" width="80" height="60" rx="8" fill="none" stroke="var(--acc)" stroke-width="2"/>' : ""}
    <rect x="0" y="-20" width="52" height="20" fill="transparent"/>
    <text x="26" y="-6" text-anchor="middle" font-size="14" font-weight="600" fill="var(--ink)">${c.id}</text>
    <rect x="3" y="5" width="46" height="20" rx="8" fill="#2a2d31" stroke="#777e85"/><path d="M10 10H42" stroke="#5c636a" stroke-width="2"/>
    ${[0, 52].map((x) => `<g ${attr(!statique)} class="${arme ? "armed" : ""}"><circle cx="${x}" cy="15" r="13" fill="transparent"/><circle class="ring" cx="${x}" cy="15" r="5" fill="var(--sheet)" stroke="var(--mute)" stroke-width="1.6"/></g>`).join("")}
  </g>`;
}

function dessinConnecteur(c, statique) {
  if (estEpissure(c)) return dessinEpissure(c, statique);
  const t = typeDe(c),
    H = hauteur(c),
    f = c.flip,
    hx = f ? 0 : NW,
    nx = f ? HW : 0;
  const choisi = !statique && E.sel?.t === "conn" && E.sel.id === c.id;
  const sombre = lum(t.couleur) < 90,
    trait = sombre ? "#777e85" : shade(t.couleur, -0.38);
  const ax = f ? LARGEUR : 0,
    ancre = f ? "end" : "start";
  let s = `<g ${statique ? "" : `data-node="${c.id}"`} transform="translate(${c.x} ${c.y})">`;
  if (choisi)
    s += `<rect x="-9" y="-46" width="${LARGEUR + 18}" height="${H + 55}" rx="8" fill="none" stroke="var(--acc)" stroke-width="2"/>`;
  s += `<rect x="0" y="-42" width="${LARGEUR}" height="42" fill="transparent"/>
    <text x="${ax}" y="-25" text-anchor="${ancre}" font-size="17" font-weight="600" fill="var(--ink)">${c.id}</text>
    <text x="${ax}" y="-8" text-anchor="${ancre}" font-size="13" fill="var(--mute)">${esc(nomType(c))}${c.compact ? `, ${visibles(c).length} sur ${c.n}` : t.min === t.max ? "" : `, ${c.n} pt${c.n > 1 ? "s" : ""}`}</text>
    <rect x="${nx}" y="0" width="${NW}" height="${H}" fill="var(--panel)" stroke="var(--line)"/>`;
  if (t.style !== "nu") {
    const corps =
      t.style === "xt"
        ? f
          ? `M0 0H${HW - 12}L${HW} 12V${H - 12}L${HW - 12} ${H}H0Z`
          : `M${HW} 0H12L0 12V${H - 12}L12 ${H}H${HW}Z`
        : `M3 0H${HW - 3}Q${HW} 0 ${HW} 3V${H - 3}Q${HW} ${H} ${HW - 3} ${H}H3Q0 ${H} 0 ${H - 3}V3Q0 0 3 0Z`;
    s += `<g transform="translate(${hx} 0)"><path d="${corps}" fill="${t.couleur}" stroke="${trait}"/><path d="M${f ? HW - 9 : 9} 5V${H - 5}" stroke="${trait}" stroke-opacity=".6"/>`;
    if (t.verrou)
      s += `<rect x="${f ? HW - 20 : 4}" y="${H / 2 - Math.min(H * 0.28, 22)}" width="16" height="${Math.min(H * 0.56, 44)}" rx="2" fill="${shade(t.couleur, sombre ? 0.2 : -0.1)}" stroke="${trait}"/>`;
    if (/^(db9|forme|fiche|cosse)$/.test(t.style))
      s += `<rect x="${f ? HW - 13 : 0}" y="-2" width="13" height="${H + 4}" rx="2" fill="#c3c9ce" stroke="#737a80"/>`;
    s += "</g>";
  }
  const pos = positions(t, c.n).o,
    metal = /xt|bor|dup|idc|db9|jack|mf|forme|fiche/.test(t.style) ? "#c9a552" : "#c5cacf";
  for (const [rang, i] of visibles(c).entries()) {
    const coque = i === c.n;
    const y = ROW * (rang + 0.5),
      decale = !coque && t.rangees === 2 && pos[i][1] ? 10 : 0,
      bx = f ? -7 : LARGEUR + 7;
    const arme = !statique && E.arme?.id === c.id && E.arme.i === i;
    if (rang) s += `<path d="M${nx} ${ROW * rang}h${NW}" stroke="var(--line)"/>`;
    s += `<g ${statique ? "" : `data-pin="${c.id}:${i}" tabindex="0" role="button" aria-label="${coque ? `${c.id} coque` : `${c.id} broche ${numeroBroche(c, i)} ${esc(c.noms[i])}`}"`} class="${arme ? "armed" : ""}">
      <rect x="${f ? -16 : NW + 20}" y="${y - ROW / 2}" width="${HW - 4}" height="${ROW}" fill="transparent"/>`;
    if (coque)
      s += `<path d="M${hx + (f ? HW - 14 : 14)} ${y}H${bx}" stroke="#737a80" stroke-width="11"/><path d="M${hx + (f ? HW - 14 : 14)} ${y}H${bx}" stroke="#b4bac0" stroke-width="9"/><path d="M${hx + (f ? HW - 14 : 14)} ${y}H${bx}" stroke="#7f868c" stroke-width="9" stroke-dasharray="1.6 3"/>`;
    else if (t.style === "nu") s += `<path d="M${f ? 14 : LARGEUR - 14} ${y}H${bx}" stroke="#c98b4e" stroke-width="4"/>`;
    else if (t.style === "bor")
      s += `<circle cx="${hx + HW / 2}" cy="${y}" r="9" fill="#cfd4d8" stroke="#6f767c"/><path d="M${hx + HW / 2 - 6} ${y + 4}l12 -8" stroke="#5a6167" stroke-width="2.4"/>`;
    else
      s += `<rect x="${hx + (f ? 8 + decale : HW - 32 - decale)}" y="${y - 5}" width="24" height="10" rx="1.5" fill="${sombre ? "#0c0d0e" : "#5b5a54"}"/>
      <rect x="${hx + (f ? 11 + decale : HW - 29 - decale)}" y="${y - 2.6}" width="18" height="5.2" fill="${metal}"/>`;
    s += `<circle class="ring" cx="${bx}" cy="${y}" r="6" fill="var(--sheet)" stroke="var(--mute)" stroke-width="1.6"/></g>
      <text x="${f ? nx + NW - 8 : 8}" y="${y + 4.5}" font-size="13" text-anchor="${f ? "end" : "start"}" fill="var(--mute)">${coque ? "" : esc(numeroBroche(c, i))}</text>
      <text x="${f ? nx + 10 : NW - 10}" y="${y + 4.5}" font-size="${(c.noms[i] || "").length > 9 ? 11.5 : 14}" font-weight="600" text-anchor="${f ? "start" : "end"}" fill="var(--ink)">${coque ? "Coque" : esc((c.noms[i] || "").slice(0, 12))}</text>`;
  }
  return s + "</g>";
}

// Le plan complet. statique = pour la fiche, les vignettes et les exports.
export function scene(statique) {
  const { chemins, faisceaux } = traces();
  let s = "";
  // Tresse de blindage, derrière les fils
  for (const b of faisceaux)
    if (b.blinde) {
      const r = `x="${b.mx - b.long / 2 - 12}" y="${b.my - b.h / 2 - 3}" width="${b.long + 24}" height="${b.h + 6}" rx="8"`;
      s += `<rect ${r} fill="#b4bac0" stroke="#7f868c"/><rect ${r} fill="url(#tresse)" opacity=".55"/>`;
    }
  for (const f of E.S.fils) {
    const d = chemins[f.id],
      choisi = !statique && E.sel?.t === "fil" && E.sel.id === f.id;
    const e = f.awg <= 14 ? 9 : f.awg <= 18 ? 7.5 : f.awg <= 24 ? 6 : 5,
      hex = COULEURS[f.couleur][1],
      tresse = f.couleur === "SH";
    s += `<g ${statique ? "" : `data-wire="${f.id}" tabindex="0" role="button" aria-label="Fil ${nomCouleur(f)}, ${repereBroche(conn(f.de), f.deB)} vers ${repereBroche(conn(f.vers), f.versB)}"`} fill="none">
      <path class="halo" d="${d}" stroke="${choisi ? "var(--acc)" : "transparent"}" stroke-width="${e + 8}"/>
      <path d="${d}" stroke="${bord(hex)}" stroke-width="${e + 1.6}"/><path d="${d}" stroke="${hex}" stroke-width="${e}"/>
      ${tresse ? `<path d="${d}" stroke="#7f868c" stroke-width="${e}" stroke-dasharray="1.6 3"/>` : ""}${f.filet ? `<path d="${d}" stroke="${COULEURS[f.filet][1]}" stroke-width="${e * 0.45}" stroke-dasharray="12 9"/>` : ""}</g>`;
  }
  for (const b of faisceaux) {
    const g = b.commune || liaison(b.cle),
      longueurs = b.liaisons.map((l) => liaison(l).longueur),
      [min, max] = [Math.min(...longueurs), Math.max(...longueurs)],
      texte = `${min === max ? fr(min) : `${fr(min)} à ${fr(max)}`} cm`,
      etiquette = b.commune ? `Fils ${texte}, gaine ${fr(b.commune.longueur)} cm` : texte,
      le = Math.max(68, etiquette.length * 6.4 + 18),
      w = b.torsade ? b.long * 0.5 : b.long - 16,
      x = b.mx - w / 2,
      y = b.my - b.h / 2,
      ly = y + b.h + 9;
    s += `<g ${statique ? "" : `data-seg="${b.cle}" style="cursor:pointer"`}>`;
    if (g.gaine !== "none") {
      const nappe = g.gaine === "nappe",
        rx = nappe ? 2 : Math.min(9, b.h / 2);
      s += `<rect x="${x}" y="${y}" width="${w}" height="${b.h}" rx="${rx}" fill="${nappe ? "#9aa1a8" : "#2a2d31"}" stroke="#777e85"/>`;
      if (g.gaine === "tress") s += `<rect x="${x}" y="${y}" width="${w}" height="${b.h}" rx="${rx}" fill="url(#tresse)"/>`;
      if (nappe) for (let k = 1; k < b.h / 12; k++) s += `<path d="M${x} ${y + k * 12}h${w}" stroke="#777e85"/>`;
    }
    s += `<rect x="${b.mx - le / 2}" y="${ly}" width="${le}" height="23" rx="5" fill="var(--panel)" stroke="var(--line)"/>
      <text x="${b.mx}" y="${ly + 16}" text-anchor="middle" font-size="14" font-weight="600" fill="var(--ink)">${etiquette}</text></g>`;
  }
  for (const c of E.S.connecteurs) s += dessinConnecteur(c, statique);
  // Code couleur au pied de chaque fil, pour rester lisible en noir et blanc
  const poses = new Set();
  for (const f of E.S.fils)
    for (const [id, i, autre] of [
      [f.de, f.deB, f.vers],
      [f.vers, f.versB, f.de],
    ]) {
      const c = conn(id),
        k = `${id}:${i}`;
      if (estEpissure(c) || poses.has(k)) continue;
      poses.add(k);
      const p = point(c, i, conn(autre)),
        coupe = f.coupe && f[f.coupe] === id,
        txt = coupe ? "non relié" : f.couleur + (f.filet ? `/${f.filet}` : ""),
        W = coupe ? 58 : f.filet ? 40 : 24,
        x = p[0] + p[2] * (14 + W / 2),
        hex = COULEURS[f.couleur][1];
      s += `<g pointer-events="none"><rect x="${x - W / 2}" y="${p[1] - 8.5}" width="${W}" height="17" rx="3" fill="${hex}" stroke="${bord(hex)}"/>
        <text x="${x}" y="${p[1] + 4.3}" text-anchor="middle" font-size="12" font-weight="600" fill="${inkOn(hex)}">${txt}</text></g>`;
    }
  return s;
}

export const DEFS = `<defs><pattern id="tresse" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 0L8 8M8 0L0 8" stroke="#5c636a" stroke-width="1.1"/></pattern>
  <pattern id="grille" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.2" r="1.2" fill="var(--dot)"/></pattern></defs>`;

export function cadre() {
  if (!E.S.connecteurs.length) return [0, 0, 600, 300];
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const c of E.S.connecteurs) {
    x0 = Math.min(x0, c.x - 14);
    y0 = Math.min(y0, c.y - 50);
    x1 = Math.max(x1, c.x + largeur(c) + 14);
    y1 = Math.max(y1, c.y + hauteur(c) + 14);
  }
  for (const b of traces().faisceaux) {
    y0 = Math.min(y0, b.my - b.h / 2 - 8);
    y1 = Math.max(y1, b.my + b.h / 2 + 38);
    x0 = Math.min(x0, b.mx - b.long / 2 - 10);
    x1 = Math.max(x1, b.mx + b.long / 2 + 10);
  }
  return [x0, y0, x1 - x0, y1 - y0];
}
// SVG complet du plan, sans interaction
let numero = 0;
export function svgPlan(attributs = "") {
  // Identifiant propre à chaque SVG : un motif défini dans une page masquée ne s'affiche plus nulle part.
  const motif = `tresse${++numero}`;
  const contenu = (DEFS + scene(true))
    .replace('id="tresse"', `id="${motif}"`)
    .replaceAll("url(#tresse)", `url(#${motif})`)
    .replace('id="grille"', `id="grille${numero}"`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${cadre().join(" ")}" ${attributs}>${contenu}</svg>`;
}
