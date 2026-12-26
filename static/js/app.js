// Point d'entrée : pages, bibliothèque, souris, clavier, enregistrement.
import {
  E,
  COULEURS,
  liaison,
  gaine,
  gainesDuFil,
  liaisonsDe,
  appuis,
  nouvelIdGaine,
  AWG,
  GENRES,
  esc,
  fr,
  copie,
  conn,
  fil,
  typeDe,
  estEpissure,
  seColore,
  cleLiaison,
  nomsParDefaut,
  nouveauRepere,
  nouvelIdFil,
  compareReperes,
  debutHistorique,
  memoriser,
  voyager,
  peut,
  pluriel,
} from "./etat.js";
import { iso } from "./illustrations.js";
import { nature } from "./controles.js";
import { scene, DEFS, cadre, point, svgPlan, LARGEUR, largeur, hauteur } from "./plan.js";
import { inspecteur, calculs, controle, specs, options, teintesConn } from "./panneaux.js";
import { fiche, telecharger, csv, svgAutonome, png } from "./fiche.js";
import { ouvrirEditeur } from "./editeur-type.js";
import { api } from "./api.js";
import { tr, LOCALE } from "./langue.js";

const $ = (id) => document.getElementById(id);
const cv = $("cv"),
  dlg = $("dlg"),
  zone = $("dl");
const sansAccent = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

// ---------- enregistrement automatique ----------
let minuteur = null,
  enCours = null,
  sale = false;
function statut(texte, erreur) {
  $("etat").textContent = texte;
  $("etat").classList.toggle("e", !!erreur);
}
function change() {
  if (!memoriser()) return;
  planifier();
  boutons();
}
function planifier() {
  sale = true;
  statut(tr("Modifié…"));
  clearTimeout(minuteur);
  minuteur = setTimeout(enregistrer, 600);
}
async function enregistrer() {
  clearTimeout(minuteur);
  if (enCours) await enCours;
  if (!sale || !E.id) return true;
  sale = false;
  const S = E.S,
    id = E.id;
  enCours = api.enregistrer(id, S).then(
    ({ rev }) => {
      S.rev = E.S.rev = rev; // E.S peut avoir été remplacé entre-temps par une annulation
      if (!sale) statut(tr("Enregistré"));
      return true;
    },
    (e) => {
      sale = true;
      statut(e.message, true);
      if (e.code === 409) conflit();
      return false;
    },
  );
  const ok = await enCours;
  enCours = null;
  return ok;
}
function conflit() {
  if (dlg.open) return;
  zone.innerHTML = `<h2>${tr("Câble modifié ailleurs")}</h2><p>${tr("« {0} » a été changé dans une autre fenêtre ou par une synchronisation.", esc(E.S.nom))}</p>
    <div class="row"><button data-conflit="copie">${tr("Garder ma version en copie")}</button><button class="pri" data-conflit="recharger">${tr("Charger l'autre version")}</button></div>`;
  dlg.showModal();
}
addEventListener("beforeunload", () => {
  if (sale && E.id) api.enregistrer(E.id, E.S, { keepalive: true }).catch(() => {});
});

// ---------- affichage ----------
let minuteurTip;
function info(texte) {
  clearTimeout(minuteurTip);
  $("tip").hidden = false;
  $("tip").textContent = texte;
  minuteurTip = setTimeout(aide, 3000);
}
function aide() {
  const t = E.arme
    ? tr(
        "{0} : choisis l'arrivée. Échap pour annuler.",
        conn(E.arme.id) && estEpissure(conn(E.arme.id)) ? E.arme.id : tr("{0}, broche {1}", E.arme.id, E.arme.i + 1),
      )
    : !E.S.connecteurs.length
      ? tr("Choisis un premier connecteur dans la bibliothèque.")
      : !E.S.fils.length
        ? tr("Tire un fil d'une broche à une autre.")
        : "";
  $("tip").textContent = t;
  $("tip").hidden = !t;
}
function boutons() {
  const p = peut();
  $("undo").disabled = !p.annuler;
  $("redo").disabled = !p.retablir;
}
function dessiner() {
  const f = document.activeElement;
  const garde =
    cv.contains(f) && (f.dataset.pin ? `[data-pin="${f.dataset.pin}"]` : f.dataset.wire ? `[data-wire="${f.dataset.wire}"]` : "");
  let provisoire = "";
  if (E.tmp) {
    const { p, x, y } = E.tmp;
    provisoire = `<path d="M${p[0]} ${p[1]}C${p[0] + p[2] * 70} ${p[1]} ${x - p[2] * 50} ${y} ${x} ${y}" fill="none" stroke="var(--acc)" stroke-width="4" stroke-dasharray="9 6" pointer-events="none"/>`;
  }
  const v = E.vue;
  cv.innerHTML = `${DEFS}<g transform="translate(${v.x} ${v.y}) scale(${v.k})"><rect x="-9000" y="-9000" width="18000" height="18000" fill="url(#grille)"/>${scene()}${provisoire}</g>`;
  if (garde) cv.querySelector(garde)?.focus({ preventScroll: true });
}
// leger : garde le panneau de droite en place (pendant une saisie)
function tout(leger) {
  if ($("name") !== document.activeElement) $("name").value = E.S.nom;
  dessiner();
  aide();
  if (!leger) $("insp").innerHTML = inspecteur();
  if ($("calc")) $("calc").innerHTML = calculs();
  $("chk").innerHTML = controle();
  boutons();
  if (E.page === "fiche") $("fiche").innerHTML = fiche();
}
function ajuster() {
  const r = $("stage").getBoundingClientRect();
  if (!r.width || !E.S) return;
  const [x, y, w, h] = cadre(),
    k = Math.min(1.5, (r.width - 40) / w, (r.height - 90) / h);
  E.vue = { k, x: (r.width - w * k) / 2 - x * k, y: (r.height - 50 - h * k) / 2 - y * k + 4 };
  E.vueLibre = false;
  dessiner();
}
function zoomer(f, cx, cy) {
  const r = $("stage").getBoundingClientRect(),
    v = E.vue,
    k = Math.max(0.15, Math.min(4, v.k * f));
  cx ??= r.width / 2;
  cy ??= r.height / 2;
  E.vue = { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k };
  E.vueLibre = true;
  dessiner();
}

// ---------- pages ----------
function page(p) {
  E.page = p;
  $("app").dataset.page = p;
  $("vPlan").setAttribute("aria-pressed", p === "plan");
  $("vFiche").setAttribute("aria-pressed", p === "fiche");
  if (p === "fiche") $("fiche").innerHTML = fiche();
  if (p === "plan") ajuster();
}
async function ouvrir(id, donnees) {
  try {
    const cable = donnees || (await api.lire(id)).cable;
    Object.assign(E, { S: cable, id, sel: null, arme: null, tmp: null });
    sale = false;
    debutHistorique();
    document.title = `${cable.nom || tr("Sans nom")} – Crimpy`;
    history.replaceState(null, "", `#${id}`);
    statut(tr("Enregistré"));
    page("plan");
    tout();
    ajuster();
  } catch (e) {
    await accueil();
    message(tr("Impossible d'ouvrir ce câble"), e.message);
  }
}
const vignette = (cable) => {
  const garde = E.S;
  E.S = copie(cable);
  try {
    return svgPlan('aria-hidden="true"');
  } finally {
    E.S = garde;
  }
};
async function accueil() {
  if (E.id && !(await enregistrer())) return;
  E.id = null;
  history.replaceState(null, "", location.pathname);
  document.title = "Crimpy";
  page("accueil");
  try {
    const d = await api.cables();
    const carte = (c, attr, bas, plus = "") =>
      `<li class="proj"><button ${attr}><span class="vig">${vignette(c)}</span><b>${esc(c.nom || tr("Sans nom"))}</b><span class="mut">${bas}</span></button>${plus}</li>`;
    const compte = (c) => `${pluriel(c.connecteurs.length, "connecteur")}, ${pluriel(c.fils.length, "fil")}`;
    E.exemples = d.exemples;
    E.liste = d.cables;
    $("liste").innerHTML =
      d.cables
        .map((x) =>
          x.erreur
            ? `<li class="proj"><div class="casse"><b>${esc(x.id)}.json</b><span class="e">${tr("Fichier illisible : {0}", esc(x.erreur))}</span></div></li>`
            : carte(
                x.cable,
                `data-ouvrir="${x.id}"`,
                `${compte(x.cable)}<br>${new Date(x.modifie).toLocaleDateString(LOCALE, { day: "numeric", month: "long", year: "numeric" })}`,
                `<span class="outils"><button data-copier="${x.id}">${tr("Dupliquer")}</button><button data-suppr="${x.id}">${tr("Supprimer")}</button></span>`,
              ),
        )
        .join("") || `<li class="vide">${tr("Aucun câble pour le moment. Crée le premier, ou pars d'un exemple.")}</li>`;
    $("exemples").innerHTML = d.exemples.map((c, i) => carte(c, `data-exemple="${i}"`, compte(c))).join("");
  } catch (e) {
    $("liste").innerHTML = `<li class="vide e">${esc(e.message)}</li>`;
  }
}
async function creer(cable) {
  try {
    const r = await api.creer(cable);
    await ouvrir(r.id, r.cable);
    return r;
  } catch (e) {
    message(tr("Création impossible"), e.message);
  }
}
function message(titre, texte, liste = []) {
  zone.innerHTML = `<h2>${esc(titre)}</h2><p>${esc(texte)}</p>${liste.length ? `<ul>${liste.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}<div class="row"><button class="pri" data-x>${tr("Fermer")}</button></div>`;
  if (!dlg.open) dlg.showModal();
}
$("accueil").addEventListener("click", async (e) => {
  const b = e.target.closest("button"),
    d = b?.dataset;
  if (!d) return;
  if (d.ouvrir) ouvrir(d.ouvrir);
  else if (d.exemple) creer(E.exemples[+d.exemple]);
  else if (b.id === "neuf")
    creer({
      format: 2,
      rev: 0,
      nom: tr("Nouveau câble"),
      notes: "",
      marge: 5,
      awg: 24,
      connecteurs: [],
      fils: [],
      liaisons: {},
      gaines: [],
    });
  else if (b.id === "importer") $("fichier").click();
  else if (d.copier) {
    const c = E.liste.find((x) => x.id === d.copier).cable;
    try {
      await api.creer({ ...c, nom: tr("{0} (copie)", c.nom) });
      accueil();
    } catch (x) {
      message(tr("Copie impossible"), x.message);
    }
  } else if (d.suppr) {
    const c = E.liste.find((x) => x.id === d.suppr).cable;
    zone.innerHTML = `<h2>${tr("Supprimer « {0} » ?", esc(c.nom))}</h2><p>${tr("Le fichier part dans le dossier cables/corbeille, tu pourras le récupérer.")}</p><div class="row"><button data-x>${tr("Garder")}</button><button class="pri" data-confirmer="${d.suppr}">${tr("Supprimer")}</button></div>`;
    dlg.showModal();
  }
});
$("fichier").onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    const texte = await f.text(),
      nom = f.name.replace(/\.(ya?ml|json)$/i, "");
    if (/\.json$/i.test(f.name)) {
      let c;
      try {
        c = JSON.parse(texte);
      } catch {
        throw new Error(tr("Ce fichier JSON est illisible."));
      }
      await creer(c);
    } else {
      const r = await api.importer(texte, nom);
      await ouvrir(r.id, r.cable);
      if (r.remarques.length) message(tr("Import terminé"), tr("Quelques points à contrôler :"), r.remarques);
    }
  } catch (x) {
    message(tr("Import impossible"), x.message);
  }
};

// ---------- bibliothèque ----------
let choix,
  nb,
  genre = "",
  teinte = "",
  favoris = new Set();
function chargerTypes(l) {
  E.types = new Map(l.map((t) => [t.id, t]));
  const f = $("famille").value,
    familles = [...new Set(l.map((t) => t.famille))];
  $("famille").innerHTML = options([["", tr("Toutes les familles")], ...familles.map((x) => [x, x])], f);
  bibliotheque();
}
const carteType = (t) => {
  const fav = favoris.has(t.id);
  return `<div class="card"><button class="choix" data-type="${t.id}">${iso(t, Math.min(t.defaut, t.min === t.max ? 99 : 6))}<b>${esc(t.nom)}</b><span>${t.pas && t.style !== "jack" ? tr("pas {0} mm", fr(t.pas, 2)) : t.max > 1 && t.min === t.max ? pluriel(t.max, "contact") : ""}</span>${t.genres ? `<span>${tr("mâle ou femelle")}</span>` : ""}</button>
    <button class="fav" data-fav="${t.id}" aria-pressed="${fav}" aria-label="${tr(fav ? "Retirer {0} des favoris" : "Ajouter {0} aux favoris", esc(t.nom))}" title="${tr("Favori")}">${fav ? "★" : "☆"}</button></div>`;
};
function bibliotheque() {
  const mots = sansAccent($("q").value.trim().replaceAll(".", ",")).split(/\s+/),
    fam = $("famille").value,
    g = new Map();
  const l = [...E.types.values()].filter(
    (t) =>
      (!fam || t.famille === fam) &&
      mots.every((m) =>
        sansAccent([t.nom, t.famille, t.mots, t.usage, t.genres ? "male femelle female" : ""].join(" "))
          .replaceAll(".", ",")
          .includes(m),
      ),
  );
  const fav = l.filter((t) => favoris.has(t.id));
  if (fav.length) g.set(tr("Favoris"), fav);
  for (const t of l) {
    if (favoris.has(t.id)) continue;
    if (!g.has(t.famille)) g.set(t.famille, []);
    g.get(t.famille).push(t);
  }
  $("cards").innerHTML =
    [...g].map(([f, x]) => `<h3>${esc(f)}</h3><div class="grid">${x.map(carteType).join("")}</div>`).join("") ||
    `<p class="mut">${tr("Aucun connecteur trouvé. Tu peux le créer avec « Créer un type ».")}</p>`;
}
$("famille").onchange = bibliotheque;
function detail() {
  const t = E.types.get(choix);
  zone.innerHTML = `<div class="big">${iso(teinte ? { ...t, couleur: COULEURS[teinte][1] } : t, nb, genre)}</div><div><h2>${esc(t.nom)}</h2><p>${esc(t.usage)}</p></div><p class="mut grand">${esc(t.aspect)}</p>${t.avert ? `<p class="avert">${esc(t.avert)}</p>` : ""}${t.style === "epi" ? "" : specs(t, genre)}
    ${t.min < t.max ? `<div class="step"><button data-nb="-1" aria-label="${tr("Moins de broches")}">−</button><output>${pluriel(nb, "broche")}</output><button data-nb="1" aria-label="${tr("Plus de broches")}">+</button></div>` : ""}
    ${
      t.genres
        ? `<div class="seg" role="group" aria-label="${tr("Genre")}">${Object.entries(GENRES)
            .map(
              ([k, v]) => `<button data-genre="${k}" aria-pressed="${k === genre}">${v[0].toUpperCase() + v.slice(1)}</button>`,
            )
            .join("")}</div>`
        : ""
    }
    ${seColore(t) ? teintesConn(t, teinte) : ""}
    <div class="row">${t.style === "epi" ? "" : `<button data-editer>${tr("Modifier")}</button>`}<button data-x>${tr("Fermer")}</button><button class="pri" data-placer>${tr("Placer sur le plan")}</button></div>`;
}
const majTypes = (l) => {
  chargerTypes(l);
  if (E.S) tout();
};
$("q").oninput = bibliotheque;
$("nouveauType").onclick = () => ouvrirEditeur(dlg, zone, null, majTypes);
$("cards").onclick = async (e) => {
  const f = e.target.closest("[data-fav]")?.dataset.fav;
  if (f) {
    if (!favoris.delete(f)) favoris.add(f);
    bibliotheque();
    $("cards").querySelector(`[data-fav="${f}"]`)?.focus({ preventScroll: true });
    try {
      await api.enregistrerFavoris([...favoris]);
    } catch (x) {
      info(x.message);
    }
    return;
  }
  const b = e.target.closest("[data-type]");
  if (!b) return;
  choix = b.dataset.type;
  nb = E.types.get(choix).defaut;
  genre = E.types.get(choix).genre || "M";
  teinte = "";
  detail();
  dlg.showModal();
};
dlg.addEventListener("click", async (e) => {
  if (e.target === dlg) {
    if (!zone.querySelector("form")) dlg.close();
    return;
  }
  const b = e.target.closest("button"),
    d = b?.dataset;
  if (!d) return;
  if ("x" in d) dlg.close();
  else if ("editer" in d) ouvrirEditeur(dlg, zone, E.types.get(choix), majTypes);
  else if ("placer" in d) {
    dlg.close();
    placer(E.types.get(choix), nb, genre, teinte);
  } else if ("teinte" in d) {
    teinte = d.teinte;
    detail();
    zone.querySelector(`[data-teinte="${teinte}"]`).focus();
  } else if (d.genre) {
    genre = d.genre;
    detail();
    zone.querySelector(`[data-genre="${genre}"]`).focus();
  } else if (d.nb) {
    const t = E.types.get(choix);
    nb = Math.max(t.min, Math.min(t.max, nb + d.nb * t.rangees));
    detail();
    zone.querySelector(`[data-nb="${d.nb}"]`).focus();
  } else if (d.confirmer) {
    dlg.close();
    try {
      await api.supprimer(d.confirmer);
      accueil();
    } catch (x) {
      message(tr("Suppression impossible"), x.message);
    }
  } else if (d.conflit) {
    const S = E.S,
      id = E.id;
    sale = false;
    dlg.close();
    if (d.conflit === "copie") creer({ ...S, nom: tr("{0} (ma version)", S.nom) });
    else ouvrir(id);
  }
});

// ---------- modifications du câble ----------
function placer(t, n, genre, couleur = "") {
  const S = E.S,
    epi = t.style === "epi",
    reels = S.connecteurs.filter((c) => !estEpissure(c)),
    gauche = reels.filter((c) => !c.flip),
    droite = reels.filter((c) => c.flip);
  const bas = (l) => Math.max(...l.map((c) => c.y + hauteur(c))) + 80;
  let x = 0,
    y = 0,
    flip = false;
  if (epi && S.connecteurs.length) {
    const xs = S.connecteurs.flatMap((c) => [c.x, c.x + largeur(c)]);
    x = (Math.min(...xs) + Math.max(...xs)) / 2 - 26;
    y = bas(S.connecteurs) - 60;
  } else if (reels.length) {
    flip = droite.length <= gauche.length;
    const meme = flip ? droite : gauche;
    x = meme.length
      ? meme[meme.length - 1].x
      : flip
        ? Math.max(...gauche.map((c) => c.x)) + 560
        : Math.min(...droite.map((c) => c.x)) - 560;
    y = meme.length ? bas(meme) : reels[0].y;
  }
  const arr = (v) => Math.round(v / 10) * 10,
    c = {
      id: nouveauRepere(t),
      type: t.id,
      n,
      x: arr(x),
      y: arr(y),
      flip,
      noms: nomsParDefaut(t, n),
      genre: t.genres ? genre : "",
      couleur,
      coque: t.coque,
      compact: false,
    };
  S.connecteurs.push(c);
  E.sel = { t: "conn", id: c.id };
  change();
  tout();
  ajuster();
}
// Couleur, filet et paire prévus par la norme du connecteur (RJ45, USB, ATX…), écrits « WH/OG/A »
function filNorme(a, i, b, j) {
  const [couleur, filet = "", paire = ""] = (typeDe(conn(a)).fils[i] || typeDe(conn(b)).fils[j] || "").split("/");
  return couleur ? { couleur, filet, paire } : null;
}
function couleurAuto(a, i, b, j) {
  if (i === conn(a).n || j === conn(b).n) return { couleur: "SH" };
  // Une pince ou une fiche banane colorée donne sa couleur au fil
  const reperee = [conn(a), conn(b)].find((c) => c.couleur && seColore(typeDe(c)));
  if (reperee) return { couleur: reperee.couleur };
  const n = [nature(conn(a).noms[i]).t, nature(conn(b).noms[j]).t];
  if (n.includes("masse")) return { couleur: "BK" };
  if (n.includes("alim")) return { couleur: "RD" };
  // Depuis une épissure, on garde la couleur déjà en place
  for (const id of [a, b])
    if (estEpissure(conn(id))) {
      const f = E.S.fils.find((f) => f.de === id || f.vers === id);
      if (f) return { couleur: f.couleur, filet: f.filet };
    }
  const cle = [a, b].sort(compareReperes).join("|"),
    prises = E.S.fils.filter((f) => cleLiaison(f) === cle).map((f) => `${f.couleur}/${f.filet}`),
    teintes = ["YE", "GN", "BU", "WH", "OG", "VT", "GY", "BN", "PK", "TQ"];
  // Dix couleurs unies, puis blanc à filet
  const libre =
    [...teintes.map((c) => `${c}/`), ...teintes.filter((c) => c !== "WH").map((c) => `WH/${c}`)].find(
      (c) => !prises.includes(c),
    ) || "WH/";
  const [couleur, filet] = libre.split("/");
  return { couleur, filet };
}
// La section par défaut, ou la plus proche que les deux connecteurs acceptent
function sectionAuto(a, b) {
  const [x, y] = [typeDe(conn(a)).awg, typeDe(conn(b)).awg],
    ok = Object.keys(AWG)
      .map(Number)
      .filter((g) => g >= Math.max(x[0], y[0]) && g <= Math.min(x[1], y[1]));
  return ok.length ? ok.reduce((m, g) => (Math.abs(g - E.S.awg) < Math.abs(m - E.S.awg) ? g : m)) : E.S.awg;
}
function relier(a, i, b, j) {
  if (a === b) return tr("Un fil ne peut pas revenir sur le même connecteur. Passe par une épissure.");
  if (
    E.S.fils.some(
      (f) =>
        (f.de === a && f.deB === i && f.vers === b && f.versB === j) ||
        (f.de === b && f.deB === j && f.vers === a && f.versB === i),
    )
  )
    return tr("Ces deux points sont déjà reliés.");
  const f = {
    id: nouvelIdFil(),
    de: a,
    deB: i,
    vers: b,
    versB: j,
    filet: "",
    ...couleurAuto(a, i, b, j),
    awg: sectionAuto(a, b),
    courant: 0,
    paire: "",
    coupe: "",
  };
  if (f.couleur !== "SH") Object.assign(f, filNorme(a, i, b, j));
  // Un fil ajouté à une liaison toute entière sous gaine y entre aussi
  const voisins = E.S.fils.filter((x) => cleLiaison(x) === cleLiaison(f));
  for (const g of E.S.gaines) if (voisins.length && voisins.every((x) => g.fils.includes(x.id))) g.fils.push(f.id);
  E.S.fils.push(f);
  E.sel = { t: "fil", id: f.id };
  return "";
}
function auto(parNom) {
  const a = conn($("autoA").value),
    b = conn($("autoB").value);
  if (a === b) return info(tr("Choisis deux connecteurs différents."));
  const libre = (c, i) => !E.S.fils.some((f) => (f.de === c.id && f.deB === i) || (f.vers === c.id && f.versB === i));
  const net = (s) =>
      s
        .trim()
        .toUpperCase()
        .replace(/^\+/, "")
        .replace(/^(GND D\d)\/\d$/, "$1"),
    echange = { TX: "RX", RX: "TX", IN: "OUT", OUT: "IN" },
    // TX va sur RX, et une sortie Péritel sur une entrée
    croise = (s) =>
      s.replace(/^(SS)?(TX|RX)/, (_, p = "", x) => p + echange[x]).replace(/ (IN|OUT)$/, (_, x) => ` ${echange[x]}`);
  let n = 0,
    partage = false; // deuxième passe : une broche déjà prise du premier connecteur peut resservir (dédoubleur)
  const saute = (c, i) => parNom && /^(NC|DP_PWR)$/.test(c.noms[i] || "");
  const premier = E.S.fils.length,
    passe = () => {
      for (let i = 0; i < a.n; i++) {
        if ((!partage && !libre(a, i)) || saute(a, i)) continue;
        const j = !parNom
          ? i
          : a.noms[i]
            ? b.noms.findIndex((x, q) => x && libre(b, q) && net(x) === croise(net(a.noms[i])))
            : -1;
        if (j >= 0 && j < b.n && libre(b, j) && !relier(a.id, i, b.id, j)) n++;
      }
    };
  passe();
  if (!n && parNom && !E.S.fils.some((f) => cleLiaison(f) === [a.id, b.id].sort(compareReperes).join("|"))) {
    partage = true;
    passe();
  }
  // Entre deux connecteurs de nappe : une vraie nappe, grise, premier fil rouge
  const plat = (c) => /^(idc|ffc)$/.test(typeDe(c).style);
  if (n && !parNom && plat(a) && plat(b)) {
    const l = E.S.fils.slice(premier);
    l.forEach((f, k) => Object.assign(f, { couleur: k ? "GY" : "RD", filet: "" }));
    if (!l.some((f) => gainesDuFil(f).length))
      E.S.gaines.push({
        id: nouvelIdGaine(),
        gaine: "nappe",
        fils: l.map((f) => f.id),
        longueur: liaison(cleLiaison(l[0])).longueur,
        place: "",
        ecart: 0,
      });
  }
  if (n && a.coque && b.coque && libre(a, a.n) && libre(b, b.n) && !relier(a.id, a.n, b.id, b.n)) n++;
  E.sel = null;
  change();
  tout();
  info(
    n
      ? tr(n > 1 ? "{0} ajoutés." : "{0} ajouté.", pluriel(n, "fil"))
      : parNom
        ? tr("Aucune broche libre avec le même nom des deux côtés.")
        : tr("Aucune broche libre à relier."),
  );
}
const nettoyerLiaisons = () => {
  for (const k of Object.keys(E.S.liaisons)) if (!k.split("|").every(conn)) delete E.S.liaisons[k];
  for (const g of E.S.gaines) {
    g.fils = g.fils.filter(fil);
    if (!conn(g.place)) g.place = "";
  }
  E.S.gaines = E.S.gaines.filter((g) => g.fils.length);
};
function supprimer() {
  if (!E.sel) return;
  const S = E.S,
    id = E.sel.id;
  if (E.sel.t === "gaine") S.gaines = S.gaines.filter((g) => g.id !== id);
  else if (E.sel.t === "fil") S.fils = S.fils.filter((f) => f.id !== id);
  else {
    S.connecteurs = S.connecteurs.filter((c) => c.id !== id);
    S.fils = S.fils.filter((f) => f.de !== id && f.vers !== id);
  }
  nettoyerLiaisons();
  E.sel = null;
  change();
  tout();
}
function broches(c, sens) {
  const t = typeDe(c),
    n = Math.max(t.min, Math.min(t.max, c.n + sens * t.rangees));
  if (n === c.n) return;
  const hors = (i) => i >= n && !(c.coque && i === c.n),
    perdu = (f) => (f.de === c.id && hors(f.deB)) || (f.vers === c.id && hors(f.versB)),
    k = E.S.fils.filter(perdu).length;
  // La coque porte l'indice qui suit la dernière broche : ses fils suivent le changement.
  const surCoque = c.coque
    ? E.S.fils
        .flatMap((f) => [
          [f, "de", "deB"],
          [f, "vers", "versB"],
        ])
        .filter(([f, x, y]) => f[x] === c.id && f[y] === c.n)
    : [];
  E.S.fils = E.S.fils.filter((f) => !perdu(f));
  nettoyerLiaisons();
  for (const [f, , y] of surCoque) f[y] = n;
  c.n = n;
  c.noms = Array.from({ length: n }, (_, i) => c.noms[i] || "");
  change();
  tout();
  if (!E.vueLibre) ajuster();
  if (k)
    info(
      tr(
        k > 1 ? "{0} retirés avec la broche. « Annuler » pour revenir." : "{0} retiré avec la broche. « Annuler » pour revenir.",
        pluriel(k, "fil"),
      ),
    );
}
function renommer(c, nouveau) {
  nouveau = nouveau.trim();
  if (nouveau === c.id) return;
  if (!/^[A-Za-z0-9_-]{1,20}$/.test(nouveau) || conn(nouveau)) {
    info(conn(nouveau) ? tr("{0} est déjà pris.", nouveau) : tr("Repère : lettres, chiffres, tiret, sans espace."));
    return tout();
  }
  const ancien = c.id,
    cleRenommee = (k) =>
      k
        .split("|")
        .map((x) => (x === ancien ? nouveau : x))
        .sort(compareReperes)
        .join("|");
  E.S.liaisons = Object.fromEntries(Object.entries(E.S.liaisons).map(([k, g]) => [cleRenommee(k), g]));
  for (const g of E.S.gaines) if (g.place === ancien) g.place = nouveau;
  for (const f of E.S.fils) {
    if (f.de === ancien) f.de = nouveau;
    if (f.vers === ancien) f.vers = nouveau;
  }
  c.id = nouveau;
  E.sel = { t: "conn", id: nouveau };
  change();
  tout();
}

// ---------- panneau de droite ----------
$("side").addEventListener("click", (e) => {
  const b = e.target.closest("button"),
    d = b?.dataset;
  if (!d) return;
  if (d.aller) {
    E.sel = { t: d.quoi, id: d.aller };
    return tout();
  }
  if ("teinte" in d) {
    const c = conn(E.sel.id);
    c.couleur = d.teinte;
    change();
    const ouvert = $("insp").querySelector("details")?.open;
    tout();
    if (ouvert) $("insp").querySelector("details").open = true;
    return $("insp").querySelector(`[data-teinte="${d.teinte}"]`).focus({ preventScroll: true });
  }
  if (d.couleur) {
    const f = fil(E.sel.id);
    f.couleur = d.couleur;
    if (f.filet === f.couleur || f.couleur === "SH") f.filet = "";
    if (f.couleur === "SH") f.paire = "";
    else f.coupe = "";
    change();
    tout();
    return $("insp").querySelector(`[data-couleur=${d.couleur}]`).focus();
  }
  const c = E.sel?.t === "conn" && conn(E.sel.id);
  const actions = {
    supprimer,
    "gaine-creer": () => creerGaine(d.cible),
    "auto-nom": () => auto(true),
    "auto-1": () => auto(false),
    "cote-fils": () => {
      E.contact = false;
      tout();
    },
    "cote-contact": () => {
      E.contact = true;
      tout();
    },
    moins: () => broches(c, -1),
    plus: () => broches(c, 1),
    retourner: () => {
      c.flip = !c.flip;
      change();
      tout();
    },
    type: () =>
      E.types.has(c.type)
        ? ouvrirEditeur(dlg, zone, E.types.get(c.type), majTypes)
        : info(tr("Ce type n'est plus dans la bibliothèque.")),
    dupliquer: () => {
      const q = {
        ...copie(c),
        id: nouveauRepere(typeDe(c)),
        y: Math.max(...E.S.connecteurs.filter((x) => Math.abs(x.x - c.x) < LARGEUR).map((x) => x.y + hauteur(x))) + 80,
      };
      E.S.connecteurs.push(q);
      E.sel = { t: "conn", id: q.id };
      change();
      tout();
      ajuster();
    },
  };
  actions[d.act]?.();
});
$("side").addEventListener("input", (e) => {
  const t = e.target,
    d = t.dataset,
    S = E.S,
    num = (min, max) => Math.max(min, Math.min(max, parseFloat(t.value) || 0));
  if (d.nom !== undefined) conn(E.sel.id).noms[+d.nom] = t.value;
  else if (d.longueur) {
    const v = parseFloat(t.value);
    if (!(v >= 0.1 && v <= 1e5)) return;
    S.liaisons[d.longueur].longueur = v;
    t.closest(".len")
      .querySelectorAll("input")
      .forEach((x) => {
        if (x !== t) x.value = v;
      });
  } else if (d.gf || d.gl) {
    const g = gaine(E.sel.id);
    membres(g, d.gf ? [d.gf] : S.fils.filter((f) => cleLiaison(f) === d.gl).map((f) => f.id), t.checked);
    change();
    tout();
    return $("insp")
      .querySelector(d.gf ? `[data-gf="${d.gf}"]` : `[data-gl="${d.gl}"]`)
      ?.focus();
  } else if (d.g === "gaine" || d.g === "place") {
    gaine(E.sel.id)[d.g] = t.value;
    change();
    tout();
    return $("insp").querySelector(`[data-g=${d.g}]`).focus();
  } else if (d.g) {
    const v = parseFloat(t.value),
      g = gaine(E.sel.id);
    if (!(v >= (d.g === "ecart" ? 0 : 0.1) && v <= 1e5)) return;
    if (d.g === "fils") for (const l of liaisonsDe(g)) liaison(l).longueur = v;
    else g[d.g] = v;
  } else if (d.conn) return reglerConn(conn(E.sel.id), d.conn, t);
  else if (d.fil) fil(E.sel.id)[d.fil] = d.fil === "awg" ? +t.value : d.fil === "courant" ? num(0, 1000) : t.value;
  else if (d.cable) S[d.cable] = d.cable === "notes" ? t.value : d.cable === "awg" ? +t.value : num(0, 1000);
  else return;
  tout(true);
});
$("side").addEventListener("change", (e) => (e.target.id === "repere" ? renommer(conn(E.sel.id), e.target.value) : change()));

// ---------- gaines ----------
function creerGaine(cible) {
  const S = E.S,
    f = E.sel?.t === "fil" && fil(E.sel.id),
    c = E.sel?.t === "conn" && conn(E.sel.id),
    l =
      cible === "fil"
        ? [f]
        : cible === "liaison"
          ? S.fils.filter((x) => cleLiaison(x) === cleLiaison(f))
          : cible === "conn"
            ? S.fils.filter((x) => x.de === c.id || x.vers === c.id)
            : S.fils,
    g = {
      id: nouvelIdGaine(),
      gaine: "thermo",
      fils: l.map((x) => x.id),
      longueur: 3,
      place: cible === "conn" ? c.id : "",
      ecart: 0,
    },
    max = Math.min(...liaisonsDe({ fils: g.fils }).map((k) => liaison(k).longueur));
  // Sur plusieurs branches, on laisse des brins libres aux bouts
  if (cible !== "conn") g.longueur = liaisonsDe(g).length > 1 ? Math.max(1, Math.round(max / 2)) : max;
  else g.longueur = Math.min(3, max);
  S.gaines.push(g);
  E.sel = { t: "gaine", id: g.id };
  change();
  tout();
  if (!E.vueLibre) ajuster();
}
function membres(g, ids, dedans) {
  g.fils = E.S.fils.map((f) => f.id).filter((x) => (ids.includes(x) ? dedans : g.fils.includes(x)));
  if (!g.fils.length) {
    g.fils = ids;
    info(tr("Une gaine couvre au moins un fil."));
  }
  if (!appuis(g).includes(g.place)) g.place = "";
}
// Change le connecteur en gardant ses fils
function changerType(c, id) {
  const t = E.types.get(id),
    ancien = typeDe(c),
    bouts = E.S.fils
      .flatMap((f) => [
        [f, "de", "deB"],
        [f, "vers", "versB"],
      ])
      .filter(([f, x]) => f[x] === c.id),
    max = Math.max(0, ...bouts.filter(([f, , y]) => f[y] !== c.n).map(([f, , y]) => f[y] + 1)),
    surCoque = bouts.filter(([f, , y]) => c.coque && f[y] === c.n);
  if (max > t.max || (surCoque.length && !t.coque)) {
    tout();
    info(
      max > t.max
        ? tr("Impossible : {0} n'a que {1}, et la {2} est câblée.", t.nom, pluriel(t.max, "broche"), max)
        : tr("Impossible : {0} n'a pas de coque pour la tresse.", t.nom),
    );
    return;
  }
  const parDefaut = !c.noms.some(Boolean) || c.noms.join() === nomsParDefaut(ancien, c.n).join(),
    n = Math.max(t.min, max, Math.min(t.max, c.n));
  Object.assign(c, {
    type: id,
    n: t.rangees === 2 && n % 2 && n < t.max ? n + 1 : n,
    genre: t.genres ? c.genre || t.genre : "",
    coque: t.coque && (c.coque || !ancien.coque),
  });
  c.noms = parDefaut ? nomsParDefaut(t, c.n) : Array.from({ length: c.n }, (_, i) => c.noms[i] || "");
  for (const [f, , y] of surCoque) f[y] = c.n;
  change();
  tout();
  if (!E.vueLibre) ajuster();
}

function reglerConn(c, quoi, champ) {
  if (quoi === "type") {
    changerType(c, champ.value);
    return $("insp").querySelector("[data-conn=type]")?.focus();
  }
  if (quoi === "genre") c.genre = champ.value;
  else c[quoi] = champ.checked;
  if (quoi === "coque" && !c.coque)
    E.S.fils = E.S.fils.filter((f) => !(f.de === c.id && f.deB === c.n) && !(f.vers === c.id && f.versB === c.n));
  nettoyerLiaisons();
  change();
  tout();
  if (!E.vueLibre) ajuster();
  $("insp").querySelector(`[data-conn=${quoi}]`)?.focus();
}

// ---------- barre du haut ----------
$("name").oninput = (e) => {
  E.S.nom = e.target.value;
};
$("name").onchange = () => {
  document.title = `${E.S.nom || tr("Sans nom")} – Crimpy`;
  change();
};
const histoire = (arriere) => {
  if (voyager(arriere)) {
    planifier();
    tout();
    if (!E.vueLibre) ajuster();
  }
};
$("undo").onclick = () => histoire(true);
$("redo").onclick = () => histoire(false);
$("mesCables").onclick = accueil;
$("vPlan").onclick = () => page("plan");
$("vFiche").onclick = () => page("fiche");
$("zi").onclick = () => zoomer(1.2);
$("zo").onclick = () => zoomer(1 / 1.2);
$("fit").onclick = ajuster;
$("exporter").onchange = async (e) => {
  const v = e.target.value,
    nom = E.id;
  e.target.value = "";
  try {
    if (v === "pdf") {
      page("fiche");
      await document.fonts.ready;
      print();
    } else if (v === "svg") telecharger(svgAutonome(), `${nom}.svg`, "image/svg+xml");
    else if (v === "png") telecharger(await png(), `${nom}.png`);
    else if (v === "csv") telecharger(csv(), `${nom}.csv`, "text/csv;charset=utf-8");
    else if (v === "json") telecharger(JSON.stringify(E.S, null, 1), `${nom}.json`, "application/json");
    else if (v === "yml" && (await enregistrer())) telecharger(await api.wireviz(E.id), `${nom}.yml`, "text/yaml;charset=utf-8");
  } catch (x) {
    message(tr("Export impossible"), x.message);
  }
};

// ---------- souris ----------
let D = null; // geste en cours
const monde = (e) => {
  const r = cv.getBoundingClientRect(),
    v = E.vue;
  return [(e.clientX - r.left - v.x) / v.k, (e.clientY - r.top - v.y) / v.k];
};
const lirePin = (s) => {
  const [id, i] = s.split(":");
  return { id, i: +i };
};
const meme = (p) => E.arme && E.arme.id === p.id && E.arme.i === p.i;
function finirFil(p) {
  const a = E.arme;
  E.arme = E.tmp = null;
  const err = relier(a.id, a.i, p.id, p.i);
  if (err) {
    dessiner();
    info(err);
  } else {
    change();
    tout();
  }
}
const lacher = () => {
  E.arme = E.tmp = null;
};
cv.addEventListener("pointerdown", (e) => {
  if (e.button) return;
  if (document.activeElement?.matches("input,textarea,select")) document.activeElement.blur(); // valide la saisie en cours
  const d = e.target.closest("[data-pin],[data-node],[data-gaine],[data-wire],[data-seg]")?.dataset || {};
  cv.setPointerCapture(e.pointerId);
  if (d.pin) {
    const p = lirePin(d.pin);
    if (meme(p)) {
      lacher();
      dessiner();
      return aide();
    }
    if (E.arme) return finirFil(p);
    E.arme = p;
    D = { m: "fil", sx: e.clientX, sy: e.clientY };
    dessiner();
    return aide();
  }
  lacher();
  if (d.node) {
    const c = conn(d.node),
      [x, y] = monde(e);
    E.sel = { t: "conn", id: c.id };
    D = { m: "conn", c, dx: x - c.x, dy: y - c.y };
    tout();
  } else if (d.gaine) {
    E.sel = { t: "gaine", id: d.gaine };
    tout();
  } else if (d.wire) {
    E.sel = { t: "fil", id: d.wire };
    tout();
  } else if (d.seg) {
    E.sel = null;
    tout();
    const i = $("insp").querySelector(`input[type=number][data-longueur="${d.seg}"]`);
    e.preventDefault();
    setTimeout(() => {
      i?.focus();
      i?.select();
    });
  } else {
    D = { m: "vue", x: e.clientX - E.vue.x, y: e.clientY - E.vue.y };
    E.sel = null;
    tout();
  }
});
cv.addEventListener("pointermove", (e) => {
  const [x, y] = monde(e);
  if (E.arme) {
    if (D && Math.hypot(e.clientX - D.sx, e.clientY - D.sy) > 6) D.bouge = true;
    if (!D && e.pointerType !== "mouse") return;
    const c = conn(E.arme.id);
    E.tmp = { p: point(c, E.arme.i, { x, y, type: "nu", n: 1 }), x, y };
    dessiner();
  } else if (D?.m === "conn") {
    D.c.x = Math.round((x - D.dx) / 10) * 10;
    D.c.y = Math.round((y - D.dy) / 10) * 10;
    dessiner();
  } else if (D?.m === "vue") {
    E.vue = { ...E.vue, x: e.clientX - D.x, y: e.clientY - D.y };
    E.vueLibre = true;
    dessiner();
  }
});
cv.addEventListener("pointerup", (e) => {
  const d = D;
  D = null;
  if (d?.m === "conn") change();
  else if (d?.m === "fil" && d.bouge) {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-pin]"),
      p = el && lirePin(el.dataset.pin);
    if (p && !meme(p)) finirFil(p);
    else {
      lacher();
      dessiner();
      aide();
    }
  }
});
cv.addEventListener("pointercancel", () => {
  if (D?.m === "conn") change();
  D = null;
  lacher();
  dessiner();
});
cv.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    const r = cv.getBoundingClientRect();
    zoomer(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
  },
  { passive: false },
);

// ---------- clavier ----------
addEventListener("keydown", (e) => {
  if (dlg.open || E.page === "accueil") return;
  const a = document.activeElement,
    saisie = a.matches("input,select,textarea"),
    k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === "s") {
    e.preventDefault();
    a.blur?.();
    return enregistrer();
  }
  if ((e.ctrlKey || e.metaKey) && k === "p") {
    e.preventDefault();
    page("fiche");
    return print();
  }
  if (e.key === "Escape") {
    if (saisie) a.blur();
    lacher();
    E.sel = null;
    return tout();
  }
  if (saisie) return;
  if ((e.ctrlKey || e.metaKey) && (k === "z" || k === "y")) {
    e.preventDefault();
    return histoire(k === "z" && !e.shiftKey);
  }
  if (e.ctrlKey || e.metaKey || E.page !== "plan") return;
  if (e.key === "Delete" || e.key === "Backspace") {
    e.preventDefault();
    return supprimer();
  }
  if ((e.key === "Enter" || e.key === " ") && cv.contains(a) && a !== cv) {
    e.preventDefault();
    if (a.dataset.gaine) {
      E.sel = { t: "gaine", id: a.dataset.gaine };
      return tout();
    }
    if (a.dataset.wire) {
      E.sel = { t: "fil", id: a.dataset.wire };
      return tout();
    }
    if (!a.dataset.pin) return;
    const p = lirePin(a.dataset.pin);
    if (E.arme && !meme(p)) return finirFil(p);
    E.arme = E.arme ? null : p;
    dessiner();
    return aide();
  }
  const pas = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
  if (pas && E.sel?.t === "conn" && (cv.contains(a) || a === document.body)) {
    e.preventDefault();
    const c = conn(E.sel.id);
    c.x += pas[0];
    c.y += pas[1];
    change();
    dessiner();
  }
});

new ResizeObserver(() => {
  if (E.page === "plan" && E.S && !E.vueLibre) ajuster();
}).observe($("stage"));

// ---------- quitter ----------
$("quitter")?.addEventListener("click", async () => {
  try {
    await api.quitter();
  } catch (e) {
    return message(tr("Arrêt impossible"), e.message);
  }
  document.body.innerHTML = `<p class="fin">${tr("Crimpy est arrêté. Tu peux fermer cet onglet.")}</p>`;
});

// ---------- langue ----------
$("langue").onchange = async (e) => {
  try {
    await api.langue(e.target.value);
    location.reload();
  } catch (x) {
    message(tr("Changement de langue impossible"), x.message);
  }
};

// ---------- démarrage ----------
try {
  favoris = new Set(await api.favoris());
  chargerTypes(await api.types());
  const id = decodeURIComponent(location.hash.slice(1));
  await (id ? ouvrir(id) : accueil());
} catch (e) {
  message(tr("Démarrage impossible"), e.message);
}
