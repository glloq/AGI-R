# CARTES-RETIREES : quatre cartes sortent du Lab

- **Demande** (greg, 2027-01-01) : retirer du Lab l'ancien N1, l'Acoustic Lab, Noir et la Pièce vide (c'est déjà ce que le Lab ouvre).
- **Fait** : « Charger », les exemples du plan 2D et le README ne les proposent plus. La pièce vide reste la salle d'ouverture (`LAB_START`, `src/content/lab-catalog.ts`).
- **Changé aussi** : le Lab ouvert sans nom de carte, ou avec le nom d'une carte retirée, ouvre la pièce vide (avant : Complexe).
- **Gardé pour les tests seulement** : `noir`, `acoustic-lab` et `n1` dans `tests/fixtures/maps/`. Les mesures B04 et B05 passent de Noir au niveau 03 : leurs résultats ne se comparent plus aux anciens.
- **Tests** : suite unitaire, lint et types en entier ; tests navigateur touchés joués un par un ; la suite navigateur complète revient à la CI.
- **À tester en direct** : ouvrir le Lab (pièce vide) ; « Charger » (dix cartes) ; charger Complexe, puis « Nouveau niveau » pour repartir d'une pièce vide.
