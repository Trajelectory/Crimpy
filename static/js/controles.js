// Contrôles électriques et mécaniques. Chaque problème : { niveau: 2 erreur | 1 alerte, texte, fil }
import {
  E,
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
  liaisonsActives,
  nomLiaison,
  fr,
} from "./etat.js";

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
const sansSens = (b) => b.replace(/TX|RX/, "X");

function conflit(a, b) {
  if ((a.t === "masse" && b.t === "alim") || (a.t === "alim" && b.t === "masse")) return "Court-circuit";
  if (a.t === "alim" && b.t === "alim" && a.v != null && b.v != null && a.v !== b.v) return "Tensions différentes";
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
      if (f.awg < t.awg[0]) ajouter(2, `AWG ${f.awg} trop gros pour ${t.nom} (${c.id} : AWG ${t.awg[0]} à ${t.awg[1]})`, f.id);
      if (f.awg > t.awg[1]) ajouter(2, `AWG ${f.awg} trop fin pour ${t.nom} (${c.id} : AWG ${t.awg[0]} à ${t.awg[1]})`, f.id);
      if (t.courant != null && f.courant > t.courant)
        ajouter(2, `${fr(f.courant)} A dépasse les ${fr(t.courant)} A par contact de ${t.nom} (${c.id})`, f.id);
    }
    if (f.coupe) continue;
    const da = differentiel(a.noms[f.deB]),
      db = differentiel(b.noms[f.versB]);
    const c = conflit(na, nb),
      types = [na.t, nb.t];
    if (c) ajouter(2, `${c} : ${A} sur ${B} (${trajet})`, f.id);
    else if (types.includes("signal") && (types.includes("alim") || types.includes("masse")))
      ajouter(1, `Alim ou masse sur un signal : ${A} → ${B} (${trajet})`, f.id);
    else if (na.t === "signal" && nb.t === "signal") {
      if (na.s === "DP_PWR" && nb.s === "DP_PWR")
        ajouter(2, "DP_PWR relié d'un bout à l'autre : les deux alimentations 3,3 V se retrouvent face à face", f.id);
      else if (na.s === nb.s && /^(SS)?(TX|RX)/.test(na.s)) ajouter(1, `${A} sur ${B} : TX et RX à croiser ?`, f.id);
      else if (na.s === nb.s && / (IN|OUT)$/.test(na.s))
        ajouter(1, `${A} sur ${B} : ${/OUT$/.test(na.s) ? "deux sorties" : "deux entrées"} reliées ensemble`, f.id);
      else if (da && db && sansSens(da.base) === sansSens(db.base) && da.signe !== db.signe)
        ajouter(2, `Paire inversée : ${A} sur ${B} (${trajet})`, f.id);
      else if (da && db && sansSens(da.base) !== sansSens(db.base))
        ajouter(1, `Paires mélangées : ${A} sur ${B} (${trajet})`, f.id);
      else if (na.s !== nb.s && COUPLES.some((p) => p.includes(na.s) && p.includes(nb.s)))
        ajouter(1, `${A} et ${B} semblent inversés (${trajet})`, f.id);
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
        ajouter(2, `${c} par une dérivation : ${x} et ${y} sont reliés`, S.fils.find((f) => relie(f, p[i])).id);
        break recherche;
      }
  }

  for (const [k, l] of Object.entries(usage))
    if (l.length > 1) ajouter(1, `${l.length} fils dans le contact ${k} : double sertissage, ou épissure à ajouter`, l[1]);
  for (const c of S.connecteurs) {
    const t = typeDe(c),
      cc = c.noms.indexOf("CC");
    if (!S.fils.some((f) => f.de === c.id || f.vers === c.id)) continue;
    if (/^Brochage de référence/.test(t.avert))
      surConn(1, `${c.id} (${t.nom}) : brochage de référence, préfère un câble du commerce`, c);
    if (t.id === "usbc" && cc >= 0 && !estRelie(c, cc))
      surConn(
        1,
        `${c.id} : CC en l'air. Prévois la résistance (56 kΩ vers VBUS, ou 5,1 kΩ vers GND côté appareil), sinon une source USB-C ne donnera rien`,
        c,
      );
  }
  for (const c of S.connecteurs)
    if (estEpissure(c) && S.fils.filter((f) => f.de === c.id || f.vers === c.id).length === 1)
      ajouter(1, `${c.id} n'a qu'un seul fil`, S.fils.find((f) => f.de === c.id || f.vers === c.id).id);

  for (const cle of cles()) {
    const fils = S.fils.filter((f) => cleLiaison(f) === cle),
      vus = {},
      paires = {},
      diff = {},
      titre = cle.replace("|", " et ");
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
      if (deja && (n.t === "signal" || deja.t !== n.t || deja.v !== n.v))
        ajouter(1, `Deux fils ${nomCouleur(f)} entre ${titre}`, f.id);
      vus[k] = n;
    }
    for (const [b, l] of Object.entries(diff))
      if (l.length === 2 && (!l[0].paire || l[0].paire !== l[1].paire))
        ajouter(1, `${b}+ et ${b}− à torsader ensemble (même paire)`, l[0].id);
    for (const [p, l] of Object.entries(paires))
      if (l.length !== 2)
        ajouter(1, `Paire ${p} entre ${titre} : ${l.length} fil${l.length > 1 ? "s" : ""} au lieu de 2`, l[0].id);
  }
  for (const g of S.gaines) {
    const l = liaisonsActives(g).sort((a, b) => liaison(a).longueur - liaison(b).longueur);
    if (l.length && g.longueur > liaison(l[0]).longueur)
      ajouter(
        1,
        `Gaine ${g.id} (${fr(g.longueur)} cm) plus longue que les fils ${nomLiaison(l[0])} (${fr(liaison(l[0]).longueur)} cm)`,
        S.fils.find((f) => cleLiaison(f) === l[0]).id,
      );
  }
  // Un même problème sur plusieurs fils ne donne qu'une ligne
  const uniques = new Map();
  for (const p of out) {
    const u = uniques.get(p.texte);
    if (u) u.nb++;
    else uniques.set(p.texte, { ...p, nb: 1 });
  }
  return [...uniques.values()]
    .map((p) => (p.nb > 1 ? { ...p, texte: `${p.texte}, ${p.nb} fois` } : p))
    .sort((a, b) => b.niveau - a.niveau);
}
