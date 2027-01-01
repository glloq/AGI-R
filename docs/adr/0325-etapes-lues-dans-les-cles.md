# ADR 0325 · Les étapes d'une animation sont lues dans ses clés, pas enregistrées

Date : 2026-12-31. docs/248.

## Contexte

greg veut animer un objet par poses, sans timeline, et garder la timeline entière pour le détail. Il a validé une maquette où chaque étape a un nom, une pause et une allure.

## Décision

1. Une étape est un instant où des pistes ont une clé. Sa pause est une seconde clé de la même pose, son nom un repère de la timeline. Le format du niveau ne change pas, les animations existantes s'ouvrent telles quelles.
2. Les deux vues changent les mêmes clés : ce qu'on fait dans l'une se voit dans l'autre.
3. La vue par étapes règle un seul objet. Ce qu'elle ne sait pas montrer s'ouvre sur la timeline.
4. Animer s'ouvre par étapes. L'auteur qui demande la timeline la retrouve à la visite suivante.

## Écarté

- Une liste d'étapes enregistrée à côté des clés : deux vérités à tenir ensemble, une migration, et les anciennes animations sans étapes.
- Cacher ou réduire la timeline : greg veut la garder entière.
