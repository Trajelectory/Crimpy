// Géométrie du plan : chemin de chaque fil, et portions couvertes par les gaines.
import { E, conn, cleLiaison, cles, liaison, estEpissure, filsDe, liaisonsDe, placeDe, longueurGaine } from "./etat.js";

const LARGEUR = 162;

// ---------- chemins en points ----------
// Lit M, L, H, C et Q en coordonnées absolues et rend une ligne de points avec la distance parcourue.
export function points(d) {
  const p = [];
  let x = 0,
    y = 0;
  const vers = (a, b) => {
    const u = p[p.length - 1];
    p.push([a, b, u ? u[2] + Math.hypot(a - u[0], b - u[1]) : 0]);
    x = a;
    y = b;
  };
  for (const [, c, v] of d.matchAll(/([MLHCQ])([^MLHCQ]*)/g)) {
    const n = v
        .trim()
        .split(/[\s,]+/)
        .map(Number),
      [x0, y0] = [x, y];
    if (c === "H") vers(n[0], y);
    else if (c === "M" || c === "L") vers(n[0], n[1]);
    else {
      const [a, b, e, f, g, h] =
        c === "C"
          ? n
          : [
              x0 + ((n[0] - x0) * 2) / 3,
              y0 + ((n[1] - y0) * 2) / 3,
              n[2] + ((n[0] - n[2]) * 2) / 3,
              n[3] + ((n[1] - n[3]) * 2) / 3,
              n[2],
              n[3],
            ];
      for (let k = 1; k <= 16; k++) {
        const t = k / 16,
          u = 1 - t;
        vers(
          u * u * u * x0 + 3 * u * u * t * a + 3 * u * t * t * e + t * t * t * g,
          u * u * u * y0 + 3 * u * u * t * b + 3 * u * t * t * f + t * t * t * h,
        );
      }
    }
  }
  return p;
}
export const longueurPx = (p) => p[p.length - 1][2];
export function a(p, s) {
  s = Math.max(0, Math.min(longueurPx(p), s));
  let i = 1;
  while (i < p.length - 1 && p[i][2] < s) i++;
  const [u, v] = [p[i - 1], p[i]],
    t = v[2] > u[2] ? (s - u[2]) / (v[2] - u[2]) : 0;
  return [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t];
}
const portion = (p, s0, s1, n = 28) => Array.from({ length: n + 1 }, (_, k) => a(p, s0 + ((s1 - s0) * k) / n));
// Ligne brisée aux coins arrondis
function coudes(l, r = 16) {
  let d = `M${l[0][0]} ${l[0][1]}`;
  for (let i = 1; i < l.length - 1; i++) {
    const [u, c, v] = [l[i - 1], l[i], l[i + 1]],
      vers = (o) => {
        const k = Math.hypot(o[0] - c[0], o[1] - c[1]) || 1,
          m = Math.min(r, k / 2);
        return [c[0] + ((o[0] - c[0]) * m) / k, c[1] + ((o[1] - c[1]) * m) / k];
      },
      [e, f] = [vers(u), vers(v)];
    d += `L${e[0]} ${e[1]}Q${c[0]} ${c[1]} ${f[0]} ${f[1]}`;
  }
  const z = l[l.length - 1];
  return `${d}L${z[0]} ${z[1]}`;
}

// ---------- plan ----------
const large = (c) => (estEpissure(c) ? 52 : LARGEUR);
export function calculer(point, hauteur) {
  const S = E.S,
    infos = new Map();
  for (const cle of cles()) {
    const [g, d] = cle
        .split("|")
        .map(conn)
        .sort((u, v) => u.x + large(u) / 2 - v.x - large(v) / 2),
      fils = S.fils
        .filter((f) => cleLiaison(f) === cle)
        .map((f) => {
          const direct = f.de === g.id;
          return { f, l: cle, p: point(g, direct ? f.deB : f.versB, d), q: point(d, direct ? f.versB : f.deB, g) };
        }),
      { p, q } = fils[0],
      ecart = q[0] - p[0];
    // tronc : face à face avec de la place. direct : face à face mais tout près. cote : même côté. esse : dos à dos.
    const mode = p[2] === q[2] ? "cote" : p[2] === 1 && ecart >= 120 ? "tronc" : p[2] === 1 && ecart > 0 ? "direct" : "esse";
    infos.set(cle, { cle, g, d, fils, mode, x1: p[0], x2: q[0] });
  }
  // Les liaisons réunies au milieu d'une même gaine partagent un tronc, si elles passent au même endroit.
  const chef = new Map([...infos.keys()].map((k) => [k, k])),
    racine = (k) => (chef.get(k) === k ? k : racine(chef.get(k)));
  const centrales = S.gaines.filter((g) => !placeDe(g));
  for (const g of centrales) {
    const l = liaisonsDe(g);
    if (l.length < 2 || l.some((k) => infos.get(k).mode !== "tronc")) continue;
    const tous = [...infos.keys()].filter((k) => l.map(racine).includes(racine(k)));
    if (Math.min(...tous.map((k) => infos.get(k).x2)) - Math.max(...tous.map((k) => infos.get(k).x1)) < 120) continue;
    for (const k of l) chef.set(racine(k), racine(l[0]));
  }
  const troncs = new Map();
  for (const [k, i] of infos) {
    const r = racine(k);
    if (!troncs.has(r)) troncs.set(r, []);
    troncs.get(r).push(i);
  }

  const chemins = {},
    lignes = {},
    centre = {},
    departs = {}, // connecteur d'où part le chemin de chaque fil
    faisceaux = [];
  for (const i of infos.values()) for (const o of i.fils) departs[o.f.id] = i.g.id;
  for (const [cle, membres] of troncs) {
    const mode = membres[0].mode,
      fils = ranger(
        membres.flatMap((i) => i.fils),
        centrales,
        mode,
      );
    const n = fils.length,
      b = {
        cle,
        liaisons: membres.map((i) => i.cle),
        fils: fils.map((o) => o.f.id),
        blinde: n > 1 && fils.some((o) => o.f.couleur === "SH"),
        torsade: false,
      };
    const my = fils.reduce((s, o) => s + o.p[1] + o.q[1], 0) / 2 / n;
    if (mode === "tronc") {
      const x1 = Math.max(...fils.map((o) => o.p[0])),
        x2 = Math.min(...fils.map((o) => o.q[0])),
        mx = (x1 + x2) / 2;
      // Une longue gaine allonge le tronc : elle se dessine à la bonne proportion
      const part = Math.max(
        0,
        ...centrales
          .filter((g) => g.fils.some((x) => b.fils.includes(x)))
          .map((g) => longueurGaine(g) / Math.min(...liaisonsDe(g).map((c) => liaison(c).longueur))),
      );
      const long = Math.max(50, Math.min(200, (x2 - x1) * 0.36), Math.min(Math.min(1, part) * (x2 - x1), x2 - x1 - 150));
      Object.assign(b, tronc(fils, chemins, mx, my, long));
      Object.assign(b, { long, lx: mx, ly: my + (n * 12 + 8) / 2 + 11, ancre: "middle" });
      for (const o of fils) centre[o.f.id] = mx;
    } else if (mode === "direct") {
      for (const { f, p, q } of fils) {
        const h = Math.max(8, (q[0] - p[0]) / 2);
        chemins[f.id] = `M${p[0]} ${p[1]}C${p[0] + h} ${p[1]} ${q[0] - h} ${q[1]} ${q[0]} ${q[1]}`;
      }
      Object.assign(b, {
        long: (fils[0].q[0] - fils[0].p[0]) * 0.6,
        lx: (fils[0].p[0] + fils[0].q[0]) / 2,
        ly: Math.max(...fils.flatMap((o) => [o.p[1], o.q[1]])) + 19,
      });
    } else if (mode === "cote") {
      // Même côté : les fils sortent, descendent et reviennent. Le plus court à l'intérieur.
      const s = fils[0].p[2],
        bord = Math[s > 0 ? "max" : "min"](...fils.flatMap((o) => [o.p[0], o.q[0]])) + s * 64;
      [...fils]
        .sort((u, v) => Math.abs(u.p[1] - u.q[1]) - Math.abs(v.p[1] - v.q[1]))
        .forEach(({ f, p, q }, j) => (chemins[f.id] = coudes([p, [bord + s * j * 12, p[1]], [bord + s * j * 12, q[1]], q])));
      Object.assign(b, { long: 60, lx: bord + s * (n * 12 + 8), ly: my - 12, ancre: s > 0 ? "start" : "end" });
    } else {
      const { g, d } = membres[0],
        [haut, bas] = g.y <= d.y ? [g, d] : [d, g],
        dessous = haut.y + hauteur(haut),
        libre = bas.y - 44 - dessous,
        y = libre > n * 12 ? dessous + libre / 2 : Math.max(dessous, bas.y + hauteur(bas)) + 24 + n * 6;
      fils.forEach(({ f, p, q }, j) => {
        const k = (j - (n - 1) / 2) * 12,
          [u, v] = [p[0] + p[2] * (50 + j * 12), q[0] + q[2] * (50 + j * 12)];
        chemins[f.id] = coudes([p, [u, p[1]], [u, y + k], [v, y + k], [v, q[1]], q]);
      });
      Object.assign(b, { long: 80, lx: (fils[0].p[0] + fils[0].q[0]) / 2, ly: y + (n * 12 + 8) / 2 + 5 });
    }
    for (const o of fils) lignes[o.f.id] = points(chemins[o.f.id]);
    faisceaux.push(b);
  }

  // Milieu d'un fil : au centre du tronc quand il y en a un
  const milieu = (id) => {
    const l = lignes[id],
      m = centre[id];
    if (m === undefined) return longueurPx(l) / 2;
    const i = l.findIndex((u, k) => k && u[0] >= m);
    return l[i - 1][2] + (l[i][2] - l[i - 1][2]) * ((m - l[i - 1][0]) / (l[i][0] - l[i - 1][0] || 1));
  };
  for (const b of faisceaux)
    if (b.blinde) b.tresse = b.fils.map((id) => portion(lignes[id], milieu(id) - b.long / 2 - 12, milieu(id) + b.long / 2 + 12));
  return {
    chemins,
    lignes,
    departs,
    faisceaux,
    gaines: S.gaines.filter((g) => filsDe(g).length).map((g) => poser(g, lignes, milieu, faisceaux, departs)),
  };
}

// Ordre des fils dans le tronc : de haut en bas, tresse en dernier, fils d'une même gaine et d'une même paire côte à côte.
function ranger(fils, gaines, mode) {
  let l = [...fils].sort(
    (u, v) => (u.f.couleur === "SH") - (v.f.couleur === "SH") || u.p[1] + u.q[1] - v.p[1] - v.q[1] || u.p[1] - v.p[1],
  );
  if (mode !== "tronc") return l;
  const grouper = (dedans) => {
    const i = l.findIndex(dedans);
    if (i >= 0) l = [...l.slice(0, i), ...l.filter(dedans), ...l.slice(i).filter((o) => !dedans(o))];
  };
  for (const g of [...gaines].sort((u, v) => v.fils.length - u.fils.length)) grouper((o) => g.fils.includes(o.f.id));
  for (const o of fils) if (o.f.paire) grouper((x) => x.l === o.l && x.f.paire === o.f.paire);
  return l;
}

function tronc(fils, chemins, mx, my, long) {
  const y = (j) => my + (j - (fils.length - 1) / 2) * 12,
    paire = (u, v) => u !== v && u.f.paire && u.l === v.l && u.f.paire === v.f.paire;
  let torsade = false;
  fils.forEach((o, j) => {
    const x1 = mx - long / 2,
      x2 = mx + long / 2,
      Y = y(j),
      h1 = Math.max(30, Math.abs(x1 - o.p[0]) * 0.5),
      h2 = Math.max(30, Math.abs(o.q[0] - x2) * 0.5),
      j2 = fils.findIndex((x) => paire(x, o));
    let milieu = `H${x2}`;
    if (j2 >= 0 && Math.abs(j2 - j) === 1 && fils.filter((x) => paire(x, o)).length === 1) {
      torsade = true;
      const n = 2 * Math.max(1, Math.round(long / 44)),
        pas = long / n;
      milieu = "";
      for (let k = 0; k < n; k++) {
        const xa = x1 + k * pas,
          [ya, yb] = k % 2 ? [y(j2), Y] : [Y, y(j2)];
        milieu += `C${xa + pas / 2} ${ya} ${xa + pas / 2} ${yb} ${xa + pas} ${yb}`;
      }
    }
    chemins[o.f.id] =
      `M${o.p[0]} ${o.p[1]}C${o.p[0] + o.p[2] * h1} ${o.p[1]} ${x1 - h1} ${Y} ${x1} ${Y}${milieu}` +
      `C${x2 + h2} ${Y} ${o.q[0] + o.q[2] * h2} ${o.q[1]} ${o.q[0]} ${o.q[1]}`;
  });
  return { torsade };
}

// Portion de chaque fil cachée par une gaine, à l'échelle de sa longueur réelle.
function poser(g, lignes, milieu, faisceaux, departs) {
  const fils = filsDe(g),
    place = placeDe(g),
    L = (f) => liaison(cleLiaison(f)).longueur,
    lg = longueurGaine(g);
  if (place) {
    const epi = estEpissure(conn(place)),
      bouts = {};
    const morceaux = fils.map((f) => {
      const l = lignes[f.id],
        P = longueurPx(l),
        s0 = epi ? 0 : Math.min((g.ecart / L(f)) * P, P - 14),
        s1 = Math.min(P - 6, s0 + Math.max(epi ? 12 : 16, ((epi ? lg / 2 : lg) / L(f)) * P));
      if (g.ecart === 0 || s0 < 40) bouts[f.id] = s1;
      return departs[f.id] === place ? portion(l, s0, s1) : portion(l, P - s0, P - s1);
    });
    return { g, place, bouts, morceaux, epissure: epi ? conn(place) : null };
  }
  // Au milieu : mêmes fils dans le même tronc, donc même portion pour tous
  // Sur plusieurs fils, elle s'arrête avant qu'ils s'écartent.
  const troncs = new Set(fils.map((f) => faisceaux.findIndex((b) => b.fils.includes(f.id))));
  if (troncs.size === 1) {
    const b = faisceaux[[...troncs][0]],
      limite = b.ancre === "middle" ? b.long / 2 + 2 : Infinity;
    const demi = Math.max(
      12,
      Math.min(
        limite,
        ...fils.map((f) =>
          Math.min((lg / L(f)) * longueurPx(lignes[f.id]) * 0.5, milieu(f.id) - 6, longueurPx(lignes[f.id]) - milieu(f.id) - 6),
        ),
      ),
    );
    return { g, place, bouts: {}, morceaux: fils.map((f) => portion(lignes[f.id], milieu(f.id) - demi, milieu(f.id) + demi)) };
  }
  // Les fils ne passent pas tous au même endroit (une épissure au milieu du câble, par exemple) : une enveloppe
  const pts = fils.flatMap((f) => lignes[f.id]),
    [x0, x1] = [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0]))],
    etendue = (f) => Math.max(1, Math.abs(lignes[f.id][0][0] - lignes[f.id][lignes[f.id].length - 1][0])),
    total = Math.max(...fils.map((f) => (L(f) * (x1 - x0)) / etendue(f))),
    demi = Math.max(30, (Math.min(1, lg / total) * (x1 - x0)) / 2 - 12),
    mx = (x0 + x1) / 2,
    dedans = pts.filter((p) => p[0] >= mx - demi && p[0] <= mx + demi).map((p) => p[1]),
    ys = dedans.length ? dedans : pts.map((p) => p[1]);
  return {
    g,
    place,
    bouts: {},
    morceaux: [],
    enveloppe: [mx - demi, Math.min(...ys) - 12, demi * 2, Math.max(...ys) - Math.min(...ys) + 24],
  };
}
