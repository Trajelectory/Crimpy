"""Crimpy : éditeur local de plans de câbles et de faisceaux.

Un câble = un fichier JSON dans cables/. Pas de base de données.
Lancement : python app.py   puis http://127.0.0.1:5080
Exécutable : pyinstaller crimpy.spec
"""
import json
import mimetypes
import os
import re
import socket
import sys
import threading
import unicodedata
import urllib.request
import webbrowser
from datetime import datetime
from pathlib import Path

from flask import Flask, Response, abort, g as contexte, jsonify, render_template, request

import wireviz_io
from langue import LANGUES, dico, tr, traduire_cable, traduire_type

# Sous Windows, le registre associe parfois .js à text/plain : le navigateur refuse alors les modules.
mimetypes.add_type("text/javascript", ".js")

VERSION = "1.5.0"
BASE = Path(__file__).resolve().parent
EXE = getattr(sys, "frozen", False)  # vrai dans Crimpy.exe : BASE est alors un dossier temporaire
COULEURS = {"BK", "BN", "RD", "OG", "YE", "GN", "BU", "VT", "GY", "WH", "PK", "TQ", "SH"}  # SH : tresse de blindage
GAINES = {"none", "tress", "thermo", "nappe"}
STYLES = {"dup", "jst", "mf", "idc", "xt", "bor", "jack", "db9", "nu", "epi", "forme", "fiche", "cosse", "ffc"}
RE_FORMES = re.compile(r"(\w+): \{\s*nom:")  # la liste des formes vit dans static/js/formes.js
FORMES = set(RE_FORMES.findall((Path(__file__).resolve().parent / "static/js/formes.js").read_text(encoding="utf-8")))
DISPOS = {"forme": FORMES, "fiche": {"jack2", "jack3", "jack4", "rca", "banane", "bnc", "sma", "ufl"}, 
          "cosse": {"faston", "oeillet", "fourche", "ronde", "embout", "embout2", "croco", "grip"}, "epi": {"", "wago", "bout"}}
RE_FIL = re.compile(r"[A-Z]{2}(/[A-Z]{0,2}(/[A-H]?)?)?")
AWG = (6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32)
RE_FICHIER = re.compile(r"[a-z0-9][a-z0-9-]{0,79}")
RE_REPERE = re.compile(r"[A-Za-z0-9_-]{1,20}")
VERROU = threading.Lock()


class Invalide(ValueError):
    """Données reçues incohérentes : renvoyé en 400 avec le message."""


# ---------- fichiers ----------
def lire(chemin):
    return json.loads(Path(chemin).read_text(encoding="utf-8"))


def ecrire(chemin, donnees):
    """Écrit à côté puis remplace, pour ne jamais laisser un fichier à moitié écrit."""
    chemin = Path(chemin)
    chemin.parent.mkdir(parents=True, exist_ok=True)
    tmp = chemin.with_suffix(".tmp")
    tmp.write_text(json.dumps(donnees, ensure_ascii=False, indent=1), encoding="utf-8")
    os.replace(tmp, chemin)


def slug(texte):
    s = unicodedata.normalize("NFD", texte).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:60] or "cable"


# ---------- validation ----------
def nombre(v, mini, maxi, quoi):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not mini <= v <= maxi:
        raise Invalide(tr("{0} : valeur attendue entre {1} et {2}", quoi, mini, maxi))
    return v


def entier(v, mini, maxi, quoi):
    return int(nombre(v, mini, maxi, quoi))


def texte(v, maxi=200):
    return str(v if v is not None else "")[:maxi]


def anciennes_gaines(d):
    """Format 1 : une gaine par liaison, ou commune à des liaisons entières. Traduites en gaines posées sur des fils."""
    communes = [g for g in d.get("gaines", []) if "liaisons" in g]
    seules = [(c, g) for c, g in d.get("liaisons", {}).items() if g.get("gaine") in GAINES - {"none"}]
    pris, out, faits = {str(g["id"]) for g in d.get("gaines", [])}, [], set()

    def fils(cles):
        return [str(f["id"]) for f in d["fils"] if {str(f["de"]), str(f["vers"])} in [set(c.split("|")) for c in cles]]

    for g in communes:
        cles = [c for c in map(str, g["liaisons"]) if c not in faits]
        faits.update(cles)
        out.append({"id": g["id"], "gaine": g["gaine"], "longueur": g["longueur"], "fils": fils(cles)})
    for cle, g in seules:
        if cle not in faits:
            n = next(i for i in range(1, 999) if f"G{i}" not in pris)
            pris.add(f"G{n}")
            out.append({"id": f"G{n}", "gaine": g["gaine"], "longueur": g["longueur"], "fils": fils([cle])})
    return out


def valider_cable(d):
    """Renvoie une copie propre du câble, ou lève Invalide."""
    if not isinstance(d, dict):
        raise Invalide(tr("Câble illisible"))
    try:
        connecteurs, broches = [], {}
        for c in d["connecteurs"]:
            repere = str(c["id"])
            if not RE_REPERE.fullmatch(repere) or repere in broches:
                raise Invalide(tr("Repère de connecteur invalide ou en double : {0}", repere))
            n = entier(c["n"], 1, 100, tr("{0}, nombre de broches", repere))
            coque = bool(c.get("coque"))
            broches[repere] = n + coque  # la coque compte comme un contact de plus, après les autres
            noms = [texte(x, 20) for x in c.get("noms", [])][:n]
            connecteurs.append({
                "id": repere, "type": texte(c["type"], 40), "n": n,
                "x": nombre(c["x"], -1e5, 1e5, tr("Position")), "y": nombre(c["y"], -1e5, 1e5, tr("Position")),
                "flip": bool(c.get("flip")), "genre": c.get("genre") if c.get("genre") in ("M", "F") else "",
                "couleur": c.get("couleur") if c.get("couleur") in COULEURS - {"SH"} else "",
                "coque": coque, "compact": bool(c.get("compact")), "noms": noms + [""] * (n - len(noms)),
            })
        fils, vus = [], set()
        for f in d["fils"]:
            fid = str(f["id"])
            if not RE_REPERE.fullmatch(fid) or fid in vus:
                raise Invalide(tr("Identifiant de fil invalide ou en double : {0}", fid))
            vus.add(fid)
            for bout, broche in (("de", "deB"), ("vers", "versB")):
                if f[bout] not in broches or not 0 <= f[broche] < broches[f[bout]]:
                    raise Invalide(tr("Le fil {0} pointe sur une broche qui n'existe pas", fid))
            filet = f.get("filet", "")
            if f["couleur"] not in COULEURS or (filet and filet not in COULEURS - {"SH"}):
                raise Invalide(tr("Couleur inconnue sur le fil {0}", fid))
            if f["awg"] not in AWG:
                raise Invalide(tr("Section inconnue sur le fil {0}", fid))
            fils.append({
                "id": fid, "de": f["de"], "deB": int(f["deB"]), "vers": f["vers"], "versB": int(f["versB"]),
                "couleur": f["couleur"], "filet": filet, "awg": f["awg"],
                "courant": nombre(f.get("courant", 0), 0, 1000, tr("Courant")),
                "paire": texte(f.get("paire", ""), 1),
                "coupe": f.get("coupe") if f["couleur"] == "SH" and f.get("coupe") in ("de", "vers") else "",
            })
        liaisons = {}
        for cle, g in d.get("liaisons", {}).items():
            bouts = cle.split("|")
            if len(bouts) == 2 and all(b in broches for b in bouts):
                liaisons[cle] = {"longueur": nombre(g["longueur"], 0.1, 1e5, tr("Longueur"))}
        gaines, ids = [], set()
        for g in anciennes_gaines(d) + d.get("gaines", []):
            if "liaisons" in g:
                continue
            gid = str(g["id"])
            if not RE_REPERE.fullmatch(gid) or gid in ids or g["gaine"] not in GAINES - {"none"}:
                raise Invalide(tr("Gaine invalide"))
            ids.add(gid)
            couverts = [x for x in dict.fromkeys(map(str, g["fils"])) if x in vus]
            if couverts:  # place : repère du connecteur ou de l'épissure qui la porte, vide si elle est au milieu
                gaines.append({"id": gid, "gaine": g["gaine"], "fils": couverts,
                               "longueur": nombre(g["longueur"], 0.1, 1e5, tr("Longueur de gaine")),
                               "place": g.get("place") if g.get("place") in broches else "",
                               "ecart": nombre(g.get("ecart") or 0, 0, 1e5, tr("Écart"))})
        return {
            "format": 2, "rev": entier(d.get("rev", 0), 0, 1e12, tr("Révision")),
            "nom": texte(d.get("nom"), 120), "notes": texte(d.get("notes"), 5000),
            "marge": nombre(d.get("marge", 5), 0, 1000, tr("Marge")),
            "awg": d["awg"] if d.get("awg") in AWG else 24,
            "connecteurs": connecteurs, "fils": fils, "liaisons": liaisons, "gaines": gaines,
        }
    except (KeyError, TypeError, AttributeError) as e:
        raise Invalide(tr("Câble incomplet ou mal formé ({0})", e)) from e


def valider_type(t):
    try:
        if not RE_FICHIER.fullmatch(t["id"]):
            raise Invalide(tr("Identifiant invalide"))
        if not re.fullmatch(r"#[0-9a-fA-F]{6}", t["couleur"]):
            raise Invalide(tr("Couleur attendue sous la forme #aabbcc"))
        if t["style"] not in STYLES:
            raise Invalide(tr("Style de dessin inconnu"))
        dispo = texte(t.get("dispo"), 20)
        if t["style"] in DISPOS and dispo not in DISPOS[t["style"]]:
            raise Invalide(tr("Forme inconnue"))
        fils = [str(x) for x in t.get("fils", [])][:100]
        if any(x and not RE_FIL.fullmatch(x) or any(y not in COULEURS for y in x.split("/")[:2] if y) for x in fils):
            raise Invalide(tr("Couleurs de fils par défaut invalides"))
        nom = texte(t["nom"], 60).strip()
        if not nom:
            raise Invalide(tr("Il faut un nom"))

        def plage(v):
            a, b = entier(v[0], 0, 40, tr("AWG")), entier(v[1], 0, 40, tr("AWG"))
            return [min(a, b), max(a, b)]

        def option(v, maxi, quoi):
            return None if v in (None, "") else nombre(v, 0, maxi, quoi)

        lien = texte(t.get("datasheet"), 500).strip()
        if lien and not re.match(r"https?://", lien):
            raise Invalide(tr("Le lien de datasheet doit commencer par http"))
        mini = entier(t["min"], 1, 100, tr("Broches min"))
        maxi = entier(t["max"], mini, 100, tr("Broches max"))
        return {
            "id": t["id"], "nom": nom, "famille": texte(t.get("famille"), 40).strip() or tr("Perso"),
            "style": t["style"], "couleur": t["couleur"], "pas": nombre(t.get("pas") or 0, 0, 100, tr("Pas")),
            "courant": option(t.get("courant"), 1000, tr("Courant")), "tension": option(t.get("tension"), 1e5, tr("Tension")),
            "awg": plage(t["awg"]), "rangees": 2 if t.get("rangees") == 2 else 1, "zigzag": bool(t.get("zigzag")),
            "min": mini, "max": maxi, "defaut": entier(t["defaut"], mini, maxi, tr("Broches par défaut")),
            "verrou": bool(t.get("verrou")), "nervures": bool(t.get("nervures")),
            "noms": [texte(x, 20) for x in t.get("noms", [])][:100],
            "usage": texte(t.get("usage"), 500), "aspect": texte(t.get("aspect"), 500), "mots": texte(t.get("mots"), 200),
            "boitier": texte(t.get("boitier"), 80),
            "contacts": [{"ref": texte(c["ref"], 60), "awg": plage(c["awg"])} for c in t.get("contacts", [])][:10],
            "verifie": bool(t.get("verifie")), "p1": t["p1"] if t.get("p1") in ("hg", "hd", "bg", "bd") else "hg",
            "p1_verifie": bool(t.get("p1_verifie")), "datasheet": lien,
            "genres": bool(t.get("genres")), "genre": t.get("genre") if t.get("genre") in ("M", "F") else "",
            "coque": bool(t.get("coque")), "dispo": dispo if t["style"] in DISPOS else "", "fils": fils,
            "etiq": [texte(x, 10) for x in t.get("etiq", [])][:100], "avert": texte(t.get("avert"), 500),
            "brochage": bool(t.get("brochage")), "capacite": entier(t.get("capacite") or 0, 0, 20, tr("Nombre de fils")),
        }
    except (KeyError, TypeError, IndexError, AttributeError) as e:
        raise Invalide(tr("Connecteur incomplet ({0})", e)) from e


# ---------- application ----------
def dossier_donnees():
    """Où vivent les câbles : à côté du code, ou pour l'exe à côté de lui s'il y a déjà un dossier cables, sinon Documents."""
    if os.environ.get("CRIMPY_DOSSIER"):
        return Path(os.environ["CRIMPY_DOSSIER"])
    if not EXE:
        return BASE
    voisin = Path(sys.executable).resolve().parent
    if (voisin / "cables").is_dir():
        return voisin
    documents = Path.home() / "Documents"
    return (documents if documents.is_dir() else Path.home()) / "Crimpy"


def creer_app(dossier=None, quitter=None):
    app = Flask(__name__)
    app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0
    app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024
    app.json.sort_keys = False
    racine = Path(dossier or dossier_donnees())
    cables = racine / "cables"
    perso = racine / "data" / "mes_connecteurs.json"
    favoris = racine / "data" / "favoris.json"
    reglages = racine / "data" / "reglages.json"
    hotes = {"127.0.0.1", "localhost"} | set(filter(None, os.environ.get("CRIMPY_HOTES", "").split(",")))
    cables.mkdir(parents=True, exist_ok=True)

    @app.before_request
    def hote_local():
        # Empêche un site web ouvert à côté d'atteindre l'appli par un faux nom de domaine.
        if request.host.rsplit(":", 1)[0] not in hotes:
            abort(403)

    @app.before_request
    def choisir_langue():
        # Le choix de l'utilisateur, sinon la langue de son navigateur, sinon l'anglais.
        try:
            choix = lire(reglages).get("langue")
        except (OSError, ValueError, AttributeError):
            choix = None
        contexte.langue = choix if choix in LANGUES else request.accept_languages.best_match(LANGUES, "en")

    @app.put("/api/langue")
    def langue_ecrire():
        choix = (request.get_json() or {}).get("langue")
        if choix not in LANGUES:
            raise Invalide(tr("Langue inconnue"))
        with VERROU:
            ecrire(reglages, {"langue": choix})
        return jsonify(ok=True)

    @app.errorhandler(Invalide)
    def invalide(e):
        return jsonify(erreur=str(e)), 400

    @app.errorhandler(404)
    def introuvable(_):
        return jsonify(erreur=tr("Introuvable")), 404

    def fichier(cid):
        if not RE_FICHIER.fullmatch(cid):
            abort(404)
        return cables / f"{cid}.json"

    def catalogue():
        types = {t["id"]: {**traduire_type(t), "perso": False} for t in lire(BASE / "data" / "connecteurs.json")}
        for t in lire(perso) if perso.exists() else []:
            types[t["id"]] = {**valider_type(t), "perso": True, "origine": t["id"] in types}
        return list(types.values())

    def creer(donnees):
        propre = {**valider_cable(donnees), "rev": 1}
        with VERROU:
            racine_nom, i = slug(propre["nom"]), 1
            cid = racine_nom
            while fichier(cid).exists():
                i += 1
                cid = f"{racine_nom}-{i}"
            ecrire(fichier(cid), propre)
        return {"id": cid, "cable": propre}

    @app.get("/")
    def accueil():
        return render_template("index.html", quitter=quitter is not None, version=VERSION, dossier=cables,
                               langue=contexte.langue, langues=LANGUES, dico=dico(), tr=tr)

    @app.get("/favicon.ico")
    def favicon():
        return app.send_static_file("img/crimpy.ico")

    @app.get("/api/version")
    def version():
        return jsonify(app="crimpy", version=VERSION)

    @app.post("/api/quitter")
    def arreter():
        request.get_json()  # le type JSON obligatoire empêche un autre site d'envoyer cette requête
        if quitter is None:
            abort(404)
        threading.Timer(0.3, quitter).start()
        return jsonify(ok=True)

    @app.get("/api/connecteurs")
    def types_liste():
        return jsonify(catalogue())

    @app.put("/api/connecteurs/<tid>")
    def type_enregistrer(tid):
        t = valider_type({**(request.get_json() or {}), "id": tid})
        with VERROU:
            autres = [x for x in (lire(perso) if perso.exists() else []) if x["id"] != tid]
            ecrire(perso, autres + [t])
        return jsonify(catalogue())

    @app.delete("/api/connecteurs/<tid>")
    def type_supprimer(tid):
        with VERROU:
            ecrire(perso, [x for x in (lire(perso) if perso.exists() else []) if x["id"] != tid])
        return jsonify(catalogue())

    @app.get("/api/favoris")
    def favoris_lire():
        return jsonify(lire(favoris) if favoris.exists() else [])

    @app.put("/api/favoris")
    def favoris_ecrire():
        recus = request.get_json()
        if not isinstance(recus, list) or not all(isinstance(x, str) and RE_FICHIER.fullmatch(x) for x in recus):
            raise Invalide(tr("Favoris mal formés"))
        with VERROU:
            ecrire(favoris, sorted(set(recus))[:500])
        return jsonify(ok=True)

    @app.get("/api/cables")
    def cables_liste():
        out = []
        for f in sorted(cables.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True):
            if not RE_FICHIER.fullmatch(f.stem):
                continue
            try:
                quand = datetime.fromtimestamp(f.stat().st_mtime).isoformat(timespec="minutes")
                out.append({"id": f.stem, "modifie": quand, "cable": valider_cable(lire(f))})
            except (ValueError, OSError) as e:
                out.append({"id": f.stem, "erreur": str(e)})
        exemples = [traduire_cable(valider_cable(lire(f))) for f in sorted((BASE / "exemples").glob("*.json"))]
        return jsonify(cables=out, exemples=exemples)

    @app.post("/api/cables")
    def cable_creer():
        return jsonify(creer(request.get_json())), 201

    @app.get("/api/cables/<cid>")
    def cable_lire(cid):
        f = fichier(cid)
        if not f.exists():
            abort(404)
        return jsonify(id=cid, cable=valider_cable(lire(f)))

    @app.put("/api/cables/<cid>")
    def cable_enregistrer(cid):
        propre, f = valider_cable(request.get_json()), fichier(cid)
        with VERROU:
            if not f.exists():
                abort(404)
            if lire(f).get("rev", 0) != propre["rev"]:
                return jsonify(erreur=tr("Ce câble a été modifié dans une autre fenêtre.")), 409
            propre["rev"] += 1
            ecrire(f, propre)
        return jsonify(rev=propre["rev"])

    @app.delete("/api/cables/<cid>")
    def cable_supprimer(cid):
        f = fichier(cid)
        if not f.exists():
            abort(404)
        corbeille = cables / "corbeille"
        corbeille.mkdir(exist_ok=True)
        os.replace(f, corbeille / f"{cid}-{datetime.now():%Y%m%d-%H%M%S}.json")
        return jsonify(ok=True)

    @app.post("/api/importer")
    def importer():
        recu = request.get_json() or {}
        try:
            cable, remarques = wireviz_io.importer(texte(recu.get("yaml"), 2_000_000), texte(recu.get("nom"), 120), catalogue())
        except wireviz_io.ErreurImport as e:
            raise Invalide(str(e)) from e
        return jsonify(**creer(cable), remarques=remarques), 201

    @app.get("/api/cables/<cid>/wireviz")
    def exporter(cid):
        f = fichier(cid)
        if not f.exists():
            abort(404)
        types = {t["id"]: t for t in catalogue()}
        return Response(wireviz_io.exporter(valider_cable(lire(f)), types), mimetype="text/plain; charset=utf-8")

    return app


# ---------- lancement ----------
def deja_lance(port):
    """Vrai si un Crimpy répond déjà sur ce port."""
    try:
        sans_proxy = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        with sans_proxy.open(f"http://127.0.0.1:{port}/api/version", timeout=1) as r:
            return json.load(r).get("app") == "crimpy"
    except (OSError, ValueError, AttributeError):
        return False


def port_libre(port):
    """Le port demandé, ou l'un des suivants s'il est pris par un autre logiciel."""
    for p in range(port, port + 20):
        with socket.socket() as s:
            s.settimeout(0.5)
            if s.connect_ex(("127.0.0.1", p)) != 0:
                return p
    raise SystemExit("Aucun port libre pour Crimpy")


def main():
    if EXE and sys.stdout is None:  # exe sans console : rien où écrire
        sys.stdout = sys.stderr = open(os.devnull, "w", encoding="utf-8")
    hote = os.environ.get("CRIMPY_HOTE", "127.0.0.1")
    port = int(os.environ.get("CRIMPY_PORT", "5080"))
    navigateur = not os.environ.get("CRIMPY_SANS_NAVIGATEUR")
    if deja_lance(port):
        print(f"Crimpy tourne déjà : http://127.0.0.1:{port}")
        if navigateur:
            webbrowser.open(f"http://127.0.0.1:{port}")
        return
    port = port_libre(port)
    if navigateur:
        threading.Timer(1, webbrowser.open, [f"http://127.0.0.1:{port}"]).start()
    print(f"Crimpy : http://127.0.0.1:{port}   (Ctrl+C pour arrêter)")
    creer_app(quitter=lambda: os._exit(0)).run(host=hote, port=port, debug=False, threaded=True)


if __name__ == "__main__":
    main()
