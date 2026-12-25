// Fenêtre de création et de modification d'un type de connecteur.
import { E, esc } from "./etat.js";
import { iso, face } from "./illustrations.js";
import { options } from "./panneaux.js";
import { api } from "./api.js";

const STYLES = [
  ["jst", "Boîtier type JST ou KK"],
  ["dup", "Dupont"],
  ["mf", "Molex Mini-Fit ou Micro-Fit"],
  ["idc", "IDC"],
  ["bor", "Bornier à vis"],
  ["xt", "XT30, XT60"],
  ["db9", "Sub-D 9"],
  ["jack", "Jack rond"],
  ["nu", "Sans boîtier"],
];
const VIDE = {
  nom: "",
  famille: "Perso",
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
};
const v = (x) => esc(x ?? "");

export function ouvrirEditeur(dlg, zone, type, fini) {
  const t = { ...VIDE, ...type },
    neuf = !type;
  const champ = (nom, titre, attr = "") => `<label class="f">${titre}<input name="${nom}" value="${v(t[nom])}" ${attr}></label>`;
  const coche = (nom, titre) =>
    `<label class="ck"><input type="checkbox" name="${nom}" ${t[nom] ? "checked" : ""}>${titre}</label>`;
  zone.innerHTML = `<form id="ft"><h2>${neuf ? "Nouveau connecteur" : `Modifier ${esc(t.nom)}`}</h2>
  <div class="big duo" id="apercu"></div>
  <div class="two">${champ("nom", "Nom", 'required maxlength="60"')}${champ("famille", "Famille", 'maxlength="40"')}</div>
  <div class="two"><label class="f">Dessin<select name="style">${options(STYLES, t.style)}</select></label><label class="f">Couleur du boîtier<input type="color" name="couleur" value="${v(t.couleur)}"></label></div>
  <div class="tri">${champ("min", "Broches min", 'type="number" min="1" max="100" required')}${champ("defaut", "Par défaut", 'type="number" min="1" max="100" required')}${champ("max", "Broches max", 'type="number" min="1" max="100" required')}</div>
  <div class="two"><label class="f">Numérotation<select name="num">${options(
    [
      ["1", "1 rangée"],
      ["2l", "2 rangées, ligne par ligne"],
      ["2z", "2 rangées, en zigzag"],
    ],
    t.rangees === 2 ? (t.zigzag ? "2z" : "2l") : "1",
  )}</select></label>
  <label class="f">Broche 1, vue côté fils<select name="p1">${options(
    [
      ["hg", "Gauche (haut si 2 rangées)"],
      ["hd", "Droite (haut si 2 rangées)"],
      ["bg", "Bas gauche"],
      ["bd", "Bas droite"],
    ],
    t.p1,
  )}</select></label></div>
  <div class="cks">${coche("p1_verifie", "Broche 1 vérifiée sur la datasheet")}${coche("verifie", "Valeurs vérifiées sur la datasheet")}${coche("verrou", "Verrou")}${coche("nervures", "Nervures")}</div>
  <div class="tri">${champ("pas", "Pas (mm)", 'type="number" min="0" max="100" step="0.01"')}${champ("courant", "Courant max (A)", 'type="number" min="0" step="0.1"')}${champ("tension", "Tension max (V)", 'type="number" min="0"')}</div>
  <div class="two"><label class="f">Plus gros fil (AWG)<input name="awg0" type="number" min="0" max="40" value="${t.awg[0]}" required></label><label class="f">Plus fin fil (AWG)<input name="awg1" type="number" min="0" max="40" value="${t.awg[1]}" required></label></div>
  ${champ("boitier", "Référence du boîtier ({n} = nombre de broches, {nn} = sur 2 chiffres)", 'maxlength="80" placeholder="XHP-{n}"')}
  <label class="f">Contacts à sertir, un par ligne : référence ; AWG gros ; AWG fin<textarea name="contacts" rows="2" placeholder="SXH-001T-P0.6 ; 22 ; 28">${esc(t.contacts.map((c) => `${c.ref} ; ${c.awg[0]} ; ${c.awg[1]}`).join("\n"))}</textarea></label>
  <label class="f">Noms des broches par défaut, séparés par des virgules<input name="noms" value="${v(t.noms.join(", "))}"></label>
  ${champ("datasheet", "Lien de la datasheet", 'type="url" placeholder="https://"')}
  <label class="f">Où on le croise<textarea name="usage" rows="2" maxlength="500">${esc(t.usage)}</textarea></label>
  <label class="f">Comment le reconnaître<textarea name="aspect" rows="2" maxlength="500">${esc(t.aspect)}</textarea></label>
  <p class="e" id="ferr" aria-live="polite"></p>
  <div class="row">${t.perso ? `<button type="button" data-suppr>${t.origine ? "Revenir à l'original" : "Supprimer ce type"}</button>` : ""}<button type="button" data-x>Fermer</button><button class="pri">Enregistrer</button></div></form>`;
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
          throw new Error(`Contact mal écrit : « ${l.trim()} ». Exemple : SXH-001T-P0.6 ; 22 ; 28`);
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
    for (const k of ["verrou", "nervures", "verifie", "p1_verifie"]) r[k] = f[k].checked;
    return r;
  };
  const apercu = () => {
    try {
      const r = lire(),
        n = Math.max(1, Math.min(r.defaut || 1, 20)),
        x = r.style === "db9" ? 9 : r.style === "xt" || r.style === "jack" ? 2 : n;
      zone.querySelector("#apercu").innerHTML = iso(r, x) + face(r, x);
    } catch {} // saisie en cours
  };
  form.oninput = () => {
    err.textContent = "";
    apercu();
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    try {
      const r = lire();
      if (r.min > r.max || r.defaut < r.min || r.defaut > r.max)
        throw new Error("Le nombre par défaut doit être entre le minimum et le maximum.");
      const fixe = { db9: 9, xt: 2, jack: 2 }[r.style];
      if (fixe && (r.min !== fixe || r.max !== fixe)) throw new Error(`Ce dessin a ${fixe} broches : mets ${fixe} partout.`);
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
  apercu();
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
}
