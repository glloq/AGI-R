# HUD du joueur dans la vue 3D et lampe à boost

Date : 2026-12-11. Demande de greg : réduire la lampe de R-01 à deux modes (4 m par défaut, 8 m pendant 10 s au plus, avec une surchauffe ; un boost de 10 s consomme autant qu'une minute de lampe normale) ; refaire l'affichage de la vue 3D du joueur : engrenage en haut à droite (qualité en 3 boutons, aide des commandes simplifiée), bouton Batterie à sa gauche (la vraie batterie), capacités en ligne en haut à gauche et modes du robot en colonne ; les autres réglages du Lab hors de la zone 3D ; des curseurs pour la lumière ?

Maquettes (dossier du projet `hud-joueur/`) : `maquette-hud.png`, `maquette-lampe-batterie-aide.png`.

## Lots

- **HJ-1, lampe** (`runtime/lighting.ts`, `runtime/robot-body.ts`, `runtime/world.ts`) : `LAMP_POWERS` = normale 4 m (`use` 1 × `lampPerSecond`) et boost 8 m (`use` 6 : 10 s = 1 min de lampe normale). L, ou le bouton après la lampe, lance le boost (il allume la lampe) ou revient à 4 m ; F éteint et termine le boost. `LAMP_HEAT` : la chaleur monte d'une seconde par seconde de boost ; à 10 s la lampe surchauffe, s'éteint et ne se rallume (F, L) qu'une fois refroidie (15 s) ; hors boost elle refroidit deux fois plus lentement qu'elle ne chauffe. Chaleur et surchauffe sont dans l'état sauvegardé (`body.lampHeat`, `body.overheated`, facultatifs) ; une ancienne sauvegarde « forte » (2) revient à 4 m. Le bouton montre « 4 m », « 8 m ↑ » (orange, jauge des secondes qui restent) ou « CHAUD » (rouge, jauge de chaleur) ; la ligne d'état le dit.
- **HJ-2, HUD** (`apps/player-corner.ts`, `apps/player-settings.ts`, `apps/capability-hud.ts`, CSS) : en haut à droite, **Batterie** (jauge et %, orange ≤ 30 %, rouge clignotant ≤ 10 %, ⚡ en charge ; cachée sans batterie ; un clic : temps de lampe et distance restants, recharges de la capsule) puis l'**engrenage** (panneau : Qualité Éco / Normal / Qualité, qui suit le profil de la page ; **Luminosité**, l'exposition du rendu, gardée par le navigateur, aucun coût ; **Aide : commandes du robot**, trois colonnes Se déplacer / Agir / Tête et vue, seulement ce que R-01 a dans la salle, grisé ce qui n'est pas encore utilisable). Panneau, aide et détail de la batterie se chargent au premier clic. En haut à gauche : capacités en ligne, modes en colonne dessous. Le % de batterie quitte la ligne d'état (« Batterie épuisée » et la recharge y restent). Dans le Lab, le bouton de réglages de l'en-tête devient « Réglages du Lab » (icône curseurs) et garde toutes les préférences ; dans le jeu, la barre au-dessus de la vue et le menu Pause les gardent. Les coins du bas restent libres pour le tactile (VR-3).
- **Complexe** : une batterie (100, ≈ 16 min de lampe à 4 m, un boost prend 6 %), le guide cite L et l'engrenage.

## Questions posées à greg (330 à 339, recommandation d'abord)

330 surchauffe : lampe éteinte jusqu'au refroidissement (fait) ou retombée à 4 m ; 331 L bascule (fait) ou maintenir ; 332 refroidissement deux fois plus lent hors boost ; 333 4 m = l'ancienne consommation normale, boost ×6, sauvegardes « forte » à 4 m ; 334 bouton batterie et son détail, caché sans batterie ; 335 % hors de la ligne d'état ; 336 un seul curseur, Luminosité ; 337 autres préférences dans « Réglages du Lab » et le menu Pause ; 338 aide filtrée par capacités ; 339 disposition (capacités en ligne, modes en colonne, photos sous la batterie en vue robot).

## Limites

- À 4 m, un marquage « révélé par la lampe » ou un capteur de lumière plus loin ne voit la lampe qu'en boost.
- Budget du jeu : 401,9 → 403,6 ko gz, plafond 402 → 404.
