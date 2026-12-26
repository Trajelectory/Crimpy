// Connecteurs de forme normalisée : contour, contacts et détails.
// Vue de référence : mâle côté fils, soit femelle vue de face. Les autres vues en sont le miroir.
const ligne = (n, x, pas, y) => Array.from({ length: n }, (_, k) => [x + k * pas, y]);
const cercle = (angles, r, cx, cy) =>
  angles.map((a) => [cx + r * Math.sin((a * Math.PI) / 180), cy - r * Math.cos((a * Math.PI) / 180)]);
const alterne = (impairs, pairs) =>
  Array.from({ length: impairs.length + pairs.length }, (_, i) => (i % 2 ? pairs[i >> 1] : impairs[i >> 1]));
const rect = (W, H, r = 3) =>
  `M${r} 0H${W - r}Q${W} 0 ${W} ${r}V${H - r}Q${W} ${H} ${W - r} ${H}H${r}Q0 ${H} 0 ${H - r}V${r}Q0 0 ${r} 0Z`;
const rond = (r) => `M0 ${r}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const subd = (W, H) =>
  `M8 0H${W - 8}Q${W} 0 ${W - 2} 8L${W - 9} ${H - 7}Q${W - 11} ${H} ${W - 18} ${H}H18Q11 ${H} 9 ${H - 7}L2 8Q0 0 8 0Z`;
// Sub-D : rangées numérotées de droite à gauche vues de la femelle
const sub = (rangs, pas = 18, dy = 20) => {
  const large = Math.max(...rangs),
    W = (large - 1) * pas + 56,
    H = (rangs.length - 1) * dy + 34;
  return {
    W,
    H,
    d: subd(W, H),
    P: rangs.flatMap((n, r) => ligne(n, W - 28 - (rangs.length === 3 ? r * 5 - 5 : r * (pas / 2)), -pas, 17 + r * dy)),
  };
};
// Connecteur circulaire à n contacts : couronne, plus un contact central à partir de 7
const couronne = (n) => {
  const centre = n >= 7,
    k = centre ? n - 1 : n,
    p = cercle(
      Array.from({ length: k }, (_, i) => 180 / k + (360 / k) * i),
      n === 1 ? 0 : 19,
      36,
      36,
    );
  return centre ? [...p, [36, 36]] : p;
};
const M12 = (a) => ({ W: 72, H: 72, d: rond(36), P: cercle(a, 18, 36, 36), cle: "haut" });

export const FORMES = {
  usba: { nom: "USB-A 2.0", W: 92, H: 38, d: rect(92, 38), P: ligne(4, 19, 18, 25), plat: 1, langue: [8, 8, 76, 9] },
  usba3: { nom: "USB-A 3.0", W: 112, H: 50, d: rect(112, 50), P: [...ligne(4, 20, 24, 36), ...ligne(5, 16, 20, 15)], plat: 1 },
  usbb: {
    nom: "USB-B 2.0",
    W: 64,
    H: 60,
    d: "M12 0H52L64 12V60H0V12Z",
    P: [
      [42, 18],
      [22, 18],
      [22, 44],
      [42, 44],
    ],
    plat: 1,
    langue: [14, 26, 36, 10],
  },
  usbb3: {
    nom: "USB-B 3.0",
    W: 96,
    H: 84,
    d: "M20 0H76V24H84L96 36V84H0V36L12 24H20Z",
    P: [[58, 44], [38, 44], [38, 70], [58, 70], ...ligne(5, 28, 10, 13)],
    plat: 1,
  },
  usbmini: {
    nom: "USB Mini-B",
    W: 96,
    H: 44,
    d: "M5 0H91L96 17L87 26V44H9V26L0 17Z",
    P: ligne(5, 76, -14, 18),
    plat: 1,
  },
  usbmicro: { nom: "USB Micro-B", W: 86, H: 32, d: "M3 0H83V16L73 32H13L3 16Z", P: ligne(5, 69, -13, 14), plat: 1 },
  usbc: {
    nom: "USB-C, 24 contacts",
    W: 210,
    H: 56,
    d: rect(210, 56, 26),
    P: [...ligne(12, 22, 15, 17), ...ligne(12, 187, -15, 39)],
    plat: 1,
  },

  usbcpcb: { nom: "USB-C sur petit circuit", W: 104, H: 46, d: rect(104, 46, 20), P: ligne(5, 20, 16, 23), plat: 1 },
  hdmi: {
    nom: "HDMI type A",
    W: 200,
    H: 62,
    d: "M6 0H194Q200 0 200 6V34L184 56Q180 62 172 62H28Q20 62 16 56L0 34V6Q0 0 6 0Z",
    P: alterne(ligne(10, 23, 17, 20), ligne(9, 31.5, 17, 42)),
    plat: 1,
  },
  dp: {
    nom: "DisplayPort",
    W: 210,
    H: 58,
    d: "M4 0H206Q210 0 210 4V54Q210 58 206 58H18L0 42V4Q0 0 4 0Z",
    P: alterne(ligne(10, 23, 17.5, 18), ligne(10, 32, 17.5, 40)),
    plat: 1,
  },
  dvid: {
    nom: "DVI-D",
    W: 236,
    H: 78,
    d: rect(236, 78, 8),
    P: [0, 1, 2].flatMap((r) => ligne(8, 20, 18, 18 + r * 21)),
    lame: [178, 34, 42, 10],
  },
  dvii: {
    nom: "DVI-I",
    W: 244,
    H: 78,
    d: rect(244, 78, 8),
    P: [...[0, 1, 2].flatMap((r) => ligne(8, 20, 18, 18 + r * 21)), [186, 20], [222, 20], [186, 58], [222, 58], [204, 39]],
  },
  scart: {
    nom: "Péritel",
    W: 262,
    H: 70,
    d: "M4 0H240L262 22V66Q262 70 258 70H4Q0 70 0 66V4Q0 0 4 0Z",
    P: [...alterne(ligne(10, 22, 22, 49), ligne(10, 33, 22, 21)), [249, 49]],
    plat: 1,
  },
  da15: { nom: "Sub-D 15", ...sub([8, 7]) },
  hd15: { nom: "HD15 (VGA)", ...sub([5, 5, 5], 20) },
  db25: { nom: "Sub-D 25", ...sub([13, 12], 17) },
  xlr3: { nom: "XLR 3", W: 78, H: 78, d: rond(39), P: cercle([65, 295, 180], 20, 39, 39), cle: "haut" },
  din5: { nom: "DIN 5 à 180°", W: 78, H: 78, d: rond(39), P: cercle([270, 180, 90, 225, 135], 23, 39, 36), cle: "haut" },
  mdin4: {
    nom: "Mini-DIN 4",
    W: 74,
    H: 74,
    d: rond(37),
    P: [
      [24, 48],
      [50, 48],
      [20, 28],
      [54, 28],
    ],
    cle: "bas",
  },
  mdin6: {
    nom: "Mini-DIN 6",
    W: 74,
    H: 74,
    d: rond(37),
    P: [
      [47, 54],
      [27, 54],
      [57, 36],
      [17, 36],
      [49, 18],
      [25, 18],
    ],
    cle: "bas",
  },
  // pl : boîtier en plastique, sans coque métal
  sata: { nom: "SATA, alimentation", W: 236, H: 40, d: "M0 0H236V40H222V26H14V40H0Z", P: ligne(5, 38, 40, 13), plat: 1, pl: 1 },
  deans: {
    nom: "Deans (T)",
    W: 88,
    H: 40,
    d: rect(88, 40, 5),
    P: [
      [24, 20],
      [62, 20],
    ],
    plat: 1,
    pl: 1,
  },
  iec: {
    nom: "IEC C13 / C14",
    W: 110,
    H: 78,
    d: "M20 0H90L110 20V78H0V20Z",
    P: [
      [82, 52],
      [28, 52],
      [55, 26],
    ],
    plat: 1,
    pl: 1,
  },
  speakon: { nom: "Speakon NL4", W: 78, H: 78, d: rond(39), P: cercle([315, 45, 135, 225], 21, 39, 39), cle: "haut", pl: 1 },
  powercon: { nom: "powerCON", W: 78, H: 78, d: rond(39), P: cercle([300, 60, 180], 20, 39, 39), cle: "haut", pl: 1 },
  obd: {
    nom: "OBD-II",
    W: 200,
    H: 72,
    d: "M6 0H194Q200 0 199 6L186 66Q184 72 178 72H22Q16 72 14 66L1 6Q0 0 6 0Z",
    P: [...ligne(8, 27, 21, 20), ...ligne(8, 27, 21, 52)],
    plat: 1,
    pl: 1,
  },
  gx: { nom: "Rond à n contacts (GX)", W: 72, H: 72, d: rond(36), P: couronne, cle: "haut" },
  m8_3: { nom: "M8, 3 contacts", ...M12([120, 240, 0]), etiq: ["1", "3", "4"] },
  m8_4: { nom: "M8, 4 contacts", ...M12([125, 55, 235, 305]) },
  m12_4: { nom: "M12, 4 contacts", ...M12([45, 315, 225, 135]) },
  m12_5: {
    nom: "M12, 5 contacts",
    W: 72,
    H: 72,
    d: rond(36),
    P: [...cercle([45, 315, 225, 135], 20, 36, 36), [36, 36]],
    cle: "haut",
  },
  rj45: { nom: "RJ45, 8 contacts", W: 128, H: 74, d: rect(128, 74), P: ligne(8, 22, 12, 18), peigne: 1, clip: [44, 62, 40, 20] },
  rj11: { nom: "RJ11, 4 contacts", W: 98, H: 70, d: rect(98, 70), P: ligne(4, 28, 14, 18), peigne: 1, clip: [30, 58, 38, 20] },
};
export const FICHES = {
  jack2: ["T", "S"],
  jack3: ["T", "R", "S"],
  jack4: ["T", "R1", "R2", "S"],
  rca: ["+", "⏚"],
  banane: ["1"],
  bnc: ["+", "⏚"],
  sma: ["+", "⏚"],
  ufl: ["+", "⏚"],
};
export const COSSES = ["faston", "oeillet", "fourche", "ronde", "embout", "embout2", "croco", "grip"];
export const contacts = (dispo, n) => {
  const f = FORMES[dispo];
  return typeof f.P === "function" ? f.P(n) : f.P;
};
// Nombre de contacts imposé par la forme, ou 0 s'il est libre
export const nombreImpose = (style, dispo) =>
  style === "forme"
    ? typeof FORMES[dispo]?.P === "function"
      ? 0
      : (FORMES[dispo]?.P.length ?? 0)
    : style === "fiche"
      ? (FICHES[dispo]?.length ?? 0)
      : style === "cosse"
        ? 1
        : style === "db9"
          ? 9
          : 0;
