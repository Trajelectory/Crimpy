// Échanges avec le serveur Flask.
import { tr } from "./langue.js";
export class ErreurApi extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}
async function appel(methode, url, corps, extra = {}) {
  let r;
  try {
    r = await fetch(url, {
      method: methode,
      headers: corps ? { "Content-Type": "application/json" } : {},
      body: corps && JSON.stringify(corps),
      ...extra,
    });
  } catch {
    throw new ErreurApi(tr("Serveur injoignable. Crimpy est-il encore lancé ?"), 0);
  }
  const type = r.headers.get("Content-Type") || "",
    d = type.includes("json") ? await r.json() : await r.text();
  if (!r.ok) throw new ErreurApi(d.erreur || tr("Erreur {0}", r.status), r.status);
  return d;
}
const c = (id) => `/api/cables/${encodeURIComponent(id)}`;
export const api = {
  types: () => appel("GET", "/api/connecteurs"),
  enregistrerType: (t) => appel("PUT", `/api/connecteurs/${encodeURIComponent(t.id)}`, t),
  supprimerType: (id) => appel("DELETE", `/api/connecteurs/${encodeURIComponent(id)}`),
  favoris: () => appel("GET", "/api/favoris"),
  enregistrerFavoris: (l) => appel("PUT", "/api/favoris", l),
  cables: () => appel("GET", "/api/cables"),
  lire: (id) => appel("GET", c(id)),
  creer: (cable) => appel("POST", "/api/cables", cable),
  enregistrer: (id, cable, extra) => appel("PUT", c(id), cable, extra),
  supprimer: (id) => appel("DELETE", c(id)),
  langue: (l) => appel("PUT", "/api/langue", { langue: l }),
  importer: (yaml, nom) => appel("POST", "/api/importer", { yaml, nom }),
  quitter: () => appel("POST", "/api/quitter", {}),
  wireviz: (id) => appel("GET", `${c(id)}/wireviz`),
};
