# 2026-12-27 · Niveau 02 · Course du test 06

Demandes de greg du 27 décembre, 13 h 34 et 13 h 47 UTC.

- **Plots** : deux rangées à pousser dans une réserve avant de pouvoir finir à temps (docs/198).
- **Départ** : « 3, 2, 1, GO ! » en très grand. Style `big` du message, choix facultatif : pas de montée de schéma.
- **Mi-parcours** : portique STOP, sol rouge, feux, « FREINEZ » puis « STOP » à l'écran.

## Vérifié

- `tests/niveau-2.test.ts` : aucune des façons essayées de passer les plots pendant la course ne tient dans le temps, même le plus long ; dégagés, il reste plus de 3 s.
- À l'image, décompte et GO sur ordinateur et sur téléphone simulé couché.

## Limites

- Les temps viennent d'un pilote simulé : à confirmer par greg, surtout au doigt.
