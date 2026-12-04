# 🐧 Pingu's Cyber Adventure

Jeu de plateforme 2D réalisé pour le défi **« Le pingouin prend la page ! »** (KPS – ESIEA Paris, Nuit de l'Info).
Aucun Canvas : le monde du jeu est construit avec de **vrais éléments HTML**.

## Histoire
Une cyberattaque a frappé le serveur de KPS. Pingu traverse 3 mondes pour le sauver.

## Thèmes
Le bouton **🏜️ Thème désert** permet de passer du thème polaire au thème désertique. Dans le désert, Pingu est remplacé par un chameau 🐪, le décor devient sablonneux et les ennemis sont des scorpions. Le bouton **❄️ Thème polaire** permet de revenir au thème d'origine.

## Détournement des éléments HTML
| Élément | Rôle dans le jeu |
|---|---|
| `div` | Plateformes et sol |
| `ul` / `li` | Escalier |
| `p` | Pièges (DANGER, VIRUS) |
| `span` | Pièces |
| `button` | Interrupteur qui ouvre la porte |
| `form` | Énigme de cybersécurité |

## Commandes
← → / Q D : bouger · Espace : sauter · E : interagir · R : recommencer · P : pause

## Points techniques
- HTML5, CSS3, JavaScript pur (aucune dépendance)
- Boucle de jeu à pas fixe (60 Hz) avec `requestAnimationFrame`
- Collisions AABB résolues axe par axe, coyote time et saut tamponné
- Niveaux décrits par des données (tableau `LEVELS`)
- Record sauvegardé avec `localStorage`, sons via WebAudio, interface responsive

## Lancer
Ouvrir `index.html` (ou utiliser Live Server).
