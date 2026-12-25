# Crimpy

Visual editor for custom cables and wiring harnesses: illustrated connectors, drag-to-wire, error checks and printable build sheets.

*[Version française](README.fr.md)*. The interface itself is in French for now.

![Crimpy editor: a JST XH connector wired to a Dupont and a Qwiic connector](docs/plan.png)

## Features

- **Illustrated connector library**: Dupont, IDC, JST (SH, GH, ZH, PH, XH, VH, SM), Qwiic, Molex (KK 254, Micro-Fit, Mini-Fit Jr), XT30/XT60, screw terminals, DC jack, DB9, bare wires. Add or edit your own types.
- **Drag-to-wire**, or automatic wiring by pin name (TX and RX are crossed) or one-to-one.
- **Per-wire settings**: colour, stripe, gauge, twisted pair and current, with the voltage drop calculated. Length and sleeving are set per bundle.
- **Multi-branch harnesses and splices.**
- **Live checks**: shorts (including through a splice), mismatched voltages, TX on TX, swapped SDA/SCL, wire gauge that doesn't fit the contact, too much current, and more.
- **Build sheet**: drawing, cut list, bill of materials and numbered connector faces.
- **Exports**: PDF (through the browser's print dialog), SVG, PNG, CSV, JSON and WireViz YAML. WireViz YAML import too.
- **Local and offline**: plain JSON files, no account, no database.

![Printable build sheet with the drawing and the cut list](docs/fiche.png)

## Install

You need Python 3.10 or later.

**Windows**: double-click `lancer.bat`. The first run installs Flask and PyYAML in `%LOCALAPPDATA%\Crimpy`.

**Linux and macOS**:

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python app.py
```

Crimpy opens at http://127.0.0.1:5080.

## Before you crimp

**The position of pin 1 is not verified for any of the connectors supplied.** Check the datasheet, then set it once in « Modifier ce type » (Edit this type) and tick « Broche 1 vérifiée » (Pin 1 verified). Until then, Crimpy shows a warning. Ratings marked « à confirmer » (to be confirmed) need the same check.

The checks help you catch mistakes. They don't replace a continuity test.

## Controls

| Action | How |
|---|---|
| Connect two pins | Drag from one to the other, or click both |
| Join several wires | Place a splice (« Épissure ») and drag each wire to it |
| Move a connector | Drag it, or use the arrow keys |
| Zoom and pan | Mouse wheel, drag the background |
| Delete | Delete |
| Undo, redo | Ctrl+Z, Ctrl+Y |
| Print or save as PDF | Ctrl+P |

## Your data

- `cables/`: one JSON file per cable, saved automatically. Deleted cables go to `cables/corbeille/`.
- `data/mes_connecteurs.json`: the connector types you created or changed.

Git ignores both. To update Crimpy, keep these two and replace everything else.

## WireViz

Import reads `connectors`, `cables` and `connections`. Images, additional components and arrows between mated connectors are skipped, and Crimpy tells you so. Export drops sleeving, twisted pairs, currents and positions.

Crimpy is an independent project, not affiliated with [WireViz](https://github.com/wireviz/WireViz).

## Settings

Environment variables:

| Variable | Purpose |
|---|---|
| `CRIMPY_PORT` | Port, 5080 by default |
| `CRIMPY_DOSSIER` | Folder that holds `cables/` and `data/mes_connecteurs.json` |
| `CRIMPY_SANS_NAVIGATEUR=1` | Don't open the browser at startup |
| `CRIMPY_HOTE=0.0.0.0` with `CRIMPY_HOTES=192.168.1.10` | Allow access from the local network at that address. **There is no password.** |

## Code

| File | Role |
|---|---|
| `app.py` | Flask server, files, validation |
| `wireviz_io.py` | WireViz import and export |
| `data/connecteurs.json` | Connector library |
| `exemples/` | Sample cables shown on the home page |
| `static/js/etat.js` | Shared state, constants, undo history |
| `static/js/illustrations.js` | Connector drawings |
| `static/js/plan.js` | Geometry and drawing of the plan |
| `static/js/controles.js` | Checks |
| `static/js/panneaux.js` | Right-hand panel |
| `static/js/fiche.js` | Build sheet, bill of materials, exports |
| `static/js/editeur-type.js` | Connector type editor |
| `static/js/api.js` | Calls to the server |
| `static/js/app.js` | Pages, mouse, keyboard, saving |

The front end is plain JavaScript modules, with no build step.

## Credits

[Barlow](https://github.com/jpt/barlow) typeface, SIL Open Font License (`static/fonts/LICENCE-Barlow.txt`).
