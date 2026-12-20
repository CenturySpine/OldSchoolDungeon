# Old School Dungeon

Premier jet d’un **RPG de donjon old school**, en 2D et **monochrome** (phosphore sur fond noir), jouable dans le navigateur comme **PWA** (installable, hors-ligne, PC et mobile).

## Lancer le jeu

Aucun build nécessaire : servez le dossier avec n’importe quel serveur statique, par exemple :

```bash
python3 -m http.server 8000
```

puis ouvrez http://localhost:8000 (les PWA nécessitent `localhost` ou HTTPS).

Sur téléphone, utilisez « Ajouter à l’écran d’accueil » pour installer l’app et y jouer hors-ligne.

## Fonctionnalités

- Un donjon **généré aléatoirement à chaque nouvelle partie** (salles + couloirs, un seul niveau)
- **Rendu monochrome en tuiles de 16×16 pixels** : sprites distincts pour le terrain, le joueur, les monstres, les objets, les projectiles et l’escalier
- **Brouillard de guerre** : cases visibles en pleine luminosité, cases déjà explorées en atténué, reste noir
- **Monstres** : rat, chauve-souris, gobelin, squelette, orc, dragon (IA : poursuite si le joueur est visible, errance sinon)
- **Difficulté progressive** (mix profondeur + temps) : zone de départ sans monstres, monstres faibles près de l’entrée et forts au fond du donjon, plus un niveau de « danger » qui augmente avec les tours et la part de carte explorée
- **Inventaire** visible sous la carte, à taille limitée (8 places), extensible avec des sacs ; les objets (potions, parchemins, armes, armures) s’y ramassent en marchant dessus et s’utilisent au choix (touches 1-9 ou tactile) — utiliser un objet prend un tour ; armes/armures s’équipent si meilleures, l’ancien équipement retourne dans l’inventaire
- **Orientation du personnage** : le perso regarde dans sa dernière direction de déplacement (cap → ← ↓ ↑ affiché dans la barre de stats)
- **Combat à distance** : lancer un objet (`t`/🎯 puis objet 1-9) part dans la direction courante du perso et crée un projectile qui avance d’1 case/tour, touche le premier monstre en face et retombe au sol à portée max (variable selon l’objet) ; la boule de feu du parchemin a une portée de 6 cases
- **Progression** : XP, niveaux (PV max, attaque, soins), barre de stats
- **Menu principal**, **sauvegarde / rechargement** dans le `localStorage` (auto à chaque tour + bouton « Sauvegarder » dans le menu pause)
- **Journal complet** de la partie (inputs, déplacements, rencontres, pickups, combats avec dégâts/résistance/PV, FOV, IA) avec deux niveaux — standard / détaillé (`l`) — et **export en fichier texte** (`e`) ; en fin de partie, on reste sur l’écran de jeu avec uniquement les options hors-jeu
- **Pseudo obligatoire** à l’ouverture, stocké localement ; **statistiques des 20 dernières sessions** (résultat, niveau, tués, tours, durée) avec rotation quand la liste est pleine, consultables depuis le menu
- Contrôles **clavier** (flèches, ZQSD/WASD, `.` attendre, `Échap` menu) et **tactile** (pavé directionnel) ; zoom réglable avec les boutons `−` / `+` ou les touches `-` / `+`, sur cinq paliers de **1× à 2×** par pas de **0,25×** (2× par défaut sur mobile, carte recentrée sur le personnage)

## Stack technique

Vanilla **HTML / CSS / JS (ES modules)**, zéro dépendance, zéro build :

- `index.html` — écrans (menu, aide, jeu, fin de partie)
- `js/dungeon.js` — génération procédurale du niveau
- `js/game.js` — moteur (FOV, combat, XP, IA, sérialisation)
- `js/render.js`, `js/sprites.js` — rendu canvas 16×16 et sprites monochromes
- `js/input.js`, `js/main.js` — entrées, navigation
- `manifest.webmanifest` + `sw.js` — PWA (installable, cache hors-ligne)
