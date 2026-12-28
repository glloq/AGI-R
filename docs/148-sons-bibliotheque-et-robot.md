# 148 — Sons : toute la bibliothèque, l'onglet Robot et la fenêtre ZzFX

Lot SONS-8, demande de greg du 2026-12-22. Décision : ADR 0220.

## Bibliothèque

- Tous les sons déjà préparés sont là : les 411 recettes de la banque ZzFX, 28 sons composés prêts
  (sas, presse, choc et boulons, verre brisé, alarme double…), les chocs des matières, les gags de R-01,
  les phases des machines, les sons du moteur et ceux du niveau.
- **Tous / Simples / Composés**, une liste des familles, les favoris et une recherche par mots. Un son
  composé dit combien de sons il joue.
- Cliquer sur le nom fait entendre le son. Écouter n'ajoute rien au niveau. **Modifier** ouvre l'éditeur
  du son ; l'enregistrer en met une copie dans le niveau.

## Robot (avant : Matières)

- À gauche, cinq groupes : gestes et chocs de R-01, chocs selon la matière heurtée, roulement selon le
  sol, objet poussé selon le sol (docs/228), interactions du système. Chaque ligne dit le son qu'elle joue et le fait entendre.
- À droite, l'inspecteur de la ligne choisie : son actuel, retour au son d'origine, silence (sauf pour une
  matière), puis toute la bibliothèque. Choisir un son l'affecte et le fait entendre.
- Un choc de matière montre aussi ses objets : chacun peut avoir son propre choc.
- Le roulement tourne en boucle : seuls les sons faits d'échantillons (ZzFX, importés) y sont proposés.
- Le même choix sert aux sons d'une source (« Toute la bibliothèque » sous chaque usage).

## Fenêtre « Nouveau son ZzFX »

- Titre, nom, « Enregistrer » et croix restent en haut ; **Tester** et la forme d'onde restent dessous.
- À gauche le point de départ et les variantes, à droite tous les réglages experts sur deux colonnes.
- Rien ne défile à 1366 × 768. Sur une fenêtre plus basse, seuls les réglages défilent.

## Ce qui va dans le niveau et dans le jeu

- Un son prêt n'entre dans le niveau que lorsqu'il est utilisé, avec les sons qu'il joue. Remplacé et
  jamais modifié, il en sort. Un son du même nom modifié par l'auteur n'est jamais écrasé.
- Le jeu exporté ne garde que les sons joués ; la banque reste dans le Lab.
- Limites relevées : 64 sons par niveau (24 avant) et 16 Kio de réglages (8 avant), car un son composé
  en apporte deux à cinq.

## Code (`src/apps/sound-editor/`)

| Fichier | Rôle |
|---|---|
| `catalogue/compositions.ts` | les sons composés prêts |
| `catalogue/available.ts` | la liste de tous les sons, ajout au niveau et retrait |
| `sound-browser.ts` | la liste cherchée et filtrée (Bibliothèque et inspecteur) |
| `sound-slots.ts` | une place qui joue un son : la lire, la changer |
| `slot-panel.ts` | l'inspecteur d'une place |
| `material-sounds-pane.ts` | l'onglet Robot |
| `zzfx-designer.ts` | la fenêtre ZzFX |
