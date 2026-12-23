# 163 — La logique des machines, visible et réglable (LOGIQUE-1)

Demande de greg (2026-12-23) : sur la carte Usine, « beaucoup de la logique de programmation est absente dans l'onglet Animer et Orchestrer (ou c'est pas accessible / compréhensible) ».

## Constat
- Orchestrer listait 131 lignes. La feuille de la halle répétait 43 fois « Tant que Marche de la ligne », et le chemin des pièces, intégré aux objets, restait dans un volet replié.
- Animer affichait « Aucune animation » alors que bras, machines, arrivées et véhicules bougent.

## Orchestrer
- **Ligne de production** : une feuille par groupe de machines qui travaillent ensemble, dans le Sommaire et en onglet permanent. Elle suit le chemin réel des pièces, du premier tapis au camion, puis les palettes vides, les zones et les portes (`src/content/production-line.ts`). Rien n'est enregistré : la feuille est calculée depuis les objets du niveau.
- Un clic sur une étape choisit l'objet, et le volet de droite montre ses réglages (`src/apps/machine-settings.ts`), les mêmes champs que dans Construire.
- Dans la feuille d'une pièce, quatre liens « tant que » ou plus qui partent du même objet forment un seul nœud, avec une puce par objet commandé.
- Dans « Tout le niveau », un bras, un véhicule ou une sortie est relié à ce qu'il attend et à ce qu'il sert.
- Les groupes faits seulement de fils sont rangés sous « Fils sans réaction ».

## Animer
- Onglet **Cycles** : une barre par arrivée, machine, bras ou trajet, découpée en étapes. Hachuré : l'objet attend quelque chose, et l'étape dit quoi (`src/content/motion-cycle.ts`).
- L'objet choisi montre ses étapes et leurs réglages : vitesse et arrêt par point d'un trajet, durée d'une machine ou d'un bras.
- L'onglet s'ouvre par défaut quand le niveau n'a aucune animation mais que des objets y bougent seuls.

## Limites
- Les cycles se lisent et se règlent, mais la vue 3D d'Animer ne joue pas la ligne : il faut « Tester ».
- Les étapes internes d'un bras gardent leurs proportions ; seule la durée totale se règle.

Scène à reproduire : la carte Usine. Complexe n'a pas de ligne de production ; ses trajets apparaissent dans « Cycles ».
