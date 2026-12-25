"""Langue de l'application. Le français est écrit dans le code, l'anglais vient de static/lang/en.json.

Hors d'une requête web (tests, scripts), tout reste en français.
"""
import json
import re
from pathlib import Path

from flask import g, has_request_context

LANGUES = {"fr": "Français", "en": "English"}
ANGLAIS = json.loads((Path(__file__).resolve().parent / "static/lang/en.json").read_text(encoding="utf-8"))


def dico():
    return ANGLAIS if has_request_context() and g.get("langue") == "en" else {}


def tr(texte, *valeurs):
    """tr("Broche {0}", 3) : traduit, puis remplace {0} par 3."""
    s = dico().get(texte, texte)
    return re.sub(r"\{(\d)\}", lambda m: str(valeurs[int(m[1])]), s) if valeurs else s


def traduire_type(t):
    """Un connecteur du catalogue dans la langue en cours. Ceux de l'utilisateur ne passent pas par ici."""
    if not dico():
        return t
    return {**t, **{k: tr(t[k]) for k in ("nom", "famille", "usage", "aspect", "avert")},
            "noms": [tr(x) for x in t["noms"]], "mots": f"{t['mots']} {t['nom']}"}


def traduire_cable(c):
    """Un exemple fourni avec l'application."""
    return {**c, "nom": tr(c["nom"]), "connecteurs": [{**x, "noms": [tr(n) for n in x["noms"]]} for x in c["connecteurs"]]}
