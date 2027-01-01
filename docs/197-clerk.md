# 197 · CLERK, le guichet des conduits (CLERK-1, CLERK-2)

Demande de greg (2026-12-26) : ajouter le robot CLERK au monde pour le contrôle des conduits, avec le modèle 3D de son prototype V12 dans le Lab. Personnage et contrat : `docs/CLERK.md`. Décision : ADR 0269.

## 1. Ce que fait le guichet

R-01 arrive devant le comptoir. CLERK lève la tête, lit le dossier, puis tamponne ou refuse.

| Afficheur | Quand |
|---|---|
| OCCUPE, ARCHIVAGE | il travaille, personne devant lui |
| ATTENDRE (ou SUIVANT, PRESENTER), CONTROLE | R-01 est arrivé (ou CLERK attend E), le dossier est lu |
| PATIENCE, SILENCE, SOUPIR | E pressé pendant le contrôle |
| APTE, puis CODE xxxx, ACCES, PASSER | dossier validé, sorties ouvertes |
| REFUSE | dossier non validé ; R-01 peut revenir |
| SUIVANT | R-01 a franchi une sortie |

- **Le dossier** est l'entrée du guichet : une commande, un mini-jeu, une condition du niveau. Sans rien de relié, il est toujours en règle.
- **Les sorties**, de A à D, sont des fils ordinaires vers une porte, une trappe de conduit, un ascenseur à signal ou la sortie du niveau. Chacune peut demander une condition de plus.
- **CLERK montre la sortie qui vient de s'ouvrir**, pas la première de la liste. Bras et buste suivent son angle : devant, à côté, derrière, au sol ou en hauteur (greg, 27 décembre).
- Une validation reste acquise, même si R-01 s'éloigne ou si la partie est reprise. « Referme derrière R-01 » ne ferme qu'une fois R-01 passé, jamais sur lui.
- Le code reste affiché jusqu'au départ. L'afficheur a 12 caractères.

## 2. Dans le Lab

- **Construire** : Outils › Interactions › Personnages › « Guichet de CLERK », ou le Catalogue.
- **Fiche** : code affiché, distance d'accueil, fermeture, puis « Sorties » (ajouter, condition, retirer).
- **Orchestrer** : « Quand il reçoit R-01 », « valide le dossier », « refuse le dossier », « a vu R-01 passer une sortie ». Les fils des sorties y apparaissent comme les autres : aucune logique cachée.

## 3. Le modèle

Porté du prototype V12 dans le lot de décor 40 : meuble, bibliothèque, buste télescopique, tête à visière, deux bras à cinématique inverse, afficheur à segments. Trois occupations : clavier et lecture, archivage, tampon sur le bouton rouge. Pas de voix, pas de lumière à lui.

Il se redessine à chaque image de près, 10 fois par seconde de loin, jamais hors de l'image (CLERK-5). La logique, elle, avance toujours.

## 4. Dans Complexe

*Validé par greg le 2027-01-01 et sorti de Complexe ([docs/178](178-complexe-a-juger.md)) : ce qui suit décrit la carte de test `complexe-valides-accueil`.*

CLERK attend E et dit ce qui manque quand il refuse. Quand R-01 s'en va, l'animation « CLERK : au suivant » (Animer) est lancée par une réaction (Orchestrer). Il est au mur sud de l'accueil et tient la trappe du conduit vers la pièce sombre, qui s'ouvrait seule avant. Son dossier est le bouton « Formulaire de transit », au mur ouest. Le Niveau 1 et le Niveau 2 ne changent pas (`docs/CLERK.md` demande une validation d'abord).

## 5. Limites

- Les ombres de CLERK ne suivent pas ses gestes : les redessiner coûterait plus que cela ne montre.
- La feuille et le classeur ne se prennent que dans la main droite.
- Pas de modèle allégé pour le lointain.
- Les modes FIN_NIVEAU, TRANSIT, ROUTAGE et SERVICE du contrat ne sont pas des réglages : ils viennent de ce qu'on relie aux sorties.
- Le gabarit d'une sortie n'est pas vérifié par CLERK : c'est la porte ou le conduit qui le fixe.
- Images par seconde sur le PC de greg : non mesurées.

## 6. L'animer librement (CLERK-2)

Demande de greg (2026-12-26) : CLERK doit pouvoir être animé de n'importe quelle façon.

- **Articulations** : CLERK choisi dans Animer montre 22 curseurs. Buste (monte, tourne), tête (tourne, s'incline), et pour chaque bras épaule, coude, poignet, pince ; puis le bouton rouge, la feuille et le classeur. Un curseur relâché pose une clé, comme sur un modèle articulé de Meshs (`model.part`).
- **Ce qu'une animation ne touche pas continue tout seul** : on peut ne tourner que la tête pendant qu'il tape. À la fin d'une animation « revient à l'état du niveau », il reprend son travail d'un seul mouvement.
- **Gestes tout faits** : 17 (saluer, refuser, montrer, danser, dormir…), dans la liste en tête des articulations. Ils se posent en clés ordinaires à la tête de lecture, puis se changent une à une.
- **Où c'est** : courses et noms dans `src/content/kit-joints.ts`, gestes dans `src/content/clerk-gestures.ts`, poses dans `assets-decor-40.ts`. Un autre objet du kit peut avoir ses articulations de la même façon : une ligne dans `kitJointsOf`, et `pose` / `release` dans son animation.
- L'animation ne décide jamais d'une autorisation : un tampon animé n'ouvre rien.

## 7. L'échange avec R-01 (CLERK-2)

- **E devant le comptoir** : présente le dossier, le représente après un refus, fait remontrer la sortie et le code quand c'est ouvert. Pendant le contrôle, CLERK s'impatiente de plus en plus.
- **« Attend que R-01 se présente (E) »** : le contrôle ne part plus tout seul.
- **« Ce qu'il dit quand il refuse »** : sous-titre pour le joueur, écrit par l'auteur.
- **Fiche, « Gestes »** : un geste ou une animation par moment (arrivée, contrôle, tampon, refus, dérangé, départ, sortie franchie). Chaque choix est une réaction visible dans Orchestrer. ✎ copie le geste dans Animer.
- **Orchestrer** : sept moments à écouter, et l'action « Geste : … » ou « Écrire sur l'afficheur ».
- Il jette un œil à R-01 qui passe pendant qu'il tape, et tend le bras vers la sortie ouverte.

## 8. Dans Meshs (CLERK-3)

Demande de greg (2026-12-26) : aucun contrôle de mouvement dans Meshs. CLERK s'y ouvrait d'un seul bloc.

- **Ouvrir** : « Ouvrir dans Meshs » depuis sa fiche, ou la Bibliothèque (« CLERK »). Il arrive dans le travail « Mouvement » avec 21 pièces mobiles, rangées en buste et tête, bras droit, bras gauche, bureau. Ce sont les articulations d'Animer ; chaque pince a deux doigts.
- **Articulations** : un curseur par pièce, son min à gauche et son max à droite. 0 est la pose de travail. Les cercles et les traits de la vue bougent les mêmes pièces. Ces champs servent aussi au bras robotisé et à tout asset articulé.
- **« Au repos »** (réglage d'une pièce commandée par une valeur) : à son min, comme avant, ou à la pose modelée. CLERK prend la seconde.
- **« Gestes de CLERK »** : les 18 gestes joués sur la copie, arrêtés par ses limites.
- **Publier** : la copie remplace le modèle de l'objet, qui reste un guichet. Le jeu la bouge (`Copy`, `assets-decor-40.ts`), ajoute l'afficheur, la feuille et le classeur, et respecte les limites. Sorties, code, réactions et animations ne changent pas ; une animation déjà faite garde ses angles, arrêtés aux nouvelles limites.
- **Animer** : mêmes noms, mêmes groupes et mêmes gestes sur la copie. Une pièce que l'auteur a ajoutée s'anime aussi.

Limites : l'afficheur, la feuille et le classeur ne se modèlent pas dans Meshs. Une pièce renommée n'est plus reconnue par le jeu et reste au repos. Une copie de CLERK coûte plus d'appels de dessin (17 dans l'atelier) que le modèle du kit (1).

## 9. Montrer la sortie, chasser R-01 (CLERK-4)

Demande de greg (2026-12-27) : pointer la sortie avec les pinces, les bouger de haut en bas bras levé, puis faire « ouste » de la pince. Avant, le bras visait la sortie au ras du comptoir et ne se voyait pas.

- **« Montrer la sortie »** (`point`, 4 s) : CLERK se redresse, se tourne un peu vers la sortie et lève le bras qui est de ce côté. La pince fermée vise la sortie, bat trois fois de haut en bas, puis la vise encore. Il regarde la sortie, puis R-01, puis la sortie.
- **« Chasser de la main »** (`shoo`, 2,5 s) : la pince pend devant lui, puis part du revers vers la sortie en s'ouvrant, deux fois. Ses yeux redescendent sur son travail.
- Les deux gestes suivent la sortie ouverte, à droite comme à gauche. Dans Animer et Meshs, où aucune sortie n'est ouverte, il montre le sol à sa droite.
- Aucune articulation ajoutée : « Poignet, plie » porte le battement, « Pince, s'ouvre » le « ouste ». Les clés se règlent dans Animer comme les autres.
- Au niveau 1, la caméra `vue-clerk` est un peu plus serrée et reste 6,5 s.
