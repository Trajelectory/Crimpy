// Fiche d'atelier imprimable et exports.
import {
  E,
  COULEURS,
  AWG,
  GAINES,
  conn,
  typeDe,
  nomType,
  genreDe,
  estEpissure,
  repereBroche,
  filsDe,
  placeDe,
  couverture,
  enNappe,
  longueurCoupe,
  nomCouleur,
  esc,
  fr,
  pluriel,
} from "./etat.js";
import { tr, LANGUE, LOCALE } from "./langue.js";
import { controler } from "./controles.js";
import { svgPlan, cadre } from "./plan.js";
import { face } from "./illustrations.js";

const refBoitier = (t, n) => t.boitier.replace("{nn}", String(n).padStart(2, "0")).replace("{n}", n);
// Premier contact de la série qui accepte cette section
const contactPour = (t, awg) => t.contacts.find((c) => awg >= c.awg[0] && awg <= c.awg[1])?.ref || "";
// Taille normalisée d'embout pour une section AWG, avec 10 % de tolérance : AWG 18 (0,82 mm²) entre dans un 0,75.
const TAILLES = [0.14, 0.25, 0.34, 0.5, 0.75, 1, 1.5, 2.5, 4, 6, 10, 16];
function tailleEmbout(c) {
  const l = E.S.fils.filter((f) => f.de === c.id || f.vers === c.id).map((f) => AWG[f.awg][0]);
  if (!/^embout/.test(typeDe(c).dispo) || !l.length) return "";
  const mm2 = TAILLES.find((x) => x >= Math.max(...l) * 0.9);
  return `, ${typeDe(c).capacite === 2 ? "2 × " : ""}${fr(mm2, 2)} mm²`;
}
const SERTI = /^(dup|jst|mf)$/;

export function nomenclature() {
  const lignes = new Map(),
    fil = new Map();
  const ajouter = (nom, ref, q, unite = "") => {
    const k = nom + "\n" + ref,
      l = lignes.get(k) || { nom, ref, q: 0, unite };
    l.q += q;
    lignes.set(k, l);
  };
  for (const c of E.S.connecteurs) {
    const t = typeDe(c);
    if (t.style === "nu") continue;
    const refs = !t.genres || genreDe(c) === t.genre; // les références du catalogue sont celles du genre par défaut
    ajouter(
      estEpissure(c) && !t.dispo
        ? E.S.gaines.some((g) => g.gaine === "thermo" && placeDe(g) === c.id)
          ? tr("Épissure, manchon")
          : tr("Épissure, manchon et gaine thermo")
        : `${nomType(c)}${c.couleur ? `, ${COULEURS[c.couleur][0]}` : ""}${tailleEmbout(c)}${t.max > 1 ? `, ${pluriel(c.n, "point")}` : ""}`,
      refs ? refBoitier(t, c.n) : "",
      1,
    );
    if (!SERTI.test(t.style)) continue;
    // Un contact par broche utilisée ; s'il reçoit deux fils, le plus gros décide.
    const broches = new Map();
    for (const f of E.S.fils)
      for (const [id, i] of [
        [f.de, f.deB],
        [f.vers, f.versB],
      ])
        if (id === c.id && f.couleur !== "SH") broches.set(i, Math.min(broches.get(i) ?? 99, f.awg));
    for (const awg of broches.values()) ajouter(tr("Contact à sertir {0}", nomType(c)), refs ? contactPour(t, awg) : "", 1);
  }
  for (const g of E.S.gaines) {
    const l = filsDe(g);
    if (g.gaine === "nappe")
      ajouter(
        tr("Nappe, {0}, AWG {1}", pluriel(l.length, "fil"), Math.max(...l.map((f) => f.awg))),
        "",
        Math.max(...l.map(longueurCoupe)),
        " cm",
      );
    else ajouter(`${GAINES[g.gaine]}, ${couverture(g)}`, "", g.longueur, " cm");
  }
  for (const f of E.S.fils) {
    if (enNappe(f)) continue; // déjà comptée d'un seul tenant
    const k = f.couleur === "SH" ? tr("Tresse de blindage") : `AWG ${f.awg} ${nomCouleur(f)}`;
    fil.set(k, (fil.get(k) || 0) + longueurCoupe(f));
  }
  return { materiel: [...lignes.values()], fil: [...fil] };
}

export function fiche() {
  const S = E.S,
    pb = controler(),
    n = nomenclature(),
    paires = S.fils.some((f) => f.paire),
    aVoir = S.connecteurs.filter((c) => !["nu", "epi", "cosse"].includes(typeDe(c).style));
  const bout = (id, i) => `<b>${repereBroche(conn(id), i)}</b> ${esc(conn(id).noms[i])}`;
  return `<article class="a4">
  <div class="tt"><div><h1>${esc(S.nom || tr("Sans nom"))}</h1><span class="mut">${tr("Fiche d'atelier")}</span></div>
    <div class="mut">${pluriel(S.connecteurs.length, "connecteur")}, ${pluriel(S.fils.length, "fil")}<br>${new Date().toLocaleDateString(LOCALE, LANGUE === "en" ? { day: "numeric", month: "short", year: "numeric" } : {})}<br>
    <b style="color:${pb.length ? "#bf1f1f" : "#1c7040"}">${pb.length ? tr("{0} à revoir avant montage", pluriel(pb.length, "point", "point à revoir")) : tr("Contrôle sans erreur")}</b></div></div>
  ${S.connecteurs.length ? svgPlan(`class="plan" role="img" aria-label="${tr("Plan du câble")}"`) : `<p>${tr("Le plan est vide.")}</p>`}
  ${pb.length ? `<section><h2>${tr("À revoir")}</h2><ul class="pb">${pb.map((p) => `<li>${esc(p.texte)}</li>`).join("")}</ul></section>` : ""}
  <section><h2>${tr("Liste de coupe")}</h2><div class="scroll"><table><thead><tr>${["N°", "De", "Vers", "Couleur", "Section", ...(paires ? ["Paire"] : []), "Coupe", "Fait"].map((x) => `<th>${tr(x)}`).join("")}</tr></thead><tbody>
  ${S.fils
    .map(
      (
        f,
        i,
      ) => `<tr><td>${i + 1}<td>${bout(f.de, f.deB)}<td>${bout(f.vers, f.versB)}<td><span class="chip" style="background:${COULEURS[f.couleur][1]}"></span>${nomCouleur(f)}
    <td>${f.couleur === "SH" ? (f.coupe ? tr("coupée côté {0}", f[f.coupe]) : "") : `AWG ${f.awg}, ${fr(AWG[f.awg][0], 2)} mm²`}${paires ? `<td>${esc(f.paire)}` : ""}<td>${fr(longueurCoupe(f))} cm<td>☐</tr>`,
    )
    .join("")}</tbody></table></div>
  <span class="mut">${tr("Coupe : longueur finie plus {0} mm à chaque bout.", fr(S.marge))}${paires ? ` ${tr("Le torsadage raccourcit les fils : prévois un peu plus.")}` : ""}</span></section>
  <div class="cols"><section><h2>${tr("Matériel")}</h2><table>${n.materiel.map((l) => `<tr><td>${esc(l.nom)}${l.ref ? `<br><span class="mut">${esc(l.ref)}</span>` : ""}<td class="q">${fr(l.q)}${l.unite}</tr>`).join("")}</table></section>
  <section><h2>${tr("Fil à prévoir")}</h2><table>${n.fil.map(([k, v]) => `<tr><td>${k}<td class="q">${fr(v)} cm</tr>`).join("")}</table></section></div>
  ${
    aVoir.length
      ? `<section><h2>${tr("Connecteurs vus côté fils")}</h2><div class="faces">${aVoir
          .map((c) => {
            const t = typeDe(c);
            return `<figure>${face(t, c.n, false, genreDe(c))}<figcaption><b>${c.id}</b> ${esc(nomType(c))}${t.p1_verifie || t.style === "fiche" ? "" : `<br><span class="w">${tr("Broche 1 non vérifiée")}</span>`}</figcaption></figure>`;
          })
          .join("")}</div></section>`
      : ""
  }
  ${S.notes ? `<section><h2>${tr("Notes")}</h2><p class="notes">${esc(S.notes)}</p></section>` : ""}</article>`;
}

// ---------- exports ----------
export function telecharger(contenu, nom, type) {
  const url = URL.createObjectURL(contenu instanceof Blob ? contenu : new Blob([contenu], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: nom });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export function csv() {
  // Une cellule qui commence par = + - @ serait lue comme une formule par Excel
  const q = (v) => `"${(/^[=+\-@]/.test(v) ? "'" : "") + String(v).replace(/"/g, '""')}"`,
    n = nomenclature(),
    sep = LANGUE === "en" ? "," : ";", // Excel attend le séparateur de la langue
    entete = (...l) => l.map((x) => tr(x)).join(sep),
    r = [tr("Liste de coupe"), entete("N°", "De", "Broche", "Vers", "Broche", "Couleur", "AWG", "mm2", "Paire", "Coupe (cm)")];
  E.S.fils.forEach((f, i) => {
    const a = conn(f.de),
      b = conn(f.vers);
    r.push(
      [
        i + 1,
        repereBroche(a, f.deB),
        q(a.noms[f.deB] || ""),
        repereBroche(b, f.versB),
        q(b.noms[f.versB] || ""),
        nomCouleur(f),
        f.couleur === "SH" ? "" : f.awg,
        f.couleur === "SH" ? "" : fr(AWG[f.awg][0], 3, false),
        f.paire,
        fr(longueurCoupe(f), 2, false),
      ].join(sep),
    );
  });
  r.push(
    "",
    entete("Matériel", "Référence", "Quantité"),
    ...n.materiel.map((l) => [q(l.nom), q(l.ref), fr(l.q, 2, false) + l.unite].join(sep)),
  );
  r.push("", entete("Fil", "Longueur (cm)"), ...n.fil.map(([k, v]) => `${k}${sep}${fr(v, 2, false)}`));
  return "\ufeff" + r.join("\r\n");
}
export function svgAutonome() {
  const [, , w, h] = cadre();
  const v = "--ink:#16191c;--mute:#59626a;--line:#c9ced2;--panel:#fff;--sheet:#fff;--acc:#1456d6;--dot:#ccc;background:#fff";
  return svgPlan(
    `width="${Math.round(w)}" height="${Math.round(h)}" style="${v}" font-family="Barlow Semi Condensed, Barlow, Arial Narrow, sans-serif"`,
  );
}
export async function png(echelle = 3) {
  // Le PNG est dessiné à partir d'une image : elle ne voit pas les polices de la page, on les embarque.
  const police = async (g) => {
    const b = new Uint8Array(await (await fetch(`/static/fonts/barlow-semi-condensed-latin-${g}-normal.woff2`)).arrayBuffer());
    let s = "";
    b.forEach((x) => (s += String.fromCharCode(x)));
    return `@font-face{font-family:"Barlow Semi Condensed";font-weight:${g};src:url(data:font/woff2;base64,${btoa(s)})}`;
  };
  const css = (await Promise.all([500, 600].map(police))).join("");
  const svg = svgAutonome().replace("<defs>", `<style>${css}text{font-weight:500}</style><defs>`),
    [, , w, h] = cadre();
  const img = new Image();
  img.src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  await img.decode();
  const c = Object.assign(document.createElement("canvas"), { width: w * echelle, height: h * echelle }),
    x = c.getContext("2d");
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error(tr("Image trop grande")))), "image/png"));
}
