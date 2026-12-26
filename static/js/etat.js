// État partagé, constantes et petits calculs. Aucun accès à la page ici.
import { tr, LANGUE, LOCALE } from "./langue.js";
export const COULEURS = {
  BK: [tr("noir"), "#25272a"],
  BN: [tr("marron"), "#7a4a24"],
  RD: [tr("rouge"), "#d5322d"],
  OG: [tr("orange"), "#ee7a1c"],
  YE: [tr("jaune"), "#efc92b"],
  GN: [tr("vert"), "#2f9a4c"],
  BU: [tr("bleu"), "#2a6fd6"],
  VT: [tr("violet"), "#7d49b8"],
  GY: [tr("gris"), "#8c9399"],
  WH: [tr("blanc"), "#f6f6f4"],
  PK: [tr("rose"), "#ee92b4"],
  TQ: [tr("turquoise"), "#27b3ad"],
  SH: [tr("tresse de blindage"), "#b4bac0"],
};
// AWG : [section mm², résistance du cuivre en ohm/km à 20 °C]
export const AWG = {
  6: [13.3, 1.3],
  8: [8.37, 2.06],
  10: [5.26, 3.28],
  12: [3.31, 5.21],
  14: [2.08, 8.29],
  16: [1.31, 13.2],
  18: [0.82, 21],
  20: [0.52, 33.3],
  22: [0.33, 53],
  24: [0.2, 84.2],
  26: [0.13, 134],
  28: [0.081, 213],
  30: [0.051, 339],
  32: [0.032, 538],
};
export const GAINES = { tress: tr("Gaine tressée"), thermo: tr("Gaine thermo"), nappe: tr("Nappe") };

// Couleurs proposées pour un fil. SH n'est pas une couleur : c'est la tresse de blindage.
export const TEINTES = Object.entries(COULEURS).filter(([k]) => k !== "SH");

export const E = {
  S: null, // câble ouvert, tel qu'enregistré sur le disque
  id: null, // nom du fichier, sans .json
  sel: null, // { t: "fil" | "conn", id }
  arme: null, // broche de départ d'un fil en cours : { id, i }
  tmp: null, // tracé provisoire
  vue: { x: 0, y: 0, k: 1 },
  vueLibre: false, // vrai dès que l'utilisateur a zoomé ou déplacé
  contact: false, // face vue côté contact plutôt que côté fils
  page: "accueil",
  types: new Map(),
};

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// Nombre à la mode de la langue choisie. groupes : sépare les milliers.
export const fr = (v, d = 1, groupes = true) =>
  Number(v).toLocaleString(LOCALE, { maximumFractionDigits: d, useGrouping: groupes });
export const copie = (o) => JSON.parse(JSON.stringify(o));

const INCONNU = {
  nom: tr("Type inconnu"),
  famille: tr("Divers"),
  style: "jst",
  couleur: "#d9dde0",
  pas: 0,
  courant: null,
  tension: null,
  awg: [0, 40],
  rangees: 1,
  zigzag: false,
  min: 1,
  max: 100,
  defaut: 4,
  noms: [],
  usage: tr("Ce type n'est plus dans la bibliothèque."),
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
export const typeDe = (c) => {
  const t = E.types.get(c.type) || { ...INCONNU, id: c.type, nom: tr("{0} (inconnu)", c.type) };
  return c.couleur ? { ...t, couleur: COULEURS[c.couleur][1] } : t; // couleur choisie pour ce connecteur seul
};
// Pinces, cosses, bananes, manchons : la couleur sert de repère, elle se choisit dès la pose.
export const seColore = (t) => t.style === "cosse" || t.dispo === "banane" || t.dispo === "bout";
export const estEpissure = (c) => typeDe(c).style === "epi";
export const conn = (id) => E.S.connecteurs.find((c) => c.id === id);
export const fil = (id) => E.S.fils.find((f) => f.id === id);
// Numéro gravé sur le connecteur : 1, 2, 3… sauf quand la norme en impose un autre (A1, T, C5…)
export const numero = (c, i) => (i === c.n ? tr("coque") : tr(typeDe(c).etiq[i] || String(i + 1)));
export const nomBroche = (c, i) => (i === c.n ? tr("Coque") : c.noms[i] || numero(c, i));
export const repereBroche = (c, i) => (estEpissure(c) ? c.id : `${c.id}.${numero(c, i)}`);
export const GENRES = { M: tr("mâle"), F: tr("femelle") };
export const genreDe = (c) => (typeDe(c).genres ? c.genre || typeDe(c).genre || "M" : "");
export const nomType = (c) => typeDe(c).nom + (genreDe(c) ? `, ${GENRES[genreDe(c)]}` : "");
export const estRelie = (c, i) => E.S.fils.some((f) => (f.de === c.id && f.deB === i) || (f.vers === c.id && f.versB === i));
// Contacts affichés sur le plan : tous, ou seulement ceux qui servent. La coque porte l'indice n.
export function visibles(c) {
  const l = Array.from({ length: c.n + (c.coque ? 1 : 0) }, (_, i) => i);
  if (!c.compact) return l;
  const u = l.filter((i) => estRelie(c, i));
  return u.length ? u : l;
}
export const nomCouleur = (f) => COULEURS[f.couleur][0] + (f.filet ? ` / ${COULEURS[f.filet][0]}` : "");
// cle : à donner quand le même mot français a deux traductions
export const pluriel = (n, mot, cle = mot) =>
  LANGUE === "en" ? `${n} ${tr(cle)}${n === 1 ? "" : "s"}` : `${n} ${mot}${n > 1 ? "s" : ""}`;

// Même ordre que cle_tri() dans wireviz_io.py : J2 avant J10.
export function compareReperes(a, b) {
  const A = a.match(/\d+|\D+/g) || [],
    B = b.match(/\d+|\D+/g) || [];
  for (let i = 0; i < Math.min(A.length, B.length); i++) {
    const na = /^\d/.test(A[i]),
      nb = /^\d/.test(B[i]);
    if (na !== nb) return na ? -1 : 1;
    const x = na ? +A[i] : A[i].toLowerCase(),
      y = nb ? +B[i] : B[i].toLowerCase();
    if (x !== y) return x < y ? -1 : 1;
  }
  return A.length - B.length;
}
export const cleLiaison = (f) => [f.de, f.vers].sort(compareReperes).join("|");
export const liaison = (cle) => (E.S.liaisons[cle] ??= { longueur: 30 });
export const cles = () => [...new Set(E.S.fils.map(cleLiaison))];
// Gaines : { id, gaine, fils: ["f1"], longueur, place, ecart }. place : repère du connecteur ou de l'épissure
// qui la porte, vide pour le milieu du câble. Un fil peut passer dans plusieurs gaines.
export const gaine = (id) => E.S.gaines.find((g) => g.id === id);
export const filsDe = (g) => g.fils.map(fil).filter(Boolean);
export const gainesDuFil = (f) => E.S.gaines.filter((g) => g.fils.includes(f.id));
export const liaisonsDe = (g) => [...new Set(filsDe(g).map(cleLiaison))];
// Connecteurs où passent tous les fils de la gaine : les seuls contre lesquels on peut la caler
export const appuis = (g) => {
  const l = filsDe(g);
  return l.length ? [l[0].de, l[0].vers].filter((x) => l.every((f) => f.de === x || f.vers === x)) : [];
};
// Où elle est vraiment. Une gaine sur plusieurs branches d'une épissure se pose dessus.
export function placeDe(g) {
  const a = appuis(g);
  if (a.includes(g.place)) return g.place;
  return (liaisonsDe(g).length > 1 && a.find((x) => estEpissure(conn(x)))) || "";
}
// Une nappe fait toute la longueur de ses fils
export const longueurGaine = (g) =>
  g.gaine === "nappe" ? Math.min(...liaisonsDe(g).map((c) => liaison(c).longueur)) : g.longueur;
export const enNappe = (f) => gainesDuFil(f).some((g) => g.gaine === "nappe");
export const couverture = (g) =>
  liaisonsDe(g)
    .map((c) => {
      const tous = E.S.fils.filter((f) => cleLiaison(f) === c).length,
        n = filsDe(g).filter((f) => cleLiaison(f) === c).length;
      return nomLiaison(c) + (n < tous ? ` (${pluriel(n, "fil")})` : "");
    })
    .join(", ");
export function nouvelIdGaine() {
  let i = 1;
  while (gaine(`G${i}`)) i++;
  return `G${i}`;
}
export const nomLiaison = (cle) => tr("{0} vers {1}", ...cle.split("|"));
export const longueurCoupe = (f) => liaison(cleLiaison(f)).longueur + (2 * E.S.marge) / 10; // cm
export const chute = (f) => (f.courant * AWG[f.awg][1] * longueurCoupe(f)) / 1e5; // volts, un seul conducteur

export function nomsParDefaut(t, n, anciens = []) {
  const base = !anciens.length && t.noms.length === n ? t.noms : anciens;
  return Array.from({ length: n }, (_, i) => base[i] || "");
}
export function nouveauRepere(t) {
  const p = t.style === "epi" ? "E" : "J";
  let i = 1;
  while (conn(p + i)) i++;
  return p + i;
}
export function nouvelIdFil() {
  let i = 1;
  while (fil(`f${i}`)) i++;
  return `f${i}`;
}

// ---------- historique ----------
let dernier = "";
const avant = [],
  apres = [];
const instantane = () => JSON.stringify({ ...E.S, rev: 0 });
export const peut = () => ({ annuler: avant.length > 0, retablir: apres.length > 0 });
export function debutHistorique() {
  avant.length = apres.length = 0;
  dernier = instantane();
}
export function memoriser() {
  const s = instantane();
  if (s === dernier) return false;
  avant.push(dernier);
  if (avant.length > 100) avant.shift();
  apres.length = 0;
  dernier = s;
  return true;
}
export function voyager(arriere) {
  const [src, dst] = arriere ? [avant, apres] : [apres, avant];
  if (!src.length) return false;
  dst.push(dernier);
  dernier = src.pop();
  E.S = { ...JSON.parse(dernier), rev: E.S.rev };
  E.sel = E.arme = E.tmp = null;
  return true;
}
