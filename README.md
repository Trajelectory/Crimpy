<img src="docs/icone.png" alt="" width="112">

# Crimpy

Visual editor for custom cables and wiring harnesses: illustrated connectors, drag-to-wire, error checks and printable build sheets.

*[Version française](README.fr.md)*. The app comes in English and French: pick your language on the home page.

![Crimpy editor: a JST XH connector wired to a Dupont and a Qwiic connector](docs/plan-en.png)

## Features

- **111 illustrated connector types**, searchable, with favourites:
  - Dupont (male and female), IDC, JST, Molex, Qwiic, Grove, SWD, FFC
  - XT, EC3/EC5, Deans, MR30/60, Powerpole, screw and pluggable terminals, mains (IEC, powerCON)
  - Wire ferrules (single and twin), crimp lugs, butt splices, Wago 221
  - BNC, SMA, U.FL, crocodile and hook clips
  - PC power (ATX, EPS, PCIe, SATA, Molex 4-pin) and fans
  - Audio (XLR, jacks, RCA, DIN/MIDI, Speakon), GX12/GX16, M8, M12
  - Automotive and solar: Deutsch DT, Superseal, OBD-II, MC4
  - USB (A, B, Mini, Micro, C), VGA, SCART, S-Video, RJ45, Sub-D
  - HDMI, DisplayPort, DVI and USB 3, as pinout references only
- **Your own types**: create one, or edit any of those supplied.
- **Male and female** versions, with mirrored numbering.
- **Drag-to-wire**, or automatic wiring by pin name (TX and RX are crossed) or one-to-one.
- **Per-wire settings**: colour, stripe, gauge, twisted pair and current, with the voltage drop calculated. Length is set per bundle.
- **Sleeves placed where you want them**, heat-shrink or braided: pick the wires, the length and the position (against a connector, in the middle, over a splice). A wire can go through several sleeves.
- **Ribbon cable** between two IDC connectors: grey, wire 1 red, counted as one piece.
- **Change the type** of a connector already wired, without losing the wires.
- **Multi-branch harnesses, splices and shield braids**, connected at one end or both.
- **Live checks**: shorts (including through a splice), mismatched voltages, TX on TX, swapped SDA/SCL, wire gauge that doesn't fit the contact, too much current, swapped or untwisted differential pairs, and more.
- **Build sheet**: drawing, cut list, bill of materials and numbered connector faces.
- **Exports**: PDF (through the browser's print dialog), SVG, PNG, CSV, JSON and WireViz YAML. WireViz YAML import too.
- **English and French** interface.
- **Local and offline**: plain JSON files, no account, no database.

![Printable build sheet with the drawing and the cut list](docs/fiche-en.png)

## Install

**Windows**: download `Crimpy.exe` from the [latest release](../../releases/latest) and run it. No Python needed. Crimpy opens in your browser; click **Quit** on the home page to stop it. The exe is not signed, so Windows may show a SmartScreen warning the first time: choose "More info", then "Run anyway".

Your cables are saved in `Documents\Crimpy`, or next to the exe if there is a `cables` folder there.

**Windows, from source**: with Python 3.10 or later, double-click `lancer.bat`. The first run installs Flask and PyYAML in `%LOCALAPPDATA%\Crimpy`. `fabriquer-exe.bat` builds the exe.

**Linux and macOS**, with Python 3.10 or later:

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python app.py
```

Crimpy opens at http://127.0.0.1:5080.

## Before you crimp

**The position of pin 1 is not verified for any of the connectors supplied.** Check the datasheet, then set it once in "Edit this type" and tick "Pin 1 verified". Until then, Crimpy shows a warning. Pinouts marked "standard" were cross-checked online. Ratings marked "to be confirmed" need the same check.

The checks help you catch mistakes. They don't replace a continuity test.

**High-speed links** (HDMI, DisplayPort, DVI, USB 3) need controlled-impedance cable. Buy those ready-made.

## Controls

| Action | How |
|---|---|
| Connect two pins | Drag from one to the other, or click both |
| Join several wires | Place a splice and drag each wire to it |
| Move a connector | Drag it, or use the arrow keys |
| Zoom and pan | Mouse wheel, drag the background |
| Delete | Delete |
| Undo, redo | Ctrl+Z, Ctrl+Y |
| Print or save as PDF | Ctrl+P |

## Your data

- `cables/`: one JSON file per cable, saved automatically. Deleted cables go to `cables/corbeille/`.
- `data/mes_connecteurs.json`: the connector types you created or changed.
- `data/favoris.json`: your favourites.
- `data/reglages.json`: your language.

Git ignores all of these. To update Crimpy, keep these and replace everything else.

## WireViz

Import reads `connectors`, `cables` and `connections`. Images, additional components and arrows between mated connectors are skipped, and Crimpy tells you so. Export drops sleeves, twisted pairs, currents and positions.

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
| `langue.py` | Language choice and translation, server side |
| `static/lang/en.json` | English translation: one line per French string |
| `static/js/langue.js` | Translation in the browser |
| `wireviz_io.py` | WireViz import and export |
| `data/connecteurs.json` | Connector library |
| `exemples/` | Sample cables shown on the home page |
| `static/js/etat.js` | Shared state, constants, undo history |
| `static/js/illustrations.js` | Connector drawings |
| `static/js/formes.js` | Standard shapes: outlines and contact positions |
| `static/js/plan.js` | Drawing of the plan |
| `static/js/trace.js` | Wire routing and sleeve positions |
| `static/js/controles.js` | Checks |
| `static/js/panneaux.js` | Right-hand panel |
| `static/js/fiche.js` | Build sheet, bill of materials, exports |
| `static/js/editeur-type.js` | Connector type editor |
| `static/js/api.js` | Calls to the server |
| `static/js/app.js` | Pages, mouse, keyboard, saving |

The front end is plain JavaScript modules, with no build step.

## Credits

[Barlow](https://github.com/jpt/barlow) typeface, SIL Open Font License (`static/fonts/LICENCE-Barlow.txt`).
