# 197 · CLERK, le guichet des conduits (CLERK-1)

Demande de greg (2026-12-26) : ajouter le robot CLERK au monde pour le contrôle des conduits, avec le modèle 3D de son prototype V12 dans le Lab. Personnage et contrat : `docs/CLERK.md`. Décision : ADR 0269.

## 1. Ce que fait le guichet

R-01 arrive devant le comptoir. CLERK lève la tête, lit le dossier, puis tamponne ou refuse.

| Afficheur | Quand |
|---|---|
| OCCUPE, ARCHIVAGE | il travaille, personne devant lui |
| ATTENDRE, CONTROLE | R-01 est arrivé, le dossier est lu |
| APTE, puis CODE xxxx, ACCES, PASSER | dossier validé, sorties ouvertes |
| REFUSE | dossier non validé ; R-01 peut revenir |
| SUIVANT | R-01 a franchi une sortie |

- **Le dossier** est l'entrée du guichet : une commande, un mini-jeu, une condition du niveau. Sans rien de relié, il est toujours en règle.
- **Les sorties**, de A à D, sont des fils ordinaires vers une porte, une trappe de conduit, un ascenseur à signal ou la sortie du niveau. Chacune peut demander une condition de plus.
- Une validation reste acquise, même si R-01 s'éloigne ou si la partie est reprise. « Referme derrière R-01 » ne ferme qu'une fois R-01 passé, jamais sur lui.
- Le code reste affiché jusqu'au départ. L'afficheur a 12 caractères.

## 2. Dans le Lab

- **Construire** : Outils › Interactions › Départ et sortie › « Guichet de CLERK », ou le Catalogue.
- **Fiche** : code affiché, distance d'accueil, fermeture, puis « Sorties » (ajouter, condition, retirer).
- **Orchestrer** : « Quand il reçoit R-01 », « valide le dossier », « refuse le dossier », « a vu R-01 passer une sortie ». Les fils des sorties y apparaissent comme les autres : aucune logique cachée.

## 3. Le modèle

Porté du prototype V12 dans le lot de décor 40 : meuble, bibliothèque, buste télescopique, tête à visière, deux bras à cinématique inverse, afficheur à segments. Trois occupations : clavier et lecture, archivage, tampon sur le bouton rouge. Pas de voix, pas de lumière à lui.

Il se redessine 10 fois par seconde de près, 4 fois de loin, jamais hors de l'image. La logique, elle, avance toujours.

## 4. Dans Complexe

CLERK est au mur sud de l'accueil et tient la trappe du conduit vers la pièce sombre, qui s'ouvrait seule avant. Son dossier est le bouton « Formulaire de transit », au mur ouest. Le Niveau 1 et le Niveau 2 ne changent pas (`docs/CLERK.md` demande une validation d'abord).

## 5. Limites

- Pas de modèle allégé pour le lointain.
- Les modes FIN_NIVEAU, TRANSIT, ROUTAGE et SERVICE du contrat ne sont pas des réglages : ils viennent de ce qu'on relie aux sorties.
- Le gabarit d'une sortie n'est pas vérifié par CLERK : c'est la porte ou le conduit qui le fixe.
- Images par seconde sur le PC de greg : non mesurées.
