// Contrôles électriques et mécaniques. Chaque problème : { niveau: 2 erreur | 1 alerte, texte, fil }
import {
  E,
  COULEURS,
  conn,
  typeDe,
  estEpissure,
  nomBroche,
  repereBroche,
  cleLiaison,
  cles,
  nomCouleur,
  estRelie,
  liaison,
  liaisonsDe,
  placeDe,
  enNappe,
  nomLiaison,
  fr,
  pluriel,
} from "./etat.js";
import { tr } from "./langue.js";

// Nom de broche vers nature : masse, alim (avec tension si elle est connue), signal, ou inconnu.
export function nature(nom) {
  const s = (nom || "").trim().toUpperCase().replace("−", "-");
  if (/^(0V|MASSE|VSS|AGND|DGND|BLIND|BLINDAGE|SHIELD|-)$|(^|[ _-])GND([ _/-]|$)/.test(s)) return { t: "masse" };
  if (s === "NC") return { t: "inconnu" };
  const m = s.match(/^([+-]?)(\d+)(?:V(\d*)|[.,](\d+)V)$/);
  if (m) return { t: "alim", v: (m[1] === "-" ? -1 : 1) * parseFloat(`${m[2]}.${m[3] || m[4] || 0}`) };
  if (/^(VCC|VDD|VBAT|VIN|VBUS|VMOT|\+)$/.test(s)) return { t: "alim", v: null };
  return s ? { t: "signal", s } : { t: "inconnu" };
}
const SECTEUR = ["L", "N", "PE"];
const COUPLES = [
  ["SDA", "SCL"],
  ["CANH", "CANL"],
  ["MOSI", "MISO"],
  ["A", "B"],
];

// Fil d'une paire différentielle : { base: "D2", signe: "+" }. Ne concerne pas « + » ou « CHAUD+ ».
const differentiel = (nom) => {
  const m = (nom || "")
    .toUpperCase()
    .replace("−", "-")
    .match(/^(D[0-9A-D]?|CK|AUX|ML\d|(?:SS)?(?:TX|RX)\d?)([+-])$/);
  return m && { base: m[1], signe: m[2] };
};
// Couleur d'une pince ou d'une banane, quand elle sert de repère. Sans choix, elles sont rouges.
const repereCouleur = (c) =>
  /^(croco|grip|banane)$/.test(typeDe(c).dispo) ? c.couleur || (typeDe(c).dispo === "grip" ? "" : "RD") : "";
const sansSens = (b) => b.replace(/TX|RX/, "X");

function conflit(a, b) {
  if ((a.t === "masse" && b.t === "alim") || (a.t === "alim" && b.t === "masse")) return tr("Court-circuit");
  if (a.t === "alim" && b.t === "alim" && a.v != null && b.v != null && a.v !== b.v) return tr("Tensions différentes");
  return "";
}

// Regroupe les broches reliées entre elles, y compris à travers les épissures et les contacts doublés.
function equipotentielles() {
  const parent = new Map();
  const racine = (x) => {
    if (!parent.has(x)) parent.set(x, x);
    while (parent.get(x) !== x) x = parent.get(x);
    return x;
  };
  const g = new Map();
  for (const f of E.S.fils) if (!f.coupe) parent.set(racine(`${f.de}:${f.deB}`), racine(`${f.vers}:${f.versB}`));
  for (const x of parent.keys()) {
    const r = racine(x);
    if (!g.has(r)) g.set(r, []);
    g.get(r).push(x);
  }
  return [...g.values()];
}

export function controler() {
  const out = [],
    S = E.S,
    usage = {};
  const ajouter = (niveau, texte, fil) => out.push({ niveau, texte, fil });
  const surConn = (niveau, texte, c) => out.push({ niveau, texte, conn: c.id });

  for (const f of S.fils) {
    const a = conn(f.de),
      b = conn(f.vers),
      na = nature(a.noms[f.deB]),
      nb = nature(b.noms[f.versB]);
    const A = nomBroche(a, f.deB),
      B = nomBroche(b, f.versB),
      trajet = `${repereBroche(a, f.deB)} → ${repereBroche(b, f.versB)}`;
    for (const [c, i] of [
      [a, f.deB],
      [b, f.versB],
    ]) {
      const t = typeDe(c);
      if (!estEpissure(c)) (usage[repereBroche(c, i)] ??= []).push(f.id);
      if (f.couleur === "SH") continue;
      if (f.awg < t.awg[0])
        ajouter(2, tr("AWG {0} trop gros pour {1} ({2} : AWG {3} à {4})", f.awg, t.nom, c.id, ...t.awg), f.id);
      if (f.awg > t.awg[1]) ajouter(2, tr("AWG {0} trop fin pour {1} ({2} : AWG {3} à {4})", f.awg, t.nom, c.id, ...t.awg), f.id);
      if (t.courant != null && f.courant > t.courant)
        ajouter(2, tr("{0} A dépasse les {1} A par contact de {2} ({3})", fr(f.courant), fr(t.courant), t.nom, c.id), f.id);
    }
    const [ca, cb] = [a, b].map(repereCouleur);
    if (ca && cb && ca !== cb)
      ajouter(1, tr("{0} ({1}) relié à {2} ({3}) : c'est voulu ?", a.id, COULEURS[ca][0], b.id, COULEURS[cb][0]), f.id);
    if (f.coupe) continue;
    const da = differentiel(a.noms[f.deB]),
      db = differentiel(b.noms[f.versB]);
    const c = conflit(na, nb),
      types = [na.t, nb.t];
    if (c) ajouter(2, tr("{0} : {1} sur {2} ({3})", c, A, B, trajet), f.id);
    else if (types.includes("signal") && (types.includes("alim") || types.includes("masse")))
      ajouter(1, tr("Alim ou masse sur un signal : {0} → {1} ({2})", A, B, trajet), f.id);
    else if (na.t === "signal" && nb.t === "signal") {
      if (na.s !== nb.s && SECTEUR.includes(na.s) && SECTEUR.includes(nb.s))
        ajouter(2, tr("Secteur : {0} relié à {1} ({2})", A, B, trajet), f.id);
      if (na.s === "DP_PWR" && nb.s === "DP_PWR")
        ajouter(2, tr("DP_PWR relié d'un bout à l'autre : les deux alimentations 3,3 V se retrouvent face à face"), f.id);
      else if (na.s === nb.s && /^(SS)?(TX|RX)/.test(na.s)) ajouter(1, tr("{0} sur {1} : TX et RX à croiser ?", A, B), f.id);
      else if (na.s === nb.s && / (IN|OUT)$/.test(na.s))
        ajouter(
          1,
          tr(
            /OUT$/.test(na.s) ? "{0} sur {1} : deux sorties reliées ensemble" : "{0} sur {1} : deux entrées reliées ensemble",
            A,
            B,
          ),
          f.id,
        );
      else if (da && db && sansSens(da.base) === sansSens(db.base) && da.signe !== db.signe)
        ajouter(2, tr("Paire inversée : {0} sur {1} ({2})", A, B, trajet), f.id);
      else if (da && db && sansSens(da.base) !== sansSens(db.base))
        ajouter(1, tr("Paires mélangées : {0} sur {1} ({2})", A, B, trajet), f.id);
      else if (na.s !== nb.s && COUPLES.some((p) => p.includes(na.s) && p.includes(nb.s)))
        ajouter(1, tr("{0} et {1} semblent inversés ({2})", A, B, trajet), f.id);
    }
  }

  // Conflits indirects, à travers une épissure ou un contact doublé
  for (const groupe of equipotentielles()) {
    if (groupe.length < 3) continue;
    const p = groupe.map((x) => {
      const [id, i] = x.split(":");
      return { id, i: +i, n: nature(conn(id).noms[+i]) };
    });
    recherche: for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++) {
        const c = conflit(p[i].n, p[j].n),
          relie = (f, x) => (f.de === x.id && f.deB === x.i) || (f.vers === x.id && f.versB === x.i);
        if (!c || S.fils.some((f) => relie(f, p[i]) && relie(f, p[j]))) continue;
        const [x, y] = [p[i], p[j]].map((q) => `${repereBroche(conn(q.id), q.i)} ${nomBroche(conn(q.id), q.i)}`);
        ajouter(2, tr("{0} par une dérivation : {1} et {2} sont reliés", c, x, y), S.fils.find((f) => relie(f, p[i])).id);
        break recherche;
      }
  }

  // Un embout double reçoit deux fils, un Wago autant que de leviers. 0 : pas de limite connue.
  for (const c of S.connecteurs) {
    const cap = typeDe(c).capacite,
      l = S.fils.filter((f) => f.de === c.id || f.vers === c.id);
    if (cap && l.length > cap) ajouter(2, tr("{0} : {1} fils pour {2} places", c.id, l.length, cap), l[cap].id);
    if (cap && !estEpissure(c)) delete usage[repereBroche(c, 0)];
    if (typeDe(c).dispo === "embout2" && l.length === 1) ajouter(1, tr("{0} : un seul fil dans un embout double", c.id), l[0].id);
  }
  for (const [k, l] of Object.entries(usage))
    if (l.length > 1)
      ajouter(1, tr("{0} fils dans le contact {1} : double sertissage, ou épissure à ajouter", l.length, k), l[1]);
  for (const c of S.connecteurs) {
    const t = typeDe(c),
      cc = c.noms.indexOf("CC");
    if (!S.fils.some((f) => f.de === c.id || f.vers === c.id)) {
      if (S.fils.length) surConn(1, tr("{0} n'est relié à rien", c.id), c);
      continue;
    }
    if (/^(Brochage de référence|Reference pinout)/.test(t.avert))
      surConn(1, tr("{0} ({1}) : brochage de référence, préfère un câble du commerce", c.id, t.nom), c);
    if (t.id === "usbc" && cc >= 0 && !estRelie(c, cc))
      surConn(
        1,
        tr(
          "{0} : CC en l'air. Prévois la résistance (56 kΩ vers VBUS, ou 5,1 kΩ vers GND côté appareil), sinon une source USB-C ne donnera rien",
          c.id,
        ),
        c,
      );
  }
  for (const c of S.connecteurs)
    if (estEpissure(c) && S.fils.filter((f) => f.de === c.id || f.vers === c.id).length === 1)
      ajouter(1, tr("{0} n'a qu'un seul fil", c.id), S.fils.find((f) => f.de === c.id || f.vers === c.id).id);

  for (const cle of cles()) {
    const fils = S.fils.filter((f) => cleLiaison(f) === cle),
      vus = {},
      paires = {},
      diff = {},
      titre = tr("{0} et {1}", ...cle.split("|"));
    for (const f of fils) {
      if (f.couleur === "SH") continue;
      const d = differentiel(conn(f.de).noms[f.deB]) || differentiel(conn(f.vers).noms[f.versB]);
      if (d) (diff[d.base] ??= []).push(f);
      if (f.paire) (paires[f.paire] ??= []).push(f);
      const n = [conn(f.de).noms[f.deB], conn(f.vers).noms[f.versB]].map(nature).find((x) => x.t !== "inconnu") || {
        t: "inconnu",
      };
      const k = f.couleur + f.filet + f.paire,
        deja = vus[k];
      // Deux masses noires ou deux +5V rouges, c'est normal. Deux signaux de la même couleur, non.
      if (deja && !enNappe(f) && (n.t === "signal" || deja.t !== n.t || deja.v !== n.v))
        ajouter(1, tr("Deux fils {0} entre {1}", nomCouleur(f), titre), f.id);
      vus[k] = n;
    }
    for (const [b, l] of Object.entries(diff))
      if (l.length === 2 && (!l[0].paire || l[0].paire !== l[1].paire))
        ajouter(1, tr("{0}+ et {0}− à torsader ensemble (même paire)", b), l[0].id);
    for (const [p, l] of Object.entries(paires))
      if (l.length !== 2) ajouter(1, tr("Paire {0} entre {1} : {2} au lieu de 2", p, titre, pluriel(l.length, "fil")), l[0].id);
  }
  for (const g of S.gaines) {
    const place = placeDe(g),
      epi = place && estEpissure(conn(place)),
      l = liaisonsDe(g).sort((a, b) => liaison(a).longueur - liaison(b).longueur);
    // À cheval sur une épissure, la moitié de la gaine part de chaque côté. En enveloppe, on ne sait pas dire.
    if (
      !l.length ||
      g.gaine === "nappe" ||
      (!place && l.length > 1 && l.some((c) => c.split("|").some((x) => estEpissure(conn(x)))))
    )
      continue;
    if ((epi ? g.longueur / 2 : g.longueur + (place ? g.ecart : 0)) > liaison(l[0]).longueur)
      out.push({
        niveau: 1,
        texte: tr(
          "Gaine {0} ({1} cm) plus longue que les fils {2} ({3} cm)",
          g.id,
          fr(g.longueur),
          nomLiaison(l[0]),
          fr(liaison(l[0]).longueur),
        ),
        gaine: g.id,
      });
  }
  // Un même problème sur plusieurs fils ne donne qu'une ligne
  const uniques = new Map();
  for (const p of out) {
    const u = uniques.get(p.texte);
    if (u) u.nb++;
    else uniques.set(p.texte, { ...p, nb: 1 });
  }
  return [...uniques.values()]
    .map((p) => (p.nb > 1 ? { ...p, texte: tr("{0}, {1} fois", p.texte, p.nb) } : p))
    .sort((a, b) => b.niveau - a.niveau);
}
