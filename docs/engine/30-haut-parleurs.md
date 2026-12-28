# 30 — Haut-parleurs et interphone : annonces sous-titrées

Date : 2026-12-04. Décision : [ADR 0068](../adr/0068-haut-parleur.md). Contrats en vigueur que ce document précise : [03 Performance](../03-performance.md), [10 Mécanismes](../10-mecanismes.md). Modèles, prefabs et scène : lot 26 de [docs/38](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/38-nouveaux-assets-decor.md).

**État : implémenté et testé (rendu logiciel). Non qualifié sur matériel.**

## 1. Ce qui change (schéma v29 → v30)

Un mécanisme nouveau, `speaker`. Une salle v29 migre en v30 sans autre changement que sa version.

| Champ | Valeurs | Effet |
|---|---|---|
| `message` | 1 à 240 caractères | Ce que dit le haut-parleur : sous-titre pendant l’annonce, puis note du carnet |
| `tones` | 0 à 12 chiffres, vide par défaut | Une mélodie : une note par chiffre, de 0 (do) à 9 (mi aigu), gamme majeure ; écrite aussi dans le sous-titre (« ♪ 3 · 1 · 4 · 2 ») et le carnet |
| `seconds` | 1 à 30 s, 4 par défaut | Durée minimale de l’annonce |

Entrée `in` (facultative) : son front montant lance l’annonce. E sur le haut-parleur la lance aussi (à portée de R-01, comme un bouton). Sortie : l’annonce est en cours.

## 2. Règles

1. **Une annonce dure `seconds`**, ou plus si sa mélodie l’exige : carillon de 0,8 s, 0,4 s par note, puis 0,4 s de pause. Elle ne redémarre pas tant qu’elle n’est pas finie ; un nouveau front montant ou un nouvel appui la relancent ensuite.
2. **État minimal, temps de la simulation** : dernière entrée, secondes écoulées (−1 quand il se tait), nombre d’annonces. Sauvegardé et restauré avec le monde, rejouable.
3. **La session montre et joue** : à la sortie qui s’allume, un carillon « ding-dong » puis la mélodie (Web Audio, aucun fichier), le sous-titre en bas de l’écran (qui parle, le message, les notes en chiffres ; rôle `status` pour les lecteurs d’écran) et une note « Annonce » dans le carnet. Le sous-titre suit `World.announcements()` : la plus récente en premier, cachée quand toutes sont finies.
4. **Le son n’est jamais l’indice seul** : le texte et les chiffres sont toujours écrits, son coupé ou navigateur muet compris. Une mélodie à reproduire se lit dans le sous-titre et le carnet.
5. **Toute la salle entend** : l’annonce ne dépend pas de la distance au haut-parleur.
6. Les modèles du kit qui parlent (`pa-horn`, `wall-speaker`, `ceiling-speaker`) ont un voyant ambre allumé pendant l’annonce ; l’interphone de porte (`intercom`, lot 11) parle aussi, sans voyant.

## 3. Prefabs

`intercom-code` (l’interphone donne le code d’un digicode quand R-01 sonne avec E), `pa-tune` (le pavillon annonce une mélodie quand R-01 approche de la porte ; ses chiffres se tapent au clavier), `speaker-order` (le bouton d’appel fait annoncer par l’enceinte l’ordre de trois boutons). Scène du Lab « Haut-parleurs et interphone » (`haut-parleurs`), avec un haut-parleur de plafond d’accueil.

## 4. Mesures

- Quatre haut-parleurs de la scène, au repos : 1,1 µs par tick de simulation (4,75 µs avec, 3,68 µs sans ; médiane de 7 séries de 20 000 ticks, Node 22, sans rendu).
- Aucun rendu supplémentaire : le sous-titre est un élément HTML mis à jour seulement quand l’annonce change ; le voyant suit la sortie comme celui d’un bouton.

## 5. Limites

- Pas de voix : le message est lu, pas prononcé.
- Toute la salle entend ; pas d’atténuation avec la distance ni de spatialisation.
- Un seul sous-titre à la fois (le plus récent) ; les autres annonces en cours restent dans le carnet.
- L’interphone n’a pas de voyant (modèle validé du lot 11, inchangé).
