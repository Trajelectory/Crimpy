// Contenu du panneau de droite : câble, fil ou connecteur sélectionné, et résultat des contrôles.
import {
  E,
  TEINTES,
  GENRES,
  genreDe,
  numero,
  AWG,
  GAINES,
  conn,
  fil,
  typeDe,
  estEpissure,
  seColore,
  repereBroche,
  cleLiaison,
  cles,
  COULEURS,
  gaine,
  appuis,
  placeDe,
  liaisonsDe,
  gainesDuFil,
  couverture,
  nomCouleur,
  nomLiaison,
  liaison,
  longueurCoupe,
  chute,
  esc,
  fr,
  pluriel,
} from "./etat.js";
import { tr } from "./langue.js";
import { controler } from "./controles.js";
import { face, inkOn } from "./illustrations.js";

export const options = (liste, valeur) =>
  liste
    .map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(valeur) ? "selected" : ""}>${esc(l)}</option>`)
    .join("");
const sections = (v) =>
  options(
    Object.keys(AWG).map((a) => [a, `AWG ${a} (${fr(AWG[a][0], 2)} mm²)`]),
    v,
  );

const blocLiaison = (cle) => {
  const g = liaison(cle);
  return `<div class="segm"><b>${nomLiaison(cle)}</b>
    <label class="f">${tr("Longueur (cm)")}<span class="len"><input type="range" min="2" max="200" data-longueur="${cle}" value="${g.longueur}" aria-label="${tr("Longueur {0}", cle)}">
    <input type="number" min="0.5" max="100000" step="0.5" data-longueur="${cle}" value="${g.longueur}" aria-label="${tr("Longueur en cm {0}", cle)}"></span></label></div>`;
};
const nomPlace = (x) => (!x ? tr("Au milieu") : estEpissure(conn(x)) ? tr("Sur {0}", x) : tr("Contre {0}", x));
// Gaines existantes et boutons pour en ajouter. creer : [cible, texte]
const blocGaines = (l, creer) =>
  `<div class="segm"><b>${tr("Gaines")}</b>${l
    .map(
      (g) =>
        `<button class="ligne" data-aller="${g.id}" data-quoi="gaine"><span>${g.id}, ${GAINES[g.gaine]}</span><span class="mut">${g.gaine === "nappe" ? "" : `${fr(g.longueur)} cm, `}${nomPlace(placeDe(g)).toLowerCase()}</span></button>`,
    )
    .join("")}${creer.map(([k, t]) => `<button data-act="gaine-creer" data-cible="${k}">${t}</button>`).join("")}</div>`;

function panneauGaine(g) {
  const nappe = g.gaine === "nappe",
    place = placeDe(g),
    longueurs = [...new Set(liaisonsDe(g).map((c) => liaison(c).longueur))],
    parLiaison = cles().map((c) => [c, E.S.fils.filter((f) => cleLiaison(f) === c)]);
  return `<div><h2>${tr("Gaine {0}", g.id)}</h2><span class="mut">${couverture(g)}</span></div>
  <label class="f">${tr("Protection")}<select data-g="gaine">${options(Object.entries(GAINES), g.gaine)}</select></label>
  ${
    nappe
      ? `<span class="mut">${tr("Une nappe fait toute la longueur de ses fils.")}</span>`
      : `<div class="two"><label class="f">${tr("Gaine (cm)")}<input type="number" min="0.1" max="100000" step="0.5" data-g="longueur" value="${g.longueur}"></label>
  <label class="f">${tr("Fils (cm)")}<input type="number" min="0.5" max="100000" step="0.5" data-g="fils" value="${longueurs.length === 1 ? longueurs[0] : ""}" placeholder="${tr("variable")}"></label></div>
  <div class="two"><label class="f">${tr("Position")}<select data-g="place">${options(
    ["", ...appuis(g)].map((x) => [x, nomPlace(x)]),
    place,
  )}</select></label>${place && !estEpissure(conn(place)) ? `<label class="f">${tr("Écart (cm)")}<input type="number" min="0" max="100000" step="0.5" data-g="ecart" value="${g.ecart}"></label>` : ""}</div>`
  }
  <div class="f"><span class="mut">${tr("Fils dans la gaine")}</span>${parLiaison
    .map(([c, l]) => {
      const n = l.filter((f) => g.fils.includes(f.id)).length;
      return `<label class="ck"><input type="checkbox" data-gl="${c}" ${n === l.length ? "checked" : ""}>${nomLiaison(c)}${n && n < l.length ? ` (${n}/${l.length})` : ""}</label>${
        l.length > 1
          ? `<div class="brins">${l.map((f) => `<label title="${nomCouleur(f)}, ${repereBroche(conn(f.de), f.deB)}"><input type="checkbox" data-gf="${f.id}" ${g.fils.includes(f.id) ? "checked" : ""}><span style="background:${COULEURS[f.couleur][1]};color:${inkOn(COULEURS[f.couleur][1])}">${f.couleur}</span></label>`).join("")}</div>`
          : ""
      }`;
    })
    .join("")}</div>
  <button data-act="supprimer">${tr("Supprimer la gaine")}</button>`;
}

export function specs(t, genre = t.genre) {
  const l = [];
  if (t.pas) l.push([tr("Pas"), `${fr(t.pas, 2)} mm`]);
  if (t.courant != null) l.push([tr("Courant max par contact"), `${fr(t.courant)} A`]);
  if (t.tension != null) l.push([tr("Tension max"), `${fr(t.tension)} V`]);
  l.push([tr("Fils acceptés"), `AWG ${t.awg[0] === t.awg[1] ? t.awg[0] : tr("{0} à {1}", ...t.awg)}`]);
  // Les références du catalogue sont celles du genre par défaut
  const refs = !t.genres || genre === t.genre;
  if (refs && t.boitier) l.push([tr("Boîtier"), esc(t.boitier)]);
  for (const c of refs ? t.contacts : []) l.push([tr("Contact AWG {0} à {1}", ...c.awg), esc(c.ref)]);
  return `<dl class="kv">${l.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}
    ${t.brochage ? `<dt>${tr("Brochage")}</dt><dd class="o">${tr("standard, recoupé en ligne")}</dd>` : ""}<dt>${tr("Valeurs")}</dt><dd class="${t.verifie ? "o" : "w"}">${t.verifie ? tr("vérifiées") : tr("à confirmer")}</dd></dl>
    ${t.datasheet ? `<a href="${esc(t.datasheet)}" target="_blank" rel="noopener">${tr("Ouvrir la datasheet")}</a>` : ""}`;
}

const gainesDe = (f) => {
  const c = cleLiaison(f),
    plusieurs = E.S.fils.filter((x) => cleLiaison(x) === c).length > 1;
  return blocGaines(gainesDuFil(f), [
    ["fil", tr("Gaine sur ce fil")],
    ...(plusieurs ? [["liaison", tr("Gaine sur {0}", nomLiaison(c))]] : []),
    ...(cles().length > 1 ? [["tous", tr("Gaine sur tous les fils")]] : []),
  ]);
};
// Tous les types, rangés par famille. Une épissure ne se change que contre une autre épissure.
const choixType = (c) => {
  const epi = estEpissure(c),
    g = new Map();
  for (const t of E.types.values())
    if ((t.style === "epi") === epi) g.set(t.famille, [...(g.get(t.famille) || []), [t.id, t.nom]]);
  return `<label class="f">${tr("Type")}<select data-conn="type">${E.types.has(c.type) ? "" : options([[c.type, c.type]], c.type)}${[...g].map(([k, l]) => `<optgroup label="${esc(k)}">${options(l, c.type)}</optgroup>`).join("")}</select></label>`;
};
function panneauFil(f) {
  const a = conn(f.de),
    b = conn(f.vers);
  return `<div><h2>${f.couleur === "SH" ? tr("Tresse de blindage") : tr("Fil {0}", E.S.fils.indexOf(f) + 1)}</h2><span class="mut">${tr("{0} vers {1}", `${repereBroche(a, f.deB)} ${esc(a.noms[f.deB])}`, `${repereBroche(b, f.versB)} ${esc(b.noms[f.versB])}`)}</span></div>
  <div class="f"><span class="mut">${tr("Couleur")}</span><div class="sw">${TEINTES.map(
    ([k, [n, c]]) =>
      `<button data-couleur="${k}" style="background:${c};color:${inkOn(c)}" aria-label="${n}" title="${n}" aria-pressed="${f.couleur === k}">${k}</button>`,
  ).join(
    "",
  )}</div><button data-couleur="SH" class="tresse" aria-pressed="${f.couleur === "SH"}">${tr("Tresse de blindage")}</button></div>
  ${
    f.couleur === "SH"
      ? `<label class="f">${tr("Reliée")}<select data-fil="coupe">${options(
          [
            ["", tr("Aux deux bouts")],
            ["vers", tr("Seulement côté {0}", f.de)],
            ["de", tr("Seulement côté {0}", f.vers)],
          ],
          f.coupe,
        )}</select></label>${blocLiaison(cleLiaison(f))}${gainesDe(f)}<button data-act="supprimer">${tr("Supprimer la tresse")}</button>`
      : `
  <div class="two"><label class="f">${tr("Filet")}<select data-fil="filet">${options(
    [["", tr("Aucun")], ...TEINTES.filter(([k]) => k !== f.couleur).map(([k, v]) => [k, v[0]])],
    f.filet,
  )}</select></label>
  <label class="f">${tr("Paire torsadée")}<select data-fil="paire">${options([["", tr("Non")], ..."ABCDEFGH".split("").map((p) => [p, tr("Paire {0}", p)])], f.paire)}</select></label></div>
  <div class="two"><label class="f">${tr("Section")}<select data-fil="awg">${sections(f.awg)}</select></label><label class="f">${tr("Courant (A)")}<input type="number" min="0" max="1000" step="0.1" data-fil="courant" value="${f.courant}"></label></div>
  <dl class="kv" id="calc"></dl>${blocLiaison(cleLiaison(f))}${gainesDe(f)}<button data-act="supprimer">${tr("Supprimer le fil")}</button>`
  }`;
}

// Pastilles de couleur d'un connecteur. La première rend celle du catalogue.
export const teintesConn = (t, choisie) =>
  `<div class="f"><span class="mut">${tr("Couleur")}</span><div class="sw">${TEINTES.map(
    ([k, [n, c]]) =>
      `<button data-teinte="${k}" style="background:${c};color:${inkOn(c)}" aria-label="${n}" title="${n}" aria-pressed="${choisie === k}">${k}</button>`,
  ).join("")}</div><button data-teinte="" aria-pressed="${!choisie}">${tr("Couleur d'origine")}</button></div>`;

function panneauConnecteur(c) {
  const t = typeDe(c),
    repere = `<label class="f">${tr("Repère")}<input id="repere" value="${c.id}" maxlength="20" spellcheck="false"></label>`;
  if (estEpissure(c))
    return `<div><h2>${c.id}, ${esc(t.nom)}</h2><span class="mut">${esc(t.usage)}</span></div>${repere}${choixType(c)}${seColore(t) ? teintesConn(t, c.couleur) : ""}${t.dispo ? specs(t) : ""}<button data-act="supprimer">${tr("Supprimer {0}", c.id)}</button>`;
  return `<div><h2>${c.id}, ${esc(t.nom)}</h2><span class="mut">${esc(t.usage)}</span></div>
  ${t.avert ? `<p class="avert">${esc(t.avert)}</p>` : ""}
  ${choixType(c)}
  ${seColore(t) ? teintesConn(t, c.couleur) : ""}
  ${t.genres ? `<label class="f">${tr("Genre")}<select data-conn="genre">${options(Object.entries(GENRES), genreDe(c))}</select></label>` : ""}
  ${
    t.style === "nu" || t.style === "cosse"
      ? ""
      : t.style === "fiche"
        ? `<div class="face">${face(t, c.n, false)}</div>`
        : `<div class="face">${face(t, c.n, E.contact, genreDe(c))}</div>
  <div class="seg"><button data-act="cote-fils" aria-pressed="${!E.contact}">${tr("Côté fils")}</button><button data-act="cote-contact" aria-pressed="${E.contact}">${tr("Côté contact")}</button></div>
  ${t.p1_verifie ? "" : `<span class="mut w">${tr("Position de la broche 1 non vérifiée. Contrôle la datasheet, puis règle-la dans « Modifier ce type ».")}</span>`}`
  }
  ${t.min < t.max ? `<div class="f"><span class="mut">${tr("Nombre de broches")}</span><div class="step"><button data-act="moins" aria-label="${tr("Moins de broches")}">−</button><output>${c.n}</output><button data-act="plus" aria-label="${tr("Plus de broches")}">+</button></div></div>` : ""}
  ${t.coque ? `<label class="ck"><input type="checkbox" data-conn="coque" ${c.coque ? "checked" : ""}>${tr("Coque reliable à la tresse")}</label>` : ""}
  ${c.n > 4 ? `<label class="ck"><input type="checkbox" data-conn="compact" ${c.compact ? "checked" : ""}>${tr("Masquer les broches libres")}</label>` : ""}
  <div class="f"><span class="mut">${tr("Noms des broches")}</span><div class="pins">${c.noms.map((n, i) => `<span class="mut">${esc(numero(c, i))}</span><input data-nom="${i}" value="${esc(n)}" maxlength="12" aria-label="${tr("Nom broche {0}", i + 1)}">`).join("")}</div></div>
  ${E.S.fils.some((f) => f.de === c.id || f.vers === c.id) ? `<button data-act="gaine-creer" data-cible="conn">${tr("Gaine au ras de {0}", c.id)}</button>` : ""}
  <details><summary>${tr("Repère et caractéristiques")}</summary><div class="pile">${repere}${seColore(t) ? "" : teintesConn(t, c.couleur)}${specs(t, genreDe(c))}<button data-act="type">${tr("Modifier ce type")}</button></div></details>
  <div class="two"><button data-act="retourner">${tr("Retourner")}</button><button data-act="dupliquer">${tr("Dupliquer")}</button></div><button data-act="supprimer">${tr("Supprimer {0}", c.id)}</button>`;
}

function panneauCable() {
  const S = E.S,
    reels = S.connecteurs.filter((c) => !estEpissure(c)),
    l = reels.map((c) => [c.id, c.id]);
  return `<div><h2>${tr("Câble")}</h2><span class="mut">${pluriel(S.connecteurs.length, "connecteur")}, ${pluriel(S.fils.length, "fil")}</span></div>
  ${
    reels.length > 1
      ? `<div class="segm"><b>${tr("Câblage automatique")}</b><div class="two"><select id="autoA" aria-label="${tr("Premier connecteur")}">${options(l, l[0][0])}</select><select id="autoB" aria-label="${tr("Second connecteur")}">${options(l, l[1][0])}</select></div>
  <div class="two"><button data-act="auto-nom">${tr("Par nom")}</button><button data-act="auto-1">${tr("1 pour 1")}</button></div></div>`
      : ""
  }
  ${E.S.fils.length ? blocGaines(E.S.gaines, [["tous", tr("Gaine sur tous les fils")]]) : ""}${cles().map(blocLiaison).join("")}
  <div class="two"><label class="f">${tr("Marge par bout (mm)")}<input type="number" min="0" max="1000" data-cable="marge" value="${S.marge}"></label>
  <label class="f">${tr("Section par défaut")}<select data-cable="awg">${sections(S.awg)}</select></label></div>
  <label class="f">${tr("Notes")}<textarea data-cable="notes" rows="3" maxlength="5000">${esc(S.notes)}</textarea></label>`;
}

export function inspecteur() {
  const f = E.sel?.t === "fil" && fil(E.sel.id),
    c = E.sel?.t === "conn" && conn(E.sel.id);
  const g = E.sel?.t === "gaine" && gaine(E.sel.id);
  return g ? panneauGaine(g) : f ? panneauFil(f) : c ? panneauConnecteur(c) : panneauCable();
}

export function calculs() {
  const f = E.sel?.t === "fil" && fil(E.sel.id);
  if (!f) return "";
  const dv = chute(f),
    u = !f.courant ? "—" : dv < 1 ? `${fr(dv * 1000)} mV` : `${fr(dv, 2)} V`;
  return `<dt>${tr("Longueur de coupe")}</dt><dd>${fr(longueurCoupe(f))} cm</dd><dt>${tr("Chute sur ce fil")}</dt><dd>${u}</dd><dt>${tr("Pertes")}</dt><dd>${f.courant ? `${fr(dv * f.courant * 1000, 0)} mW` : "—"}</dd>`;
}

export function controle() {
  const p = controler(),
    err = p.filter((x) => x.niveau === 2).length,
    al = p.length - err;
  const titre = [err && pluriel(err, "erreur"), al && pluriel(al, "alerte")].filter(Boolean).join(", ");
  if (!E.S.fils.length) return `<h2>${tr("Contrôle")}</h2><span class="mut">${tr("Rien à contrôler pour le moment.")}</span>`;
  return (
    `<h2>${titre ? tr("Contrôle : {0}", titre) : tr("Contrôle")}</h2>` +
    (p.length
      ? `<ul>${p.map((x) => `<li><button data-aller="${x.gaine || x.fil || x.conn}" data-quoi="${x.gaine ? "gaine" : x.fil ? "fil" : "conn"}" class="${x.niveau === 2 ? "e" : "w"}">${esc(x.texte)}</button></li>`).join("")}</ul>`
      : `<span class="o">${tr("Aucune erreur détectée")}</span>`)
  );
}
