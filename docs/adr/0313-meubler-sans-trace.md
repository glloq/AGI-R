# ADR 0313 · Meubler une pièce ne laisse pas de trace dans le niveau

Date : 2026-12-30. docs/241.

## Contexte

L'auteur veut meubler une pièce par thème, jamais deux fois pareil, puis retoucher chaque meuble à la main.

## Décision

1. Le tirage écrit des objets ordinaires du kit. Ni thème, ni graine, ni lien entre les meubles dans le schéma.
2. Le navigateur retient une courte empreinte de chaque meuble posé, jamais le niveau. Un autre tirage ne reprend que ce qui est resté identique et que rien n'utilise.
3. Le sol, les murs et le nom donnés avec un thème sont les réglages ordinaires de la pièce : ils restent quand les meubles sont retirés.
4. Tout le calcul est dans le Lab ; le jeu ne charge rien.
5. Un thème est une donnée (groupes de meubles, quantités, palettes, habillages), jamais du code de placement.

## Écarté

- Garder la graine et recalculer la pièce : une retouche de l'auteur serait perdue ou à fusionner.
- Des pièces toutes faites à poser : elles se répètent et ne suivent ni la forme de la pièce ni ses portes.
