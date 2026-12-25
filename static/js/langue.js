// Langue de l'interface. Le français est écrit dans le code ; l'anglais vient de static/lang/en.json,
// glissé dans la page par le serveur. tr(texte, 3) remplace {0} par 3.
const dico = JSON.parse(document.getElementById("dico")?.textContent || "{}");
export const LANGUE = document.documentElement.lang === "en" ? "en" : "fr";
export const LOCALE = LANGUE === "en" ? "en-GB" : "fr-FR";
export const tr = (texte, ...v) => {
  const s = dico[texte] ?? texte;
  return v.length ? s.replace(/\{(\d)\}/g, (_, i) => v[i]) : s;
};
