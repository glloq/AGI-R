# 136 — Musique : partitions MIDI à quatre pistes (lot MUSIQUE-1)

Demande de greg (2026-12-21) : un moteur MIDI extrêmement léger dans le jeu, avec ZzFX, et un bon son. Un prototype d'écoute a été validé à l'oreille (« ça me semble parfait »), avec ses trois styles à garder au choix.

## Principe
- **ZzFX fabrique, il ne joue pas.** Au premier passage près d'un haut-parleur qui a une musique, chaque instrument est fabriqué une fois : un échantillon toutes les 8 notes jouées, bouclé sans clic. Une note est ensuite une lecture d'échantillon et un gain, rien d'autre : aucun oscillateur, aucun calcul par image.
- **Le jeu ne lit jamais de MIDI.** Le Lab lit le `.mid`, garde quatre pistes et écrit une partition compacte dans le niveau (environ 4 à 5 caractères par note).
- **Une seule musique à la fois** : la plus forte là où se trouve R-01. Elle suit la portée, les murs et les portes comme les autres sons.

## Format
Champ facultatif `music` d'un haut-parleur (`src/content/music.ts`), sans montée de version : `title`, `tempo`, `beats`, `loop`, `echo`, et 1 à 4 `tracks` (`name`, `instrument`, `gain`, `muted`, `notes`). Les notes sont un texte lu et écrit par `src/content/music-notes.ts`, au quarante-huitième de temps près.

| Lecture | Ce que fait le haut-parleur |
|---|---|
| En boucle, en fond | joue dès le début du niveau ; relié à un interrupteur, à une zone ou à une réaction, joue tant que son entrée est allumée. Il n'annonce rien. |
| Une fois | joue le morceau entier à chaque déclenchement, 0,8 s après le signal. |

## Moteur (`src/audio/music/`)
- 15 instruments et une batterie de 7 sons (`instruments.ts`).
- 16 voix, 8 en Éco et sur le profil « PC ancien ». Quand elles manquent, la note la plus faible cède la première.
- Un écho partagé, des notes programmées 0,9 s à l'avance, quatre réveils par seconde.
- Les échantillons vont dans la mémoire audio commune du profil (`PcmCache`) et y sont retenus tant que la musique joue.
- Sur « PC ancien » et en Éco, les instruments sont fabriqués plus légers (moins d'échantillons, 16 kHz).

## Lab
- Atelier Sons, « Ajouter » → **Musique de fond (.mid)** pose un haut-parleur avec « La ronde de nuit ».
- Bloc **Musique** de tout haut-parleur : fichier `.mid`, écoute, style, lecture, puis par piste l'instrument, le volume et la coupure ; tempo et écho.
- **Violoncelle** : disponible dans le choix d’instrument par piste. Une piste General MIDI programme 43 (octet de programme 42 : numérotation à partir de zéro) garde ce timbre au premier import, même si les autres pistes suivent le style. Resélectionner ensuite un style remplace les instruments, comme pour les autres pistes. Le coup d’archet initial et la tenue bouclée partagent le même échantillon ZzFX ; pas de banque à télécharger.
- **Clarinette basse** et **Piano préparé** se choisissent par piste après l'import. General MIDI n'a pas de programme dédié à ces variantes : aucune réaffectation automatique, et le **Piano électrique** existant est conservé. Comme pour les autres timbres, choisir un style ensuite peut remplacer ces réglages.
- **Styles** : Atelier, Console rétro, Salon. Un style ne change que les instruments, selon le rôle de chaque piste ; un instrument changé à la main donne « Personnalisé ».
- Un fichier de plus de quatre pistes garde la batterie et les plus fournies ; les autres se choisissent dans une liste, jusqu'à la prochaine ouverture du Lab.
- Ligne « Musique » du budget des sons : mémoire des instruments, limitée à la moitié de la mémoire audio du profil.

Les MIDI déjà préparés, leur classement et leurs réglages sont dans le [catalogue](../tools/music-midi/catalogue/README.md). L'inspecteur d'un haut-parleur les propose dans **Choisir une musique prête** ([185](185-musiques-pretes.md)) : aucun n’est chargé par défaut ni livré dans le jeu du joueur.

## Mesures
« La ronde de nuit » : 598 notes, 1 minute, 4 pistes, 3,4 ko dans le niveau.

| | Normal | PC ancien et Éco |
|---|---|---|
| Atelier | 1 525 Kio | 694 Kio |
| Console rétro | 985 Kio | 431 Kio |
| Salon | 1 576 Kio | 720 Kio |

- Jeu : +0,9 ko gzip au démarrage (438,6 → 439,5) ; moteur et instruments, 4,3 ko gzip, demandés seulement par un niveau qui a une musique.
- Sur le prototype, dans le conteneur : 1,2 % d'un cœur pour le mixage, 0,2 s de fabrication, étalée pour laisser la page dessiner.
- **Pas mesuré** : un vrai vieux PC.

## Complexe
Accueil, entre les deux portes du mur est : l'interrupteur `musique-interrupteur` allume le haut-parleur `musique-accueil`, éteint au départ (`parties/86-musique.ts`).

## Limites
- Quatre pistes ; pas de molette de hauteur ni de changement d'instrument en cours de piste. Un changement de tempo est gardé, écrit dans la place des notes.
- Changer le tempo ou l'écho ne refait rien ; changer d'instrument fabrique ses échantillons.
