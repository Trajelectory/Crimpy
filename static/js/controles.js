// Contrôles électriques et mécaniques. Chaque problème : { niveau: 2 erreur | 1 alerte, texte, fil }
import { E, conn, typeDe, estEpissure, nomBroche, repereBroche, cleLiaison, cles, nomCouleur, fr } from "./etat.js";

// Nom de broche vers nature : masse, alim (avec tension si elle est connue), signal, ou inconnu.
export function nature(nom) {
  const s = (nom || "").trim().toUpperCase().replace("−", "-");
  if (/^(GND|0V|MASSE|VSS|AGND|DGND|-)$/.test(s)) return { t: "masse" };
  const m = s.match(/^([+-]?)(\d+)(?:V(\d*)|[.,](\d+)V)$/);
  if (m) return { t: "alim", v: (m[1] === "-" ? -1 : 1) * parseFloat(`${m[2]}.${m[3] || m[4] || 0}`) };
  if (/^(VCC|VDD|VBAT|VIN|VBUS|VMOT|\+)$/.test(s)) return { t: "alim", v: null };
  return s ? { t: "signal", s } : { t: "inconnu" };
}
const COUPLES = [
  ["SDA", "SCL"],
  ["D+", "D-"],
  ["CANH", "CANL"],
  ["MOSI", "MISO"],
  ["A", "B"],
];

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
  for (const f of E.S.fils) parent.set(racine(`${f.de}:${f.deB}`), racine(`${f.vers}:${f.versB}`));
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
      if (f.awg < t.awg[0]) ajouter(2, `AWG ${f.awg} trop gros pour ${t.nom} (${c.id} : AWG ${t.awg[0]} à ${t.awg[1]})`, f.id);
      if (f.awg > t.awg[1]) ajouter(2, `AWG ${f.awg} trop fin pour ${t.nom} (${c.id} : AWG ${t.awg[0]} à ${t.awg[1]})`, f.id);
      if (t.courant != null && f.courant > t.courant)
        ajouter(2, `${fr(f.courant)} A dépasse les ${fr(t.courant)} A par contact de ${t.nom} (${c.id})`, f.id);
    }
    const c = conflit(na, nb),
      types = [na.t, nb.t];
    if (c) ajouter(2, `${c} : ${A} sur ${B} (${trajet})`, f.id);
    else if (types.includes("signal") && (types.includes("alim") || types.includes("masse")))
      ajouter(1, `Alim ou masse sur un signal : ${A} → ${B} (${trajet})`, f.id);
    else if (na.t === "signal" && nb.t === "signal") {
      if (na.s === nb.s && /^(TX|RX)D?\d?$/.test(na.s)) ajouter(1, `${A} sur ${B} : TX et RX à croiser ?`, f.id);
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
        const [x, y] = [p[i], p[j]].map((q) => `${q.id}.${q.i + 1} ${nomBroche(conn(q.id), q.i)}`);
        ajouter(2, `${c} par une dérivation : ${x} et ${y} sont reliés`, S.fils.find((f) => relie(f, p[i])).id);
        break recherche;
      }
  }

  for (const [k, l] of Object.entries(usage))
    if (l.length > 1) ajouter(1, `${l.length} fils dans le contact ${k} : double sertissage, ou épissure à ajouter`, l[1]);
  for (const c of S.connecteurs)
    if (estEpissure(c) && S.fils.filter((f) => f.de === c.id || f.vers === c.id).length === 1)
      ajouter(1, `${c.id} n'a qu'un seul fil`, S.fils.find((f) => f.de === c.id || f.vers === c.id).id);

  for (const cle of cles()) {
    const fils = S.fils.filter((f) => cleLiaison(f) === cle),
      vus = {},
      paires = {},
      titre = cle.replace("|", " et ");
    for (const f of fils) {
      if (f.paire) (paires[f.paire] ??= []).push(f);
      const n = [conn(f.de).noms[f.deB], conn(f.vers).noms[f.versB]].map(nature).find((x) => x.t !== "inconnu") || {
        t: "inconnu",
      };
      const k = f.couleur + f.filet,
        deja = vus[k];
      // Deux masses noires ou deux +5V rouges, c'est normal. Deux signaux de la même couleur, non.
      if (deja && (n.t === "signal" || deja.t !== n.t || deja.v !== n.v))
        ajouter(1, `Deux fils ${nomCouleur(f)} entre ${titre}`, f.id);
      vus[k] = n;
    }
    for (const [p, l] of Object.entries(paires))
      if (l.length !== 2)
        ajouter(1, `Paire ${p} entre ${titre} : ${l.length} fil${l.length > 1 ? "s" : ""} au lieu de 2`, l[0].id);
  }
  return out.sort((a, b) => b.niveau - a.niveau);
}
