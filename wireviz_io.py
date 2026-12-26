"""Import et export des fichiers YAML de WireViz.

L'import couvre l'usage courant : connectors, cables et connections sous forme de listes.
Ce qui n'est pas repris (images, composants additionnels, flèches...) est signalé dans les remarques.
"""
import re

import yaml

from langue import tr

MM2 = {6: 13.3, 8: 8.37, 10: 5.26, 12: 3.31, 14: 2.08, 16: 1.31, 18: .82, 20: .52, 22: .33, 24: .2, 26: .13, 28: .081, 30: .051, 32: .032}
COULEURS = {"BK", "BN", "RD", "OG", "YE", "GN", "BU", "VT", "GY", "WH", "PK", "TQ"}
CODES = {
    "DIN": "WH BN GN YE GY PK BU RD BK VT GYPK RDBU WHGN BNGN WHYE YEBN WHGY GYBN WHPK PKBN WHBU BNBU WHRD BNRD WHBK BNBK",
    "IEC": "BN RD OG YE GN BU VT GY WH BK",
    "BW": "BK WH",
    "T568A": "WHGN GN WHOG BU WHBU OG WHBN BN",
    "T568B": "WHOG OG WHGN BU WHBU GN WHBN BN",
}
# Du plus précis au plus vague : le premier motif trouvé gagne.
MOTIFS = [
    (r"wago.*\b5\b|221-415", "wago5"), (r"wago.*\b3\b|221-413", "wago3"), (r"wago", "wago2"), (r"bout [àa] bout|butt", "bout"),
    (r"(double|twin).*(ferrule|embout)|(ferrule|embout).*(double|twin)", "embout2"), (r"ferrule|embout", "embout"),
    (r"cosse cyl|cosse ronde|bullet", "ronde"), (r"croco|alligator", "croco"), (r"grip.?fil|test hook|hook clip", "grip"),
    (r"\bbnc\b", "bnc"), (r"\bsma\b", "sma"), (r"u\.fl|ipex", "ufl"), (r"\bswd\b", "swd"), (r"\brcy\b", "rcy"),
    (r"molex.*(disque|drive)|\blp4\b", "molex4"), (r"sata", "sata"), (r"deans|t-plug", "deans"), (r"\bec3\b", "ec3"), (r"\bec5\b", "ec5"),
    (r"xt.?150", "xt150"), (r"\bc1[34]\b", "iec"), (r"powercon", "powercon"), (r"speakon", "speakon"), (r"ps/2|mini.?din.?6", "ps2"),
    (r"deutsch", "dt"), (r"superseal", "superseal"), (r"obd", "obd"), (r"\bmc4\b", "mc4"), (r"powerpole", "powerpole"), (r"\bff?c\b|\bfpc\b", "ffc"),
    (r"qwiic|stemma", "qw"), (r"jst.*\bsh\b", "sh"), (r"jst.*\bgh\b", "gh"), (r"jst.*\bzh\b", "zh"), (r"jst.*\bph\b", "ph"),
    (r"jst.*\bxh\b", "xh"), (r"jst.*\bvh\b", "vh"), (r"jst.*\bsm\b", "sm"), (r"micro.?fit", "mc"), (r"mini.?fit", "mf"),
    (r"\bkk\b", "kk"), (r"xt.?30", "xt30"), (r"xt.?60", "xt60"), (r"usb.*c.*(24|full|complet)", "usbc24"), (r"usb.?c|type.?c", "usbc"),
    (r"usb.?a.*3|usb.?3.*a\b", "usba3"), (r"usb.?b.*3|usb.?3.*b\b", "usbb3"), (r"usb.*mini|mini.?usb", "usbmini"),
    (r"usb.*micro|micro.?usb", "usbmicro"), (r"usb.?a", "usba"), (r"usb.?b", "usbb"), (r"hdmi", "hdmi"),
    (r"displayport.*(cran|sink)", "dpe"), (r"displayport", "dps"), (r"dvi-?i", "dvii"), (r"dvi", "dvid"), (r"scart|p[ée]ritel", "scart"),
    (r"vga|hd-?15|de-?15", "vga"), (r"(d-?sub|db|da).*25", "db25"), (r"(d-?sub|db|da).*15", "da15"), (r"xlr", "xlr3"),
    (r"s-?vid[ée]o", "svideo"), (r"midi|din.?5", "din5"), (r"rj-?45.*a\b", "rj45a"), (r"rj-?45|8p8c", "rj45b"), (r"rj-?11", "rj11"),
    (r"gx.?12", "gx12"), (r"gx.?16", "gx16"), (r"\brca\b|cinch", "rca"), (r"picoblade", "pico"), (r"jst.*\beh\b", "eh"), (r"jst.*\bxa\b", "xa"),
    (r"d-?sub|db-?9|de-?9", "db9"), (r"idc|he.?10", "idc"),
    (r"dupont", "dup"), (r"bare|fils nus|ring", "nu"), (r"splice|[ée]pissure", "epi"), (r"bornier|screw|terminal block", "bor"),
]


class ErreurImport(ValueError):
    pass


def _liste(v):
    return v if isinstance(v, list) else [] if v is None else [v]


def _awg(v):
    """'0.25 mm2', '24 AWG' ou un nombre (mm²) vers la section AWG la plus proche."""
    m = re.search(r"\d+(?:[.,]\d+)?", str(v or ""))
    if not m:
        return None
    x = float(m[0].replace(",", "."))
    if "awg" in str(v).lower():
        return min(MM2, key=lambda a: abs(a - x))
    return min(MM2, key=lambda a: abs(MM2[a] - x))


UNITES = {"": 100, "m": 100, "cm": 1, "mm": .1, "in": 2.54, "inch": 2.54, "inches": 2.54, '"': 2.54, "ft": 30.48, "feet": 30.48, "foot": 30.48, "'": 30.48}


def _longueur(v, unite=None):
    """'0.5', '50 cm' ou '3 ft' vers des centimètres. 0 si absente, None si on ne la comprend pas."""
    if v in (None, "", 0):
        return 0
    m = re.fullmatch(r"\s*(\d+(?:[.,]\d+)?|[.,]\d+)\s*([a-zA-Z\"']*)\s*", str(v))
    facteur = UNITES.get((m[2] or str(unite or "")).strip().lower()) if m else None
    return None if facteur is None else float(m[1].replace(",", ".")) * facteur


def _couleur(code, i):
    morceaux = re.findall("..", str(code or "").upper())
    bons = [m for m in morceaux if m in COULEURS]
    if not bons:
        return "RD BK YE GN BU WH OG VT GY BN".split()[i % 10], "", False
    return bons[0], bons[1] if len(bons) > 1 and bons[1] != bons[0] else "", True


def _developper(v):
    """[1, '3-5', GND] vers [1, 3, 4, 5, 'GND']"""
    out = []
    for x in _liste(v):
        m = re.fullmatch(r"(\d+)-(\d+)", str(x))
        if m:
            a, b = int(m[1]), int(m[2])
            out += range(a, b + 1) if a <= b else range(a, b - 1, -1)
        else:
            out.append(x)
    return out


def importer(texte, nom, catalogue):
    try:
        doc = yaml.safe_load(texte)
    except (yaml.YAMLError, RecursionError) as e:
        raise ErreurImport(tr("YAML illisible : {0}", str(e)[:200])) from e
    if not isinstance(doc, dict) or not isinstance(doc.get("connections"), list):
        raise ErreurImport(tr("Ce fichier n'a pas de section « connections » : ce n'est pas un plan WireViz complet."))
    defs, cables = doc.get("connectors") or {}, doc.get("cables") or {}
    if not isinstance(defs, dict) or not isinstance(cables, dict):
        raise ErreurImport(tr("Sections « connectors » ou « cables » mal formées."))
    types = {t["id"]: t for t in catalogue}
    remarques, conns, labels, fils, liaisons, sorties, entrees = [], {}, {}, [], {}, set(), set()
    reperes = {}

    def noter(m):
        if m not in remarques:
            remarques.append(m)

    def modele(ref):
        """'X1' ou 'X1.instance' (gabarits WireViz) vers la définition."""
        ref = str(ref)
        base = ref if ref in defs or ref in cables else ref.split(".")[0]
        return base if base in defs or base in cables else None

    def repere(ref):
        if ref not in reperes:
            r = re.sub(r"[^A-Za-z0-9_-]", "-", ref).strip("-")[:16] or "X"
            base, i = r, 1
            while r in reperes.values():
                i += 1
                r = f"{base}-{i}"
            reperes[ref] = r
        return reperes[ref]

    def connecteur(ref):
        if ref in conns:
            return conns[ref]
        d = defs.get(modele(ref)) or {}
        if not isinstance(d, dict):
            raise ErreurImport(tr("Connecteur {0} mal formé.", ref))
        cherche = f"{d.get('type', '')} {d.get('subtype', '')}".lower()
        t = next((k for motif, k in MOTIFS if k in types and re.search(motif, cherche)), None)
        if t is None:
            t = "nu" if d.get("style") == "simple" else "gen"
            if t == "gen":
                noter(tr("{0} : type « {1} » non reconnu, importé en générique.", ref, texte_court(d.get('type'))))
        noms, pins = [str(x) for x in _liste(d.get("pinlabels"))], _liste(d.get("pins"))
        epi = types[t].get("style") == "epi"
        n = 1 if epi else max(int(d.get("pincount") or 0), len(noms), len(pins), 1)
        coque = bool(not epi and noms and noms[-1] in ("Coque", "Shell") and types[t].get("coque"))
        if coque:  # notre propre export ajoute la coque en dernière broche
            n, noms = n - 1, noms[:-1]
        if types[t]["min"] == types[t]["max"] != n:
            t, coque = "gen", False
        labels[ref] = ([str(p) for p in pins], noms)
        conns[ref] = {"id": repere(ref), "type": t, "n": min(n, 100), "x": 0, "y": 0, "flip": False, "coque": coque,
                      "genre": "F" if re.search(r"female|femelle", cherche) else "M" if re.search(r"\bmale|m[âa]le", cherche) else "",
                      "couleur": str(d["color"]).upper() if str(d.get("color")).upper() in COULEURS else "",
                      "noms": [] if epi else [x[:12] for x in noms]}
        return conns[ref]

    def broche(ref, v):
        c = connecteur(ref)
        if types[c["type"]].get("style") == "epi":
            return 0
        pins, noms = labels[ref]
        v = str(v)
        if v in pins:
            i = pins.index(v)
        elif v in noms:
            i = noms.index(v)
        elif v.isdigit() and int(v) > 0:
            i = int(v) - 1
        else:
            raise ErreurImport(tr("Broche « {0} » introuvable sur {1}.", v, ref))
        c["n"] = max(c["n"], i + 1 - c["coque"])
        if c["n"] > 100:
            raise ErreurImport(tr("{0} : plus de 100 broches.", ref))
        return i

    def fil_couleur(cable, brin):
        d = cables.get(modele(cable)) or {}
        if str(brin).lower() == "s":
            return "SH", ""
        couleurs = _liste(d.get("colors")) or CODES.get(str(d.get("color_code") or "").upper(), "").split()
        etiquettes = [str(x) for x in _liste(d.get("wirelabels"))]
        i = etiquettes.index(str(brin)) if str(brin) in etiquettes else int(brin) - 1 if str(brin).isdigit() else 0
        c, filet, ok = _couleur(couleurs[i % len(couleurs)] if couleurs else "", i)
        if not ok:
            noter(tr("{0} : couleurs absentes ou non reconnues, attribuées automatiquement.", cable))
        return c, filet

    for bloc in doc["connections"]:
        colonnes = []
        for item in _liste(bloc):
            if isinstance(item, dict):
                (ref, v), = list(item.items())[:1] or [("", None)]
                colonnes.append([(str(ref), x) for x in _developper(v)])
            else:
                refs = item if isinstance(item, list) else [item]
                if any(re.fullmatch(r"[<=>-]+", str(r)) for r in refs):
                    noter(tr("Les flèches entre connecteurs accouplés ne sont pas reprises."))
                    colonnes.append(None)
                    continue
                colonnes.append([(str(r), 1) for r in refs])
        if not colonnes:
            continue
        lignes = max((len(c) for c in colonnes if c), default=0)
        colonnes = [c * lignes if c and len(c) == 1 else c for c in colonnes]
        if any(c is not None and len(c) != lignes for c in colonnes):
            raise ErreurImport(tr("Une connexion n'a pas le même nombre de broches et de fils de chaque côté."))
        for k, col in enumerate(colonnes):
            for i, (ref, brin) in enumerate(col or []):
                m = modele(ref)
                if m is None:
                    raise ErreurImport(tr("« {0} » est utilisé mais pas défini.", ref))
                if m not in cables:
                    connecteur(ref)
                    continue
                d = cables[m] or {}
                bouts = []
                for voisin, cote in ((k - 1, "A"), (k + 1, "B")):
                    v = colonnes[voisin][i] if 0 <= voisin < len(colonnes) and colonnes[voisin] else None
                    if v is None or modele(v[0]) in cables:
                        nu = f"{ref}-{cote}"
                        if nu not in conns:
                            conns[nu] = {"id": repere(nu), "type": "nu", "n": lignes, "x": 0, "y": 0, "flip": False, "coque": False, "noms": []}
                            labels[nu] = ([], [])
                            noter(tr("{0} : bout sans connecteur importé en fils nus.", ref))
                        bouts.append((nu, i))
                        conns[nu]["n"] = max(conns[nu]["n"], i + 1)
                    else:
                        bouts.append((v[0], broche(*v)))
                (a, pa), (b, pb) = bouts
                if a == b:
                    noter(tr("{0} : un fil bouclé sur le même connecteur a été ignoré.", a))
                    continue
                sorties.add(a)
                entrees.add(b)
                couleur, filet = fil_couleur(ref, brin)
                ia, ib = conns[a]["id"], conns[b]["id"]
                fils.append({"id": f"f{len(fils) + 1}", "de": ia, "deB": pa, "vers": ib, "versB": pb,
                             "couleur": couleur, "filet": filet, "awg": _awg(d.get("gauge")) or 24, "courant": 0, "paire": ""})
                lg = _longueur(d.get("length"), d.get("length_unit"))
                if lg is None:
                    noter(tr("{0} : longueur « {1} » non comprise, mise à 30 cm.", ref, texte_court(d.get("length"))))
                elif not lg:
                    noter(tr("{0} : longueur absente, mise à 30 cm.", ref))
                liaisons["|".join(sorted((ia, ib), key=cle_tri))] = {
                    "longueur": round(lg or 30, 2)}

    if not conns:
        raise ErreurImport(tr("Aucun connecteur trouvé."))
    for cle in ("additional_bom_items", "metadata", "templates"):
        if doc.get(cle):
            noter(tr("La section « {0} » n'est pas reprise.", cle))
    # Mise en place : départs à gauche, arrivées à droite, intermédiaires au milieu.
    bas = {}
    for ref, c in conns.items():
        col = 0 if ref not in entrees else 2 if ref not in sorties else 1
        c["x"], c["flip"] = (0, 560, 1120)[col] if entrees & sorties else (0, 0, 560)[col], col == 2
        c["y"] = bas.get(col, 0)
        bas[col] = c["y"] + c["n"] * 30 + 80
    awgs = [f["awg"] for f in fils]
    return {"nom": nom or tr("Import WireViz"), "marge": 5, "awg": max(set(awgs), key=awgs.count) if awgs else 24, "notes": "",
            "connecteurs": list(conns.values()), "fils": fils, "liaisons": liaisons}, remarques


def texte_court(v):
    return str(v or tr("non précisé"))[:40]


def cle_tri(repere):
    """Même ordre que dans l'interface : J2 avant J10."""
    return [(0, int(m), "") if m.isdigit() else (1, 0, m.lower()) for m in re.findall(r"\d+|\D+", repere)]


def exporter(cable, types):
    doc = {"connectors": {}, "cables": {}, "connections": []}
    numeros, epi = {}, set()
    for c in cable["connecteurs"]:
        t = types.get(c["type"], {"nom": c["type"]})
        d = {"type": t["nom"]}
        if t.get("genres"):
            d["subtype"] = tr({"M": "mâle", "F": "femelle"}[c["genre"] or t["genre"] or "M"])
        if c.get("couleur"):
            d["color"] = c["couleur"]
        numeros[c["id"]] = [[tr(x) for x in (t.get("etiq") or [])[i:i + 1]] or [i + 1] for i in range(c["n"])]
        numeros[c["id"]] = [int(x[0]) if str(x[0]).isdigit() else x[0] for x in numeros[c["id"]]] + [tr("coque")] * c["coque"]
        if t.get("style") == "epi":
            epi.add(c["id"])
            d["style"] = "simple"
        else:
            d["pins"] = numeros[c["id"]]
            if any(c["noms"]):
                d["pinlabels"] = [n or str(p) for n, p in zip(c["noms"], d["pins"])] + [tr("Coque")] * c["coque"]
        doc["connectors"][c["id"]] = d
    groupes = {}
    for f in cable["fils"]:
        a, b = sorted((f["de"], f["vers"]), key=cle_tri)
        if f["couleur"] != "SH":
            groupes.setdefault((a, b, f["awg"]), []).append(f)
    # WireViz ne connaît qu'une tresse par câble : elle rejoint le premier câble libre entre ces deux connecteurs.
    for f in cable["fils"]:
        if f["couleur"] == "SH":
            a, b = sorted((f["de"], f["vers"]), key=cle_tri)
            libres = [g for k, g in groupes.items() if k[:2] == (a, b) and all(x["couleur"] != "SH" for x in g)]
            (libres[0] if libres else groupes.setdefault((a, b, f["awg"], f["id"]), [])).append(f)
    for i, ((a, b, awg, *_), fs) in enumerate(groupes.items(), 1):
        g = cable["liaisons"].get(f"{a}|{b}") or {"longueur": 30}
        doc["cables"][f"W{i}"] = {"gauge": f"{awg} AWG", "length": g["longueur"] / 100,
                                  "colors": [f["couleur"] + f["filet"] for f in fs if f["couleur"] != "SH"]}
        brins = [j + 1 if f["couleur"] != "SH" else "s" for j, f in enumerate(fs)]
        if "s" in brins:
            doc["cables"][f"W{i}"]["shield"] = True
        if brins == ["s"]:  # WireViz refuse un câble sans aucun fil
            doc["cables"][f"W{i}"] |= {"colors": ["GY"], "notes": tr("Tresse seule")}
            brins = [1]

        def bout(r):
            return r if r in epi else {r: [numeros[r][f["deB"] if f["de"] == r else f["versB"]] for f in fs]}
        doc["connections"].append([bout(a), {f"W{i}": brins}, bout(b)])
    return yaml.safe_dump(doc, allow_unicode=True, sort_keys=False)
