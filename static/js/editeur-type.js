// Fenêtre de création et de modification d'un type de connecteur.
import { E, esc } from "./etat.js";
import { tr } from "./langue.js";
import { iso, face } from "./illustrations.js";
import { options } from "./panneaux.js";
import { api } from "./api.js";
import { FORMES, FICHES, nombreImpose } from "./formes.js";

const STYLES = [
  ["jst", tr("Boîtier type JST ou KK")],
  ["dup", "Dupont"],
  ["mf", tr("Molex Mini-Fit ou Micro-Fit")],
  ["idc", "IDC"],
  ["bor", tr("Bornier à vis")],
  ["xt", "XT30, XT60"],
  ["db9", "Sub-D 9"],
  ["jack", tr("Jack rond")],
  ["forme", tr("Forme normalisée (USB, vidéo, rond…)")],
  ["fiche", tr("Fiche jack, RCA ou banane")],
  ["cosse", tr("Cosse")],
  ["ffc", tr("Nappe plate FFC")],
  ["nu", tr("Sans boîtier")],
];
const VIDE = {
  nom: "",
  famille: tr("Perso"),
  style: "jst",
  couleur: "#f1eee4",
  pas: 2.54,
  courant: null,
  tension: null,
  awg: [22, 28],
  rangees: 1,
  zigzag: false,
  min: 2,
  max: 12,
  defaut: 4,
  verrou: false,
  nervures: false,
  noms: [],
  usage: "",
  aspect: "",
  mots: "",
  boitier: "",
  contacts: [],
  verifie: false,
  p1: "hg",
  p1_verifie: false,
  datasheet: "",
  genres: false,
  genre: "",
  coque: false,
  dispo: "",
  etiq: [],
  fils: [],
  avert: "",
  brochage: false,
  capacite: 0,
};
const v = (x) => esc(x ?? "");
const DISPOS = {
  forme: Object.entries(FORMES).map(([k, f]) => [k, tr(f.nom)]),
  fiche: [
    ["jack2", tr("Jack mono")],
    ["jack3", tr("Jack stéréo")],
    ["jack4", tr("Jack 4 contacts")],
    ["rca", "RCA"],
    ["banane", tr("Banane")],
    ["bnc", "BNC"],
    ["sma", "SMA"],
    ["ufl", "U.FL"],
  ],
  cosse: [
    ["faston", "Faston"],
    ["oeillet", tr("Œillet")],
    ["fourche", tr("Fourche")],
    ["ronde", tr("Cosse cylindrique")],
    ["embout", tr("Embout de câblage")],
    ["embout2", tr("Embout double")],
    ["croco", tr("Pince crocodile")],
    ["grip", tr("Grip-fil")],
  ],
};

export function ouvrirEditeur(dlg, zone, type, fini) {
  const t = { ...VIDE, ...type },
    neuf = !type;
  const champ = (nom, titre, attr = "") => `<label class="f">${tr(titre)}<input name="${nom}" value="${v(t[nom])}" ${attr}></label>`;
  const coche = (nom, titre) =>
    `<label class="ck"><input type="checkbox" name="${nom}" ${t[nom] ? "checked" : ""}>${tr(titre)}</label>`;
  zone.innerHTML = `<form id="ft"><h2>${neuf ? tr("Nouveau connecteur") : tr("Modifier {0}", esc(t.nom))}</h2>${neuf ? "" : `<p class="mut">${tr("Ça change le modèle, donc tous ceux déjà posés dans tes câbles. Pour en colorer un seul, sélectionne-le sur le plan.")}</p>`}
  <div class="big duo" id="apercu"></div>
  <div class="two">${champ("nom", "Nom", 'required maxlength="60"')}${champ("famille", "Famille", 'maxlength="40"')}</div>
  <div class="two"><label class="f">${tr("Dessin")}<select name="style">${options(STYLES, t.style)}</select></label><label class="f">${tr("Couleur du boîtier")}<input type="color" name="couleur" value="${v(t.couleur)}"></label></div>
  <label class="f" id="fdispo">${tr("Forme")}<select name="dispo"></select></label>
  <div class="tri">${champ("min", "Broches min", 'type="number" min="1" max="100" required')}${champ("defaut", "Par défaut", 'type="number" min="1" max="100" required')}${champ("max", "Broches max", 'type="number" min="1" max="100" required')}</div>
  <div class="two"><label class="f">${tr("Numérotation")}<select name="num">${options(
    [
      ["1", tr("1 rangée")],
      ["2l", tr("2 rangées, ligne par ligne")],
      ["2z", tr("2 rangées, en zigzag")],
    ],
    t.rangees === 2 ? (t.zigzag ? "2z" : "2l") : "1",
  )}</select></label>
  <label class="f">${tr("Broche 1, vue côté fils")}<select name="p1">${options(
    [
      ["hg", tr("Gauche (haut si 2 rangées)")],
      ["hd", tr("Droite (haut si 2 rangées)")],
      ["bg", tr("Bas gauche")],
      ["bd", tr("Bas droite")],
    ],
    t.p1,
  )}</select></label></div>
  <div class="cks">${coche("p1_verifie", "Broche 1 vérifiée sur la datasheet")}${coche("verifie", "Valeurs vérifiées sur la datasheet")}${coche("verrou", "Verrou")}${coche("nervures", "Nervures")}${coche("genres", "Existe en mâle et femelle")}${coche("coque", "Coque métallique")}</div>
  <div class="tri">${champ("pas", "Pas (mm)", 'type="number" min="0" max="100" step="0.01"')}${champ("courant", "Courant max (A)", 'type="number" min="0" step="0.1"')}${champ("tension", "Tension max (V)", 'type="number" min="0"')}</div>
  <div class="two"><label class="f">${tr("Plus gros fil (AWG)")}<input name="awg0" type="number" min="0" max="40" value="${t.awg[0]}" required></label><label class="f">${tr("Plus fin fil (AWG)")}<input name="awg1" type="number" min="0" max="40" value="${t.awg[1]}" required></label></div>
  ${champ("boitier", "Référence du boîtier ({n} = nombre de broches, {nn} = sur 2 chiffres)", 'maxlength="80" placeholder="XHP-{n}"')}
  <label class="f">${tr("Contacts à sertir, un par ligne : référence ; AWG gros ; AWG fin")}<textarea name="contacts" rows="2" placeholder="SXH-001T-P0.6 ; 22 ; 28">${esc(t.contacts.map((c) => `${c.ref} ; ${c.awg[0]} ; ${c.awg[1]}`).join("\n"))}</textarea></label>
  <label class="f">${tr("Noms des broches par défaut, séparés par des virgules")}<input name="noms" value="${v(t.noms.join(", "))}"></label>
  ${champ("datasheet", "Lien de la datasheet", 'type="url" placeholder="https://"')}
  <label class="f">${tr("Où on le croise")}<textarea name="usage" rows="2" maxlength="500">${esc(t.usage)}</textarea></label>
  <label class="f">${tr("Comment le reconnaître")}<textarea name="aspect" rows="2" maxlength="500">${esc(t.aspect)}</textarea></label>
  <p class="e" id="ferr" aria-live="polite"></p>
  <div class="row">${t.perso ? `<button type="button" data-suppr>${t.origine ? tr("Revenir à l'original") : tr("Supprimer ce type")}</button>` : ""}<button type="button" data-x>${tr("Fermer")}</button><button class="pri">${tr("Enregistrer")}</button></div></form>`;
  const form = zone.querySelector("form"),
    err = zone.querySelector("#ferr");

  const lire = () => {
    const f = form.elements,
      nb = (x) => (x.value === "" ? null : +x.value),
      num = f.num.value;
    const contacts = f.contacts.value
      .split("\n")
      .filter((l) => l.trim())
      .map((l) => {
        const [ref, a, b] = l.split(";").map((x) => x.trim());
        if (!ref || !a || !b || isNaN(a) || isNaN(b))
          throw new Error(tr("Contact mal écrit : « {0} ». Exemple : SXH-001T-P0.6 ; 22 ; 28", l.trim()));
        return { ref, awg: [+a, +b] };
      });
    const r = {
      id: t.id,
      contacts,
      rangees: num === "1" ? 1 : 2,
      zigzag: num === "2z",
      awg: [+f.awg0.value, +f.awg1.value],
      noms: f.noms.value.trim() ? f.noms.value.split(",").map((x) => x.trim()) : [],
      mots: t.mots,
    };
    for (const k of ["nom", "famille", "style", "couleur", "p1", "boitier", "datasheet", "usage", "aspect"])
      r[k] = f[k].value.trim();
    for (const k of ["min", "max", "defaut", "pas", "courant", "tension"]) r[k] = nb(f[k]);
    for (const k of ["verrou", "nervures", "verifie", "p1_verifie", "genres", "coque"]) r[k] = f[k].checked;
    r.dispo = DISPOS[r.style] ? f.dispo.value : "";
    r.genre = r.genres ? t.genre || "M" : "";
    // Ces réglages suivent la forme d'origine : on les garde tant qu'elle ne change pas.
    const meme = r.style === t.style && r.dispo === t.dispo;
    r.etiq = meme ? t.etiq : FICHES[r.dispo] || FORMES[r.dispo]?.etiq || [];
    r.fils = meme ? t.fils : [];
    r.avert = meme ? t.avert : "";
    r.capacite = meme ? t.capacite : r.dispo === "embout2" ? 2 : 0;
    r.brochage = meme && t.brochage && r.noms.join() === t.noms.join();
    return r;
  };
  const apercu = () => {
    try {
      const r = lire(),
        n = Math.max(1, Math.min(r.defaut || 1, 20)),
        x = nombreImpose(r.style, r.dispo) || (r.style === "jack" ? 2 : n);
      zone.querySelector("#apercu").innerHTML = iso(r, x) + face(r, x);
    } catch {} // saisie en cours
  };
  let montre;
  const listerFormes = () => {
    const s = form.elements.style.value,
      l = DISPOS[s];
    if (s === montre) return;
    montre = s;
    zone.querySelector("#fdispo").hidden = !l;
    form.elements.dispo.innerHTML = l ? options(l, t.dispo) : "";
  };
  form.oninput = (e) => {
    err.textContent = "";
    listerFormes();
    const k = nombreImpose(form.elements.style.value, form.elements.dispo.value);
    if (k && /^(style|dispo)$/.test(e?.target.name)) for (const c of ["min", "max", "defaut"]) form.elements[c].value = k;
    apercu();
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    try {
      const r = lire();
      if (r.min > r.max || r.defaut < r.min || r.defaut > r.max)
        throw new Error(tr("Le nombre par défaut doit être entre le minimum et le maximum."));
      const fixe = nombreImpose(r.style, r.dispo) || (r.style === "jack" ? 2 : 0);
      if (fixe && (r.min !== fixe || r.max !== fixe)) throw new Error(tr("Ce dessin a {0} broches : mets {0} partout.", fixe));
      if (!r.id) {
        const base =
          r.nom
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "") || "type";
        r.id = `p-${base}`.slice(0, 60);
        for (let i = 2; E.types.has(r.id); i++) r.id = `p-${base}`.slice(0, 56) + `-${i}`;
      }
      fini(await api.enregistrerType(r));
      dlg.close();
    } catch (x) {
      err.textContent = x.message;
    }
  };
  zone.querySelector("[data-suppr]")?.addEventListener("click", async () => {
    try {
      fini(await api.supprimerType(t.id));
      dlg.close();
    } catch (x) {
      err.textContent = x.message;
    }
  });
  listerFormes();
  apercu();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
