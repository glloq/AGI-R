# ADR 0081 — Les mouvements d'une réaction sont stockés tels qu'écrits et se créent en posant des clés dans la vue ; « Mettre en scène » est reporté

Date : 2026-12-05. Statut : **accepté ; implémenté le même jour** ([ADR 0082](0082-mouvements-des-reactions-mise-en-oeuvre.md), schéma v35, lots MV-1 à MV-10 de docs/46). Rédigé avant le code ; la mise en œuvre et ses limites sont dans l'ADR 0082. Décisions du concepteur sur l'étude [docs/46](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/46-etude-mouvements-et-mise-en-scene.md) (§ 13, points 2 et 3). Prolonge l'[ADR 0078](0078-les-reactions-sont-stockees-et-jouees.md) ; s'écarte de l'[ADR 0077](0077-une-suite-d-actions-est-une-sequence.md) pour les mouvements ; reporte le lot AT-2 de [docs/41](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/41-etude-ateliers-du-studio.md).

*Numérotation.* Écrite d'abord sous le numéro 0079 et pour un « schéma v34 », sur la branche `claude/vibrant-goldberg-rk5rv8`. À la fusion avec `main` (2026-12-05), ces numéros étaient pris par la Config Mesh (ADR 0079, schéma v34) et les démos joueur (ADR 0080) : cette décision est devenue l'ADR 0081, et les champs des réactions le schéma **v35**. Une salle enregistrée par la branche en « v34 » se relit (étape v34 → v35 sans effet, tous les champs étant facultatifs).

## Contexte

L'étude docs/46 constate qu'il faut deux ateliers et trois formes d'écriture pour faire bouger un objet en réaction à un geste du joueur : le mouvement dans « Animer », le déclenchement dans une réaction, la caméra dans une cinématique. Elle propose que la fiche de réaction décrive elle-même les mouvements (actions « Mouvement », vue « Chronologie »), et laisse ouvertes deux questions :

- **Stocker les mouvements tels qu'écrits**, ou les compiler en clips d'« Animer » comme l'ADR 0077 l'a fait pour les suites d'actions ?
- **Créer ou non l'atelier « Mettre en scène »** de docs/41, maintenant qu'une cinématique peut être une réaction qui prend la caméra ?

## Décision

1. **Les mouvements sont stockés tels qu'écrits**, dans l'action de réaction elle-même. Rien n'est compilé en clip caché. La ligne de la liste et la barre de la chronologie se relisent depuis cette donnée.
2. **Un mouvement se crée aussi en posant des clés sur l'objet sélectionné dans la vue 3D.** Demande du concepteur : *« si on déplace l'objet et qu'on ajoute une clé 5 secondes plus tard sur la chronologie, ça crée la logique d'animation du déplacement entre les deux points et états, et taille ou rotation »*. Concrètement (docs/46 § 6.5) :
   - une clé enregistre la pose de l'objet (position, rotation, taille) au temps de la tête de lecture ; un ◆ à côté d'un champ de l'inspecteur pose une clé sur une autre propriété du registre ;
   - entre deux clés, seules les propriétés qui changent sont interpolées, avec l'allure choisie par segment ;
   - le geste se fait dans un mode « Enregistrer » explicite, le même que celui d'« Animer » ; hors de ce mode, déplacer un objet le déplace dans la salle ;
   - les règles du registre des propriétés sont dites au moment où la clé est posée (position simulée sur un solide, rotation et taille visuelles).
3. **Une seule forme de donnée** pour tous les mouvements à clés : une action « animer » par objet, avec ses clés (propriétés du registre, interpolations et pivot d'« Animer »). « Déplacer de », « Tourner de », « Agrandir », les fondus en sont des présentations par champs quand le mouvement a deux clés et une propriété. La passerelle avec « Animer » est donc une copie exacte dans les deux sens pour les pistes de clés d'un seul objet.
4. **L'atelier « Mettre en scène » est reporté, pas abandonné.** Il sera reconsidéré une fois la logique du Lab validée. D'ici là, la caméra et « Prendre la main » vivent dans la fiche de réaction (lot MV-7). Si l'atelier vient, il sera une autre disposition des mêmes données, comme docs/41 le prévoyait déjà.

## Conséquences

- **Schéma v35, additif**, quand le lot MV-3 sera fait : une salle v33 reste identique. La forme exacte (docs/46 § 8) est à fixer à ce lot, avec ses limites, identiques dans tous les profils.
- **Pas de second moteur d'animation** : l'exécuteur des réactions confie chaque mouvement au moteur d'animation existant (même évaluation, mêmes priorités, même sauvegarde). Une salle sans mouvement ne crée toujours aucun moteur d'animation.
- **L'ADR 0077 reste valable pour les suites existantes** (séquences d'« Animer ») : elles ne sont pas migrées ; « Convertir en réaction » reste à décider (docs/46 § 13, point 7).
- **Ce qui reste ouvert** (docs/46 § 13) : relatif ou absolu par défaut (point 4), plans par sujet (5), ambiance dans « Construire » (6), séquences existantes (7), maquette et essai avant le code (8, recommandé).
- **Rien n'est vérifié** : ni maquette, ni essai par un auteur, ni mesure. Le lot MV-0 est là pour ça.
- *Suite (ADR 0082)* : les points 4 à 7 du § 13 sont tranchés comme recommandé ; le point 8 ne l'a pas été — le code a été écrit sans maquette ni essai. Mesures dans docs/STATUS.md.
