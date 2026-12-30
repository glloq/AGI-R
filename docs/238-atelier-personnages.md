# 238 · L'atelier Personnages

Demande de greg (2026-12-29) : un onglet spécialisé pour les animations et les réactions des personnages, ennemis ou non, et de R-01, qui puisse grandir : plusieurs modes comme R-01, l'évolution d'un boss. Le cadrage complet (cahier des charges, étude, maquette, plan) est dans [docs/personnages](personnages/plan-de-travail.md). Ce document dit ce qui existe.

## 1. Qui fait quoi

| Atelier | Ce qui s'y règle |
| --- | --- |
| **Personnages** | Le personnage seul : ses modes, jusqu'où va chaque pièce, ses animations |
| **Construire** (inspecteur) | Ses points de déplacement, ce qui déclenche chaque animation, ce qui le fait changer de mode |
| **Orchestrer** | Les mêmes déclenchements, écrits comme des réactions du niveau : rien n'est caché |
| **Animer** | Les mêmes animations, au milieu de celles du niveau. Jamais un passage obligé |
| **Meshs** | La forme, et les limites des pièces d'un modèle qu'on a fait soi-même |

## 2. L'écran

- Bouton **Personnages** entre Animer et Orchestrer, ou `atelier=personnages` dans l'adresse.
- **À gauche** : R-01, puis les personnages du niveau par pièce (recherche et famille à partir de neuf). Dessous, les modes du personnage choisi et ses animations par type.
- **Au centre** : le personnage seul, sur la timeline d'Animer. « Montrer le décor » remet le niveau autour.
- **À droite**, « Réglages » (ce qu'il sait faire, le mode choisi, ses degrés de liberté, ou tous les réglages de R-01) et « Animer ses pièces » (un curseur par pièce).

La fiche s'adapte au personnage : `abilitiesOf` et `rolesOf` (`src/content/characters.ts`) lisent son modèle et ses réglages. Un guichet qui ne bouge pas n'a pas d'animation de déplacement ; un modèle sans pièce mobile s'anime d'un bloc.

## 3. Animations et degrés de liberté

- **Quatre types** : déplacement, action, réaction, comportement (`clip.role`, facultatif). Sans choix, le type se lit dans ce qui lance l'animation.
- **À chaque étape d'un trajet** (en avançant, au départ, à chaque point) : `route.move`, `route.play`, `route.legs[].play`. Le robot s'arrête à un point au moins le temps de l'animation. Pour un trajet « Tout seul ».
- **Selon ce qu'il fait** : gestes de CLERK, du Z-PET et du chien ; événements d'un robot qui porte ou d'un slime. Ce sont des réactions.
- **Autres déclenchements** : n'importe laquelle de ses animations quand un bouton, une porte, une zone ou un autre objet fait quelque chose, dans tous ses modes ou dans un seul (`content/character-plays.ts`). « Quand il les joue › » de Personnages mène droit à ces lignes.
- **L'animation ouverte** se nomme, change de type ou de mode, se duplique et se supprime sous son nom, à gauche. La supprimer retire ce que les ateliers ont écrit pour la jouer ; une réaction faite à la main l'empêche et est nommée. Une animation encore vide reste à son personnage (`clip.owner`).
- **Degrés de liberté** : `entity.limits`, par pièce, dans son unité. Animations et gestes s'y arrêtent. ▶ montre la course. Une roue ou une brosse n'est bornée que dans ses animations. Un modèle fait dans Meshs garde ses limites là-bas.

## 4. Les modes

Un personnage peut avoir de deux à douze modes : calme puis en colère, plié puis debout, phases d'un boss.

- **Données** : `entity.modes` nomme une mémoire d'étapes du niveau. Ses étapes sont les modes, sa valeur de départ le mode de départ. Aucun moteur nouveau (`src/content/character-modes.ts`).
- **Dans Personnages** : « + Mode », puis pour chacun son nom, s'il commence ainsi, l'animation jouée en y passant, celle jouée en boucle tant qu'il y reste, et ce qu'il a en propre (`entity.modeTraits`) : degrés de liberté, vitesse (robot mobile, slime), comportement et canons (slime). Une animation peut appartenir à un mode (`clip.mode`) : la barre des modes filtre la liste.
- **Modes tout prêts** : « Calme, puis en colère » et « Boss en trois phases » (un tir laser reçu, une phase de plus ; R-01 reçoit le tir laser). Tout se change ensuite.
- **Dans Construire**, « Modes » : les passages. « Devient Furieux, depuis Normal, quand… » lui-même, un autre objet, la fin d'une de ses animations, ou un certain temps. Les gestes, le trajet et les animations d'après les événements se choisissent pour tous les modes ou pour un seul, qui remplace alors le choix commun.
- **Trajet d'un mode** (`modeTraits[mode].way`, robot mobile et slime) : celui de tous ses modes, le sien (aller et retour, ou en boucle) ou « il reste à sa place ». On choisit le mode dans Construire, puis ses points se tracent et se tirent dans la vue. Le robot finit son tour, revient à sa place, puis prend l'autre trajet ; un slime en change tout de suite. Pas pour un robot qui suit ou porte.
- **Mode de départ** : ses animations et ses passages « après un certain temps » partent du début du niveau.
- **Dans Orchestrer** : chaque passage, chaque animation de mode est une réaction ordinaire. Le choix commun dit lui-même dans quels modes il ne joue pas. Un passage écrit à la main y reste réglable, et Construire le signale.
- **Renommer** suit partout où le mode est nommé. **Supprimer** retire ce que les ateliers ont écrit ; une réaction faite à la main qui l'utilise encore empêche la suppression et est nommée.
- **R-01** garde ses trois formes et leurs réglages. La barre range ses animations par forme.
- **Conduite de R-01** (`settings.robotDrive`, `src/content/robot-drive.ts`) : vitesse, rotation, accélération, freinage, boost, saut, perte en montée, pour toutes ses formes ou une seule. Le niveau garde des parts de la conduite habituelle ; l'écran montre ce qu'elles donnent (m/s, °/s, cm). Quatre conduites toutes prêtes : prudente, vive, lourde, sportive. Une animation qui conduit R-01 garde la conduite habituelle, pour laquelle elle a été écrite. L'aide au saut de Construire compte avec la forme de départ.
- Copier un personnage ne copie pas ses modes : ses réactions parlent de l'original.

## 5. Essayer dans Complexe

Le robot chien de l'accueil a deux modes, **Content** et **Vexé**. Quand R-01 approche, il donne la patte. Quand R-01 s'en va, il se vexe : il boude, tourne à peine la tête, et si R-01 revient trop vite, il refuse au lieu de donner la patte. Douze secondes plus tard, il pardonne.

Un boss, dans un niveau vide : Personnages, « + », Slime, retour dans Personnages, « Modes tout prêts… », « Boss en trois phases », puis « Tester » et X pour tirer.

## 6. Règles

- **Rien n'est copié** : un seul document, un seul historique.
- **Un personnage se reconnaît à ce que le moteur sait jouer**, jamais à son nom.
- **R-01 n'est pas un objet du niveau** : il se choisit par `selectRobot()`.
- **Un seul atelier ouvert** : le dernier demandé gagne (`leaveAteliers`, `lab-editing.ts`).
- Champs facultatifs seulement : pas de montée de schéma.

## 7. Pas encore fait

Diagnostic pendant un test (PERS-E). Un détour autour de R-01 garde la vitesse normale du robot, quel que soit son mode. Adhérence, dérapage et force de poussée de R-01 ne se règlent pas.
