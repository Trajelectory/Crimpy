<img src="docs/icone.png" alt="" width="112">

# Crimpy

Éditeur visuel de câbles et faisceaux sur mesure : connecteurs illustrés, câblage à la souris, contrôle d'erreurs et fiche d'atelier.

*[English version](README.md)*

![L'éditeur : un JST XH relié à un Dupont et à un Qwiic](docs/plan.png)

## Fonctions

- **En français et en anglais** : la langue se choisit sur la page d'accueil.
- **111 types de connecteurs illustrés**, avec recherche et favoris :
  - Dupont mâle et femelle, IDC, JST, Molex, Qwiic, Grove, SWD, FFC
  - XT, EC3/EC5, Deans, MR30/60, Powerpole, borniers à vis et débrochables, secteur (IEC, powerCON)
  - Embouts simples et doubles, cosses, manchons bout à bout, Wago 221
  - BNC, SMA, U.FL, pinces crocodile et grip-fils
  - Alimentation PC (ATX, EPS, PCIe, SATA, Molex 4 broches) et ventilateurs
  - Audio (XLR, jacks, RCA, DIN/MIDI, Speakon), GX12/GX16, M8, M12
  - Auto et solaire : Deutsch DT, Superseal, OBD-II, MC4
  - USB (A, B, Mini, Micro, C), VGA, Péritel, S-Vidéo, RJ45, Sub-D
  - HDMI, DisplayPort, DVI et USB 3, en brochage de référence seulement
- **Tes propres types** : à créer, ou à partir de ceux fournis.
- **Mâle et femelle**, avec la numérotation en miroir.
- **Câblage à la souris**, ou automatique par nom de broche (TX et RX croisés) ou 1 pour 1.
- **Réglages par fil** : couleur, filet, section, paire torsadée et courant, avec la chute de tension calculée. La longueur se règle par liaison.
- **Gaines posées où tu veux**, thermo ou tressées : tu choisis les fils, la longueur et la position (contre un connecteur, au milieu, sur une épissure). Un fil peut passer dans plusieurs gaines.
- **Nappe** entre deux connecteurs IDC : grise, fil 1 rouge, comptée comme une seule pièce.
- **Changement de type** d'un connecteur déjà câblé, sans perdre les fils.
- **Faisceaux à plusieurs branches, épissures et tresses de blindage**, reliées à un bout ou aux deux.
- **Contrôles en direct** : court-circuit (même à travers une épissure), tensions différentes, TX sur TX, SDA/SCL inversés, section incompatible avec le contact, courant trop élevé, paires différentielles inversées ou non torsadées, etc.
- **Fiche d'atelier** : plan, liste de coupe, matériel et faces de connecteurs numérotées.
- **Exports** : PDF (par l'impression du navigateur), SVG, PNG, CSV, JSON et YAML WireViz. Import des YAML WireViz.
- **Local et hors ligne** : de simples fichiers JSON, sans compte ni base de données.

![La fiche d'atelier, avec le plan et la liste de coupe](docs/fiche.png)

## Installation

**Windows** : télécharge `Crimpy.exe` dans la [dernière version](../../releases/latest) et lance-le. Pas besoin de Python. Crimpy s'ouvre dans le navigateur ; clique sur **Quitter** sur la page d'accueil pour l'arrêter. L'exe n'est pas signé, Windows peut donc afficher un avertissement SmartScreen la première fois : « Informations complémentaires », puis « Exécuter quand même ».

Tes câbles sont enregistrés dans `Documents\Crimpy`, ou à côté de l'exe s'il y a déjà un dossier `cables`.

**Windows, depuis le code source** : avec Python 3.10 ou plus, double-clic sur `lancer.bat`. La première fois, il installe Flask et PyYAML dans `%LOCALAPPDATA%\Crimpy`. `fabriquer-exe.bat` fabrique l'exe.

**Linux et macOS**, avec Python 3.10 ou plus :

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python app.py
```

Crimpy s'ouvre sur http://127.0.0.1:5080.

## Avant de sertir

**La position de la broche 1 n'est vérifiée pour aucun des connecteurs fournis.** Regarde la datasheet, puis règle-la une fois dans « Modifier ce type » et coche « Broche 1 vérifiée ». D'ici là, Crimpy affiche un avertissement. Les brochages marqués « standard » ont été recoupés en ligne. Les valeurs « à confirmer » restent à vérifier.

Les contrôles aident à repérer les erreurs. Ils ne remplacent pas un test de continuité.

**Liaisons rapides** (HDMI, DisplayPort, DVI, USB 3) : il faut du câble à impédance contrôlée. Achète-les tout faits.

## Souris et clavier

| Action | Geste |
|---|---|
| Relier deux broches | Tirer de l'une à l'autre, ou cliquer les deux |
| Relier plusieurs fils ensemble | Poser une épissure et tirer chaque fil dessus |
| Déplacer un connecteur | Le tirer, ou flèches du clavier |
| Zoomer, déplacer le plan | Molette, tirer le fond |
| Supprimer | Suppr |
| Annuler, rétablir | Ctrl+Z, Ctrl+Y |
| Imprimer ou enregistrer en PDF | Ctrl+P |

## Tes données

- `cables/` : un fichier JSON par câble, enregistré automatiquement. Les câbles supprimés vont dans `cables/corbeille/`.
- `data/mes_connecteurs.json` : les types que tu as créés ou modifiés.
- `data/favoris.json` : tes favoris.
- `data/reglages.json` : ta langue.

Git ignore tout ça. Pour mettre Crimpy à jour, garde-les et remplace tout le reste.

## WireViz

L'import lit `connectors`, `cables` et `connections`. Il laisse de côté les images, les composants additionnels et les flèches entre connecteurs accouplés, et te le signale. L'export perd les gaines, les paires torsadées, les courants et les positions.

Crimpy est un projet indépendant, sans lien avec [WireViz](https://github.com/wireviz/WireViz).

## Réglages

Variables d'environnement :

| Variable | Rôle |
|---|---|
| `CRIMPY_PORT` | Port, 5080 par défaut |
| `CRIMPY_DOSSIER` | Dossier qui contient `cables/` et `data/mes_connecteurs.json` |
| `CRIMPY_SANS_NAVIGATEUR=1` | Ne pas ouvrir le navigateur au démarrage |
| `CRIMPY_HOTE=0.0.0.0` avec `CRIMPY_HOTES=192.168.1.10` | Ouvrir au réseau local à cette adresse. **Il n'y a pas de mot de passe.** |

## Le code

La liste des fichiers et de leur rôle est dans le [README anglais](README.md#code). L'interface est en modules JavaScript simples, sans étape de compilation.

## Crédits

Police [Barlow](https://github.com/jpt/barlow), licence SIL Open Font License (`static/fonts/LICENCE-Barlow.txt`).
