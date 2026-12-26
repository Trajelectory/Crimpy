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
  gaineDe,
  liaisonsActives,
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
  const g = liaison(cle),
    commune = gaineDe(cle);
  return `<div class="segm"><b>${nomLiaison(cle)}</b>
    <label class="f">${tr("Longueur (cm)")}<span class="len"><input type="range" min="2" max="200" data-longueur="${cle}" value="${g.longueur}" aria-label="${tr("Longueur {0}", cle)}">
    <input type="number" min="0.5" max="100000" step="0.5" data-longueur="${cle}" value="${g.longueur}" aria-label="${tr("Longueur en cm {0}", cle)}"></span></label>
    ${
      commune
        ? `<span class="mut">${tr("Dans la gaine commune {0}", commune.id)}</span>`
        : `<label class="f">${tr("Protection")}<select data-gaine="${cle}">${options(Object.entries(GAINES), g.gaine)}</select></label>`
    }</div>`;
};
const blocCommune = (g) => {
  const l = liaisonsActives(g),
    longueurs = [...new Set(l.map((c) => liaison(c).longueur))];
  return `<div class="segm"><b>${tr("Gaine commune {0}", g.id)}</b>
    <label class="f">${tr("Protection")}<select data-commune="${g.id}" data-champ="gaine">${options(
      Object.entries(GAINES).filter(([k]) => k !== "none"),
      g.gaine,
    )}</select></label>
    <div class="two"><label class="f">${tr("Fils (cm)")}<input type="number" min="0.5" max="100000" step="0.5" data-commune="${g.id}" data-champ="fils" value="${longueurs.length === 1 ? longueurs[0] : ""}" placeholder="${tr("variable")}"></label>
    <label class="f">${tr("Gaine (cm)")}<input type="number" min="0.5" max="100000" step="0.5" data-commune="${g.id}" data-champ="longueur" value="${g.longueur}"></label></div>
    <div class="f"><span class="mut">${tr("Liaisons dans la gaine")}</span>${cles()
      .map(
        (c) =>
          `<label class="ck"><input type="checkbox" data-membre="${g.id}" value="${c}" ${g.liaisons.includes(c) ? "checked" : ""}>${nomLiaison(c)}</label>`,
      )
      .join("")}</div>
    <button data-act="gaine-retirer" data-id="${g.id}">${tr("Retirer la gaine commune")}</button></div>`;
};
function blocsLiaisons() {
  const l = cles(),
    seules = l.filter((c) => !gaineDe(c)),
    reunies = l.filter(gaineDe);
  return `${seules.length > 1 ? `<button data-act="gaine-creer">${seules.length === l.length ? tr("Réunir tous les fils dans une gaine") : tr("Réunir les {0} liaisons restantes dans une gaine", seules.length)}</button>` : ""}
  ${E.S.gaines
    .filter((g) => liaisonsActives(g).length)
    .map(blocCommune)
    .join("")}${seules.map(blocLiaison).join("")}
  ${reunies.length ? `<details><summary>${tr("Longueur de chaque liaison")}</summary><div class="pile">${reunies.map(blocLiaison).join("")}</div></details>` : ""}`;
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

function panneauFil(f) {
  const a = conn(f.de),
    b = conn(f.vers);
  return `<div><h2>${f.couleur === "SH" ? tr("Tresse de blindage") : tr("Fil {0}", E.S.fils.indexOf(f) + 1)}</h2><span class="mut">${tr("{0} vers {1}", `${repereBroche(a, f.deB)} ${esc(a.noms[f.deB])}`, `${repereBroche(b, f.versB)} ${esc(b.noms[f.versB])}`)}</span></div>
  <div class="f"><span class="mut">${tr("Couleur")}</span><div class="sw">${TEINTES.map(
    ([k, [n, c]]) =>
      `<button data-couleur="${k}" style="background:${c};color:${inkOn(c)}" aria-label="${n}" title="${n}" aria-pressed="${f.couleur === k}">${k}</button>`,
  ).join("")}</div><button data-couleur="SH" class="tresse" aria-pressed="${f.couleur === "SH"}">${tr("Tresse de blindage")}</button></div>
  ${
    f.couleur === "SH"
      ? `<label class="f">${tr("Reliée")}<select data-fil="coupe">${options(
          [
            ["", tr("Aux deux bouts")],
            ["vers", tr("Seulement côté {0}", f.de)],
            ["de", tr("Seulement côté {0}", f.vers)],
          ],
          f.coupe,
        )}</select></label>${blocLiaison(cleLiaison(f))}<button data-act="supprimer">${tr("Supprimer la tresse")}</button>`
      : `
  <div class="two"><label class="f">${tr("Filet")}<select data-fil="filet">${options(
    [["", tr("Aucun")], ...TEINTES.filter(([k]) => k !== f.couleur).map(([k, v]) => [k, v[0]])],
    f.filet,
  )}</select></label>
  <label class="f">${tr("Paire torsadée")}<select data-fil="paire">${options([["", tr("Non")], ..."ABCDEFGH".split("").map((p) => [p, tr("Paire {0}", p)])], f.paire)}</select></label></div>
  <div class="two"><label class="f">${tr("Section")}<select data-fil="awg">${sections(f.awg)}</select></label><label class="f">${tr("Courant (A)")}<input type="number" min="0" max="1000" step="0.1" data-fil="courant" value="${f.courant}"></label></div>
  <dl class="kv" id="calc"></dl>${blocLiaison(cleLiaison(f))}<button data-act="supprimer">${tr("Supprimer le fil")}</button>`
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
    return `<div><h2>${c.id}, ${esc(t.nom)}</h2><span class="mut">${esc(t.usage)}</span></div>${repere}${seColore(t) ? teintesConn(t, c.couleur) : ""}${t.dispo ? specs(t) : ""}<button data-act="supprimer">${tr("Supprimer {0}", c.id)}</button>`;
  return `<div><h2>${c.id}, ${esc(t.nom)}</h2><span class="mut">${esc(t.usage)}</span></div>
  ${t.avert ? `<p class="avert">${esc(t.avert)}</p>` : ""}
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
  ${blocsLiaisons()}
  <div class="two"><label class="f">${tr("Marge par bout (mm)")}<input type="number" min="0" max="1000" data-cable="marge" value="${S.marge}"></label>
  <label class="f">${tr("Section par défaut")}<select data-cable="awg">${sections(S.awg)}</select></label></div>
  <label class="f">${tr("Notes")}<textarea data-cable="notes" rows="3" maxlength="5000">${esc(S.notes)}</textarea></label>`;
}

export function inspecteur() {
  const f = E.sel?.t === "fil" && fil(E.sel.id),
    c = E.sel?.t === "conn" && conn(E.sel.id);
  return f ? panneauFil(f) : c ? panneauConnecteur(c) : panneauCable();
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
      ? `<ul>${p.map((x) => `<li><button data-aller="${x.fil || x.conn}" data-quoi="${x.fil ? "fil" : "conn"}" class="${x.niveau === 2 ? "e" : "w"}">${esc(x.texte)}</button></li>`).join("")}</ul>`
      : `<span class="o">${tr("Aucune erreur détectée")}</span>`)
  );
}
