// Dessin du plan en SVG : positions, tracé des fils, connecteurs.
import {
  E,
  COULEURS,
  conn,
  typeDe,
  estEpissure,
  filsDe,
  GAINES,
  liaison,
  nomCouleur,
  nomType,
  genreDe,
  numero as numeroBroche,
  repereBroche,
  visibles,
  esc,
  fr,
  pluriel,
} from "./etat.js";
import { tr } from "./langue.js";
import { shade, lum, inkOn } from "./illustrations.js";
import { FORMES } from "./formes.js";
import { calculer, a, longueurPx } from "./trace.js";

export const ROW = 30; // hauteur d'une broche
export const LARGEUR = 162; // bout qui s'emboîte compris
const epaisseur = (f) => (f.awg <= 14 ? 9 : f.awg <= 18 ? 7.5 : f.awg <= 24 ? 6 : 5);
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

export const traces = () => calculer(point, hauteur);

function corpsEpissure(t) {
  if (t.dispo === "bout")
    return `<rect x="3" y="6" width="46" height="18" rx="4" fill="${t.couleur}" stroke="${shade(t.couleur, -0.38)}"/><path d="M14 6v18M38 6v18" stroke="${shade(t.couleur, -0.3)}" stroke-width="3"/>`;
  if (t.dispo === "wago") {
    const l = 42 / t.capacite;
    return `<rect x="3" y="3" width="46" height="24" rx="3" fill="${t.couleur}" stroke="#737a80"/>${Array.from({ length: t.capacite }, (_, i) => `<rect x="${5.6 + i * l}" y="10" width="${l - 1.2}" height="14" rx="1.5" fill="#ee7a1c" stroke="#a04c0c" stroke-width=".8"/>`).join("")}`;
  }
  return '<rect x="3" y="5" width="46" height="20" rx="8" fill="#2a2d31" stroke="#777e85"/><path d="M10 10H42" stroke="#5c636a" stroke-width="2"/>';
}
function dessinEpissure(c, statique) {
  const choisi = !statique && E.sel?.t === "conn" && E.sel.id === c.id,
    arme = E.arme?.id === c.id;
  const attr = (x) => (x ? `data-pin="${c.id}:0" tabindex="0" role="button" aria-label="${tr("Épissure {0}", c.id)}"` : "");
  return `<g ${statique ? "" : `data-node="${c.id}"`} transform="translate(${c.x} ${c.y})">
    ${choisi ? '<rect x="-14" y="-24" width="80" height="60" rx="8" fill="none" stroke="var(--acc)" stroke-width="2"/>' : ""}
    <rect x="0" y="-20" width="52" height="20" fill="transparent"/>
    <text x="26" y="-6" text-anchor="middle" font-size="14" font-weight="600" fill="var(--ink)">${c.id}</text>
    ${corpsEpissure(typeDe(c))}
    ${[0, 52].map((x) => `<g ${attr(!statique)} class="${arme ? "armed" : ""}"><circle cx="${x}" cy="15" r="13" fill="transparent"/><circle class="ring" cx="${x}" cy="15" r="5" fill="var(--sheet)" stroke="var(--mute)" stroke-width="1.6"/></g>`).join("")}
  </g>`;
}

// Le bout qui s'emboîte, à gauche du boîtier (x de 0 à BOUT), fils à droite. Le dessin suit la vraie forme :
// broches nues, broches dans une collerette, nez percé, coque métal, fiche ou cosse.
const BOUT = 34,
  OR = "#c9a552",
  OR_BORD = "#6d541b",
  METAL = "#c3c9ce",
  METAL_BORD = "#737a80",
  NOIR = "#0c0d0e";
const tige = (y, x0, x1 = BOUT, h = 7) =>
  `<path d="M${x1} ${y - h / 2}H${x0 + 5}L${x0} ${y - h / 4}V${y + h / 4}L${x0 + 5} ${y + h / 2}H${x1}Z" fill="${OR}" stroke="${OR_BORD}" stroke-width=".8"/><path d="M${x1} ${y - h / 5}H${x0 + 5}" stroke="#f0d998" stroke-width="1.2"/>`;
const trou = (y, x, l = 18) =>
  `<rect x="${x}" y="${y - 6.5}" width="${l}" height="13" fill="${NOIR}"/><path d="M${x + 3} ${y - 4}H${x + l}M${x + 3} ${y + 4}H${x + l}" stroke="${OR}" stroke-width="2"/>`;
function dessinBout(t, genre, H, ys, trait) {
  const c = t.couleur,
    male = genre === "M",
    boite = (x, y, w, h, fond, bord, r = 2) =>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fond}" stroke="${bord}"/>`;
  if (t.style === "ffc")
    return `${boite(4, 1, 31, H - 2, "#3f7fe0", "#1d4fa0", 0)}${ys.map((y) => `<path d="M4 ${y}H${BOUT}" stroke="#eef1f3" stroke-width="10"/>`).join("")}`;
  if (t.style === "dup") return male ? ys.map((y) => tige(y, 0)).join("") : ys.map((y) => trou(y, 0)).join("");
  if (t.style === "cosse") {
    const y = H / 2;
    if (/^embout/.test(t.dispo)) {
      const h = t.dispo === "embout2" ? 15 : 10;
      return `${boite(1, y - h / 2, 34, h, METAL, METAL_BORD, 1)}<path d="M4 ${y - h / 4}H30" stroke="#fff" stroke-width="1.6"/>`;
    }
    if (t.dispo === "ronde")
      return male
        ? `<path d="M${BOUT} ${y - 5}H8Q1 ${y - 5} 1 ${y}Q1 ${y + 5} 8 ${y + 5}H${BOUT}Z" fill="${METAL}" stroke="${METAL_BORD}"/><path d="M11 ${y - 5}v10" stroke="${METAL_BORD}"/>`
        : `${boite(4, y - 10, 31, 20, c, trait)}<rect x="4" y="${y - 5}" width="22" height="10" fill="${NOIR}" stroke="${METAL}"/>`;
    if (t.dispo === "croco")
      return [-1, 1]
        .map(
          (k) =>
            `<path d="M${BOUT} ${y + k * 2}V${y + k * 11}L24 ${y + k * 11}L1 ${y + k * 4}l3 ${-k * 3}l3 ${k * 3}l3 ${-k * 3}l3 ${k * 3}l3 ${-k * 3}l3 ${k * 3}Z" fill="${METAL}" stroke="${METAL_BORD}"/>`,
        )
        .join("");
    if (t.dispo === "grip")
      return [5, 3]
        .map(
          (l, i) =>
            `<path d="M${BOUT} ${y}H9Q3 ${y} 3 ${y + 5}Q3 ${y + 10} 9 ${y + 10}" fill="none" stroke="${i ? METAL : METAL_BORD}" stroke-width="${l}"/>`,
        )
        .join("");
    if (t.dispo === "oeillet")
      return `<path d="M${BOUT} ${y - 5}H24V${y + 5}H${BOUT}Z" fill="${METAL}"/><circle cx="14" cy="${y}" r="9" fill="none" stroke="${METAL_BORD}" stroke-width="9"/><circle cx="14" cy="${y}" r="9" fill="none" stroke="${METAL}" stroke-width="7"/>`;
    if (t.dispo === "fourche")
      return `<path d="M${BOUT} ${y - 5}H27Q23 ${y - 13} 15 ${y - 13}H1V${y - 6}H15Q20 ${y - 6} 20 ${y}Q20 ${y + 6} 15 ${y + 6}H1V${y + 13}H15Q23 ${y + 13} 27 ${y + 5}H${BOUT}Z" fill="${METAL}" stroke="${METAL_BORD}"/>`;
    return male
      ? `<path d="M${BOUT} ${y - 8}H5L1 ${y - 4}V${y + 4}L5 ${y + 8}H${BOUT}Z" fill="${METAL}" stroke="${METAL_BORD}"/><circle cx="11" cy="${y}" r="2.4" fill="${NOIR}"/>`
      : `${boite(2, y - 11, 32, 22, METAL, METAL_BORD, 1)}<path d="M2 ${y - 5}H28M2 ${y + 5}H28" stroke="${METAL_BORD}" stroke-width="2.6"/>`;
  }
  if (t.style === "fiche" || t.style === "jack") {
    const y = H / 2;
    if (!male)
      return `${boite(6, y - 13, 28, 26, METAL, METAL_BORD)}<rect x="6" y="${y - 6}" width="24" height="12" fill="${NOIR}"/>`;
    if (t.style === "jack")
      return `${boite(2, y - 7, 32, 14, METAL, METAL_BORD, 1)}<rect x="2" y="${y - 3}" width="7" height="6" fill="${NOIR}"/>`;
    if (t.dispo === "rca") return `${tige(y, 0, 18, 8)}${boite(14, y - 12, 20, 24, OR, OR_BORD)}`;
    if (t.dispo === "bnc")
      return `${tige(y, 0, 12, 4)}${boite(9, y - 13, 26, 26, METAL, METAL_BORD)}<path d="M9 ${y + 4}H18Q22 ${y + 4} 22 ${y - 1}" fill="none" stroke="${METAL_BORD}" stroke-width="3"/>`;
    if (t.dispo === "sma")
      return `${tige(y, 0, 12, 4)}${boite(9, y - 11, 26, 22, OR, OR_BORD)}<path d="M9 ${y - 4}H${BOUT}M9 ${y + 4}H${BOUT}" stroke="${OR_BORD}"/>`;
    if (t.dispo === "ufl") return `${boite(16, y - 4, 18, 8, OR, OR_BORD, 1)}${boite(3, y - 9, 16, 18, OR, OR_BORD, 4)}`;
    if (t.dispo === "banane")
      return `<path d="M${BOUT} ${y - 4}H28Q17 ${y - 10} 6 ${y - 4}Q1 ${y} 6 ${y + 4}Q17 ${y + 10} 28 ${y + 4}H${BOUT}Z" fill="${OR}" stroke="${OR_BORD}"/>`;
    const bagues = { jack2: [13], jack3: [13, 21], jack4: [12, 19, 26] }[t.dispo] || [];
    return `<path d="M${BOUT} ${y - 6}H10L8 ${y - 4}L1 ${y - 1.5}V${y + 1.5}L8 ${y + 4}L10 ${y + 6}H${BOUT}Z" fill="${OR}" stroke="${OR_BORD}"/>${bagues.map((x) => `<rect x="${x}" y="${y - 6.5}" width="2.6" height="13" fill="${NOIR}"/>`).join("")}`;
  }
  // Fiches à coque métal : USB, HDMI, Sub-D, XLR, ronds…
  if (t.style === "db9" || (t.style === "forme" && !/^rj/.test(t.dispo) && !FORMES[t.dispo]?.pl))
    return male
      ? `${boite(4, 4, 31, H - 8, METAL, METAL_BORD)}<path d="M8 8H${BOUT}" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>`
      : `${boite(16, 1, 19, H - 2, METAL, METAL_BORD)}<rect x="16" y="6" width="13" height="${H - 12}" fill="${NOIR}"/>`;
  if (/^rj/.test(t.dispo))
    return `${boite(3, 3, 32, H - 6, shade(c, 0.1), trait)}${ys.map((y) => `<path d="M6 ${y}H22" stroke="${OR}" stroke-width="3"/>`).join("")}`;
  if (male)
    // Collerette vue en coupe : on voit les broches au fond
    return `${boite(2, 0.5, 34, H - 1, c, trait)}<rect x="2" y="4" width="32" height="${H - 8}" fill="${shade(c, lum(c) < 90 ? -0.55 : -0.72)}"/>${ys.map((y) => tige(y, 8)).join("")}`;
  return `${boite(8, 3.5, 28, H - 7, shade(c, lum(c) < 90 ? 0.1 : -0.06), trait)}${ys.map((y) => trou(y, 8)).join("")}`;
}

function dessinConnecteur(c, statique) {
  if (estEpissure(c)) return dessinEpissure(c, statique);
  const t = typeDe(c),
    H = hauteur(c),
    f = c.flip,
    X = (x) => (f ? LARGEUR - x : x), // tout est pensé fils à droite, puis retourné
    genre = genreDe(c) || (/^(forme|fiche)$/.test(t.style) ? "M" : "F"),
    nu = t.style === "nu",
    plein = (t.style === "dup" && genre === "F") || t.style === "bor" || c.type === "gen",
    aBout = !nu && !(t.style === "bor" && !t.genres) && c.type !== "gen",
    x0 = nu || plein ? 0 : BOUT,
    choisi = !statique && E.sel?.t === "conn" && E.sel.id === c.id,
    trait = lum(t.couleur) < 90 ? "#777e85" : shade(t.couleur, -0.38),
    encre = nu ? "var(--ink)" : inkOn(t.couleur),
    ax = X(0),
    [debut, fin] = f ? ["end", "start"] : ["start", "end"],
    lignes = [...visibles(c).entries()],
    ys = lignes.filter(([, i]) => i !== c.n).map(([rang]) => ROW * (rang + 0.5));
  let s = `<g ${statique ? "" : `data-node="${c.id}"`} transform="translate(${c.x} ${c.y})">`;
  if (choisi)
    s += `<rect x="-9" y="-46" width="${LARGEUR + 18}" height="${H + 55}" rx="8" fill="none" stroke="var(--acc)" stroke-width="2"/>`;
  s += `<rect x="0" y="-42" width="${LARGEUR}" height="${H + 42}" fill="transparent"/>
    <text x="${ax}" y="-25" text-anchor="${debut}" font-size="17" font-weight="600" fill="var(--ink)">${c.id}</text>
    <text x="${ax}" y="-8" text-anchor="${debut}" font-size="13" fill="var(--mute)">${esc(nomType(c))}${c.compact ? `, ${tr("{0} sur {1}", visibles(c).length, c.n)}` : t.min === t.max ? "" : `, ${pluriel(c.n, "pt")}`}</text>
    <g ${f ? `transform="translate(${LARGEUR} 0) scale(-1 1)"` : ""}>`;
  const bout = aBout ? dessinBout(t, genre, H, ys, trait) : "";
  if (!plein) s += bout;
  s += `<rect x="${x0}" y="0" width="${LARGEUR - x0}" height="${H}" rx="3" fill="${nu ? "var(--panel)" : t.couleur}" stroke="${nu ? "var(--line)" : trait}"/>`;
  if (plein) s += bout;
  if (t.verrou && !nu)
    s += `<rect x="${x0 + 8}" y="-3" width="34" height="4" rx="1.5" fill="${shade(t.couleur, lum(t.couleur) < 90 ? 0.2 : -0.1)}" stroke="${trait}"/>`;
  s += "</g>";
  for (const [rang, i] of lignes) {
    const coque = i === c.n,
      y = ROW * (rang + 0.5),
      bx = X(LARGEUR + 7),
      nom = coque ? tr("Coque") : (c.noms[i] || "").slice(0, 12);
    const arme = !statique && E.arme?.id === c.id && E.arme.i === i;
    if (rang) s += `<path d="M${X(x0)} ${ROW * rang}H${X(LARGEUR)}" stroke="${nu ? "var(--line)" : trait}" stroke-opacity=".6"/>`;
    s += `<g ${statique ? "" : `data-pin="${c.id}:${i}" tabindex="0" role="button" aria-label="${coque ? tr("{0} coque", c.id) : tr("{0} broche {1} {2}", c.id, numeroBroche(c, i), esc(c.noms[i]))}"`} class="${arme ? "armed" : ""}">
      <rect x="${f ? -16 : LARGEUR - 42}" y="${y - ROW / 2}" width="58" height="${ROW}" fill="transparent"/>`;
    if (coque)
      s += `<path d="M${X(LARGEUR - 14)} ${y}H${bx}" stroke="#737a80" stroke-width="11"/><path d="M${X(LARGEUR - 14)} ${y}H${bx}" stroke="#b4bac0" stroke-width="9"/><path d="M${X(LARGEUR - 14)} ${y}H${bx}" stroke="#7f868c" stroke-width="9" stroke-dasharray="1.6 3"/>`;
    else if (nu) s += `<path d="M${X(LARGEUR - 14)} ${y}H${bx}" stroke="#c98b4e" stroke-width="4"/>`;
    else if (t.style === "bor")
      s += `<circle cx="${X(LARGEUR - 15)}" cy="${y}" r="8" fill="#cfd4d8" stroke="#6f767c"/><path d="M${X(LARGEUR - 15) - 5} ${y + 3.5}l10 -7" stroke="#5a6167" stroke-width="2.2"/>`;
    else
      s += `<rect x="${X(LARGEUR - 15) - 7}" y="${y - 4.5}" width="14" height="9" rx="1" fill="${NOIR}"/><rect x="${X(LARGEUR - 15) - 5}" y="${y - 2}" width="10" height="4" fill="${OR}"/>`;
    s += `<circle class="ring" cx="${bx}" cy="${y}" r="6" fill="var(--sheet)" stroke="var(--mute)" stroke-width="1.6"/></g>
      <text x="${X(BOUT + 7)}" y="${y + 4.5}" font-size="13" text-anchor="${debut}" fill="${nu ? "var(--mute)" : encre}" fill-opacity="${nu ? 1 : 0.78}">${coque ? "" : esc(numeroBroche(c, i))}</text>
      <text x="${X(LARGEUR - 28)}" y="${y + 4.5}" font-size="${nom.length > 9 ? 11.5 : 14}" font-weight="600" text-anchor="${fin}" fill="${encre}">${esc(nom)}</text>`;
  }
  return s + "</g>";
}

// Un tube autour d'un ou plusieurs fils : des traits épais, et ce qu'il faut pour combler entre eux.
function manchon(morceaux, w, fond, bord, motif, plus = "") {
  const tri = [...morceaux].sort((u, v) => {
      const m = u.length >> 1;
      return Math.abs(u[m][1] - v[m][1]) > 1 ? u[m][1] - v[m][1] : u[m][0] - v[m][0];
    }),
    n = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`,
    traits = tri.map((l) => `<path d="M${l.map(n).join("L")}" fill="none"/>`).join(""),
    pleins = tri
      .slice(1)
      .map((l, i) => `<path d="M${tri[i].map(n).join("L")}L${[...l].reverse().map(n).join("L")}Z"/>`)
      .join(""),
    couche = (c, e, t) =>
      `<g stroke="${c}" stroke-width="${e}" stroke-linejoin="round">${traits}</g><g fill="${c}" stroke="${c}" stroke-width="${t}">${pleins}</g>`;
  return `${plus}${couche(bord, w + 2, 2)}${couche(fond, w, 0)}${motif ? couche(`url(#${motif})`, w, 0) : ""}`;
}
function dessinGaine({ g, morceaux, enveloppe, epissure }, statique) {
  const choisie = !statique && E.sel?.t === "gaine" && E.sel.id === g.id,
    w = Math.max(...filsDe(g).map(epaisseur)) + 9,
    texte = `${fr(g.longueur)} cm`,
    [fond, bord] = g.gaine === "nappe" ? ["#c3c8cc", "#8c9399"] : ["#2a2d31", "#777e85"],
    motif = g.gaine === "tress" ? "tresse" : "";
  let s = "",
    x,
    y,
    dedans = false;
  if (enveloppe) {
    const [ex, ey, el, eh] = enveloppe,
      r = `x="${ex}" y="${ey}" width="${el}" height="${eh}" rx="9"`;
    // On voit au travers : il y a une épissure dedans
    s = `<rect ${r} fill="${fond}" fill-opacity=".28" stroke="${choisie ? "var(--acc)" : bord}" stroke-width="2"/>${motif ? `<rect ${r} fill="url(#tresse)" opacity=".5"/>` : ""}`;
    [x, y] = [ex + el / 2, ey - 6];
  } else {
    const corps = epissure ? [Array.from({ length: 2 }, (_, k) => [epissure.x + k * 52, epissure.y + 15])] : [];
    if (choisie) s += manchon([...morceaux, ...corps], w + 7, "var(--acc)", "var(--acc)");
    s += corps.length ? manchon(corps, Math.max(w, 26), fond, bord, motif) : "";
    s += manchon(morceaux, w, fond, bord, motif);
    const pts = morceaux.flat(),
      xs = morceaux.flatMap((l) => l.slice(l.length * 0.15, l.length * 0.85 + 1)).map((p) => p[0]),
      ys = pts.map((p) => p[1]),
      m = morceaux.map((l) => l[l.length >> 1]),
      coeur = morceaux.map((l) => l.slice(l.length * 0.3, l.length * 0.7 + 1)),
      plat = coeur.every((l) => Math.abs(l[0][1] - l[l.length - 1][1]) < 8);
    x = m.reduce((t, p) => t + p[0], 0) / m.length;
    dedans = plat && !epissure && Math.max(...xs) - Math.min(...xs) > texte.length * 5.4;
    y = dedans ? m.reduce((t, p) => t + p[1], 0) / m.length + 4 : epissure ? epissure.y + 44 : Math.min(...ys) - w / 2 - 5;
    if (epissure) x = epissure.x + 26;
  }
  const note =
    g.gaine === "nappe"
      ? ""
      : `<text x="${x}" y="${y}" text-anchor="middle" font-size="11.5" font-weight="600" fill="${dedans ? "#fff" : "var(--ink)"}" stroke="${dedans ? fond : "var(--sheet)"}" stroke-width="4" paint-order="stroke">${texte}</text>`;
  return `<g ${statique ? "" : `data-gaine="${g.id}" tabindex="0" role="button" aria-label="${GAINES[g.gaine]} ${g.id}, ${texte}" style="cursor:pointer"`}>${s}${note}</g>`;
}

// Le plan complet. statique = pour la fiche, les vignettes et les exports.
export function scene(statique) {
  const { chemins, lignes, departs, faisceaux, gaines } = traces();
  // Les plus grosses gaines dessous, les nappes sous leurs fils
  const ordre = [...gaines].sort((u, v) => v.g.fils.length - u.g.fils.length || v.g.longueur - u.g.longueur);
  let s = ordre
    .filter((x) => x.g.gaine === "nappe")
    .map((x) => dessinGaine(x, statique))
    .join("");
  // Tresse de blindage, derrière les fils
  for (const b of faisceaux) if (b.tresse) s += manchon(b.tresse, 15, "#b4bac0", "#7f868c", "tresse");
  for (const f of E.S.fils) {
    const d = chemins[f.id],
      choisi = !statique && E.sel?.t === "fil" && E.sel.id === f.id;
    const e = epaisseur(f),
      hex = COULEURS[f.couleur][1],
      tresse = f.couleur === "SH";
    s += `<g ${statique ? "" : `data-wire="${f.id}" tabindex="0" role="button" aria-label="${tr("Fil {0}, {1} vers {2}", nomCouleur(f), repereBroche(conn(f.de), f.deB), repereBroche(conn(f.vers), f.versB))}"`} fill="none">
      <path class="halo" d="${d}" stroke="${choisi ? "var(--acc)" : "transparent"}" stroke-width="${e + 8}"/>
      <path d="${d}" stroke="${bord(hex)}" stroke-width="${e + 1.6}"/><path d="${d}" stroke="${hex}" stroke-width="${e}"/>
      ${tresse ? `<path d="${d}" stroke="#7f868c" stroke-width="${e}" stroke-dasharray="1.6 3"/>` : ""}${f.filet ? `<path d="${d}" stroke="${COULEURS[f.filet][1]}" stroke-width="${e * 0.45}" stroke-dasharray="12 9"/>` : ""}</g>`;
  }
  s += ordre
    .filter((x) => x.g.gaine !== "nappe")
    .map((x) => dessinGaine(x, statique))
    .join("");
  for (const b of faisceaux) {
    const longueurs = b.liaisons.map((l) => liaison(l).longueur),
      [min, max] = [Math.min(...longueurs), Math.max(...longueurs)],
      etiquette = `${min === max ? fr(min) : tr("{0} à {1}", fr(min), fr(max))} cm`,
      le = Math.max(62, etiquette.length * 6.6 + 18),
      x = b.ancre === "start" ? b.lx : b.ancre === "end" ? b.lx - le : b.lx - le / 2;
    s += `<g ${statique ? "" : `data-seg="${b.cle}" style="cursor:pointer"`}><rect x="${x}" y="${b.ly}" width="${le}" height="23" rx="5" fill="var(--panel)" stroke="var(--line)"/>
      <text x="${x + le / 2}" y="${b.ly + 16}" text-anchor="middle" font-size="14" font-weight="600" fill="var(--ink)">${etiquette}</text></g>`;
  }
  for (const c of E.S.connecteurs) s += dessinConnecteur(c, statique);
  // Code couleur au pied de chaque fil, pour rester lisible en noir et blanc
  const poses = new Set();
  for (const f of E.S.fils)
    for (const [id, i] of [
      [f.de, f.deB],
      [f.vers, f.versB],
    ]) {
      const c = conn(id),
        k = `${id}:${i}`;
      if (estEpissure(c) || poses.has(k)) continue;
      poses.add(k);
      const coupe = f.coupe && f[f.coupe] === id,
        txt = coupe ? tr("non relié") : f.couleur + (f.filet ? `/${f.filet}` : ""),
        W = coupe ? 58 : f.filet ? 40 : 24,
        l = lignes[f.id],
        P = longueurPx(l),
        depart = departs[f.id] === id,
        // Après la gaine posée au ras du connecteur, s'il reste de la place
        cache = Math.max(0, ...gaines.filter((x) => x.place === id).map((x) => x.bouts[f.id] || 0)),
        s0 = (cache && cache + W + 10 < P * 0.45 ? cache - 6 : 0) + 14 + W / 2;
      if (s0 > P * 0.5 && f.vers === id) continue; // trop court pour deux étiquettes
      const ou = (s) => a(l, depart ? Math.min(s, P / 2) : P - s),
        loin = ou(s0),
        // Si le fil a déjà trop plongé, l'étiquette reste au pied, par-dessus la gaine
        [x, y] = cache && Math.abs(loin[1] - ou(0)[1]) > 9 ? ou(14 + W / 2) : loin,
        hex = COULEURS[f.couleur][1];
      s += `<g pointer-events="none"><rect x="${x - W / 2}" y="${y - 8.5}" width="${W}" height="17" rx="3" fill="${hex}" stroke="${bord(hex)}"/>
        <text x="${x}" y="${y + 4.3}" text-anchor="middle" font-size="12" font-weight="600" fill="${inkOn(hex)}">${txt}</text></g>`;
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
  const { faisceaux, lignes, gaines } = traces();
  const compte = (x, y, m = 0) => {
    x0 = Math.min(x0, x - m);
    x1 = Math.max(x1, x + m);
    y0 = Math.min(y0, y - m);
    y1 = Math.max(y1, y + m);
  };
  for (const l of Object.values(lignes)) for (const [x, y] of l) compte(x, y, 16);
  for (const b of faisceaux) {
    const l = b.ancre === "start" ? 90 : b.ancre === "end" ? -90 : 0;
    compte(b.lx + l, b.ly + 28);
  }
  for (const { enveloppe: v } of gaines)
    if (v) {
      compte(v[0], v[1] - 18);
      compte(v[0] + v[2], v[1] + v[3] + 4);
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
