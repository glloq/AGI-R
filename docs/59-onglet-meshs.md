# 59 — Onglet « Meshs » : restructuration (onglets, types, accueil, apparence, recherche, coût)

Date : 2026-12-08. Branche `claude/project-thread-4ocmgm`. Suite de docs/53 (atelier Meshs) et docs/58 (Construire, bouton « Ouvrir dans Meshs »).

## 1. Demande (greg, 2026-12-08)

1. Des **onglets** sur la barre du nom de l'asset, avec une limite d'onglets ouverts et une mémoire optimisée pour l'onglet actif ; une **confirmation propre à l'atelier** quand on ferme un onglet modifié non enregistré.
2. Une **icône du type** travaillé : pièce simple, assemblage, mécanisme (mouvement, animation). La fenêtre et les réglages s'adaptent au type ; les onglets servent à modifier une pièce d'un assemblage.
3. Un **écran d'accueil** quand on ouvre Meshs sans pièce choisie dans le monde : créer un assemblage, modifier une pièce existante (forme, peinture, couleurs, UV…), assets par défaut ou importés.
4. **Catégories** des objets et **recherche** des assets pour les assemblages, à reprendre sérieusement.
5. « Matériaux industriels » n'est pas un asset mais un **style de couleur** : ouvrir un asset doit montrer son style, ses couleurs, ses réglages de lumière et d'ombre tels qu'en jeu ; choisir la couleur en sélectionnant les faces dans la vue 3D ; définir des **zones** du mesh aux caractéristiques propres (parties lumineuses).
6. Le **diagnostic de ressources** sert à montrer le poids et le coût du modèle ou de l'assemblage, selon le **type visé** choisi.
7. En éditant un asset placé dans le niveau : choisir entre **modifier une copie** (asset propre à l'objet) ou **modifier l'asset partout**.

## 2. Lots

| Lot | Contenu | État |
| --- | --- | --- |
| MR-1 | Onglets d'assets (limite 6, onglets inactifs allégés), boîte de confirmation de l'atelier, icône de type dans chaque onglet | fait (§ 3) |
| MR-2 | Fenêtre selon le type (modes montrés), écran d'accueil, ouvrir une pièce d'un assemblage dans un onglet, choix copie / partout depuis le niveau | à faire |
| MR-3 | Apparence : « Matériaux industriels » quitte la bibliothèque ; style, couleurs, lumière et ombre de l'asset ; couleur par faces dans la vue ; zones lumineuses | à faire |
| MR-4 | Bibliothèque : catégories, recherche unique, récents | à faire |
| MR-5 | Coût de l'asset : poids, appels, mémoire, selon le type visé ; barre de ressources de l'en-tête | à faire |

## 3. MR-1 — Onglets

- **Un seul éditeur, plusieurs documents** (`apps/mesh-editor/tabs.ts`, `MeshTabs`). Le modèle (`MeshEditorModel`) reste l'unique éditeur : changer d'onglet **met de côté** l'asset édité (`park` : document, historique, état enregistré, sélection, mode, faces cachées) et **reprend** l'autre (`resume`). La vue, l'inspecteur et la bibliothèque ne changent pas.
- **Mémoire** : seul l'onglet actif garde l'historique complet (120 pas, 32 Mio estimés). Un onglet mis de côté n'en garde que les **20 derniers pas, 4 Mio au plus** (`History.compact`). Six onglets coûtent donc au plus 32 + 5 × 4 Mio estimés. Une seule vue 3D : seul l'asset actif est compilé et dessiné. L'infobulle de chaque onglet donne la mémoire gardée.
- **Limite : 6 onglets** (`MESH_TAB_LIMIT`). Au-delà, l'onglet **non modifié** le moins récemment utilisé se ferme, et le message le dit. Si tous sont modifiés, rien ne s'ouvre et le message demande d'en enregistrer ou fermer un.
- **Ouvrir** (bibliothèque, « Nouveau », « + », import GLB, brouillon repris, « Ouvrir dans Meshs ») ouvre un onglet ; un asset déjà ouvert est retrouvé dans le sien. L'onglet vide de départ est réutilisé par le premier asset ouvert. « Ouvrir dans Meshs » sur un objet déjà ouvert retrouve son onglet ; la publication met à jour l'objet de la salle d'où vient l'onglet (un lien par onglet).
- **Fermer** (×, clic du milieu) : un onglet modifié ouvre la **boîte de l'atelier** (`apps/mesh-editor/ask.ts`, `<dialog>` modal) : « Enregistrer et fermer », « Fermer sans enregistrer » (le brouillon de secours est effacé), « Annuler » (aussi Échap ou clic hors de la boîte). Fermer le dernier onglet laisse un asset vide. La suppression d'un asset de « Mes créations » passe par la même boîte. Plus aucun `window.confirm` dans l'atelier.
- **Clavier et souris** : flèches gauche/droite entre onglets (focus sur l'onglet), glisser un onglet pour le déplacer.
- **Type** (`apps/mesh-editor/kind.ts`, lu du contenu, rien d'enregistré) : *vide*, *pièce* (un mesh), *assemblage* (plusieurs pièces ou une référence à un autre asset), *mécanisme* (pièces mobiles ou clips). Icône en tête de chaque onglet ; elle change dès qu'on ajoute une seconde pièce ou une pièce mobile.

Tests : `tests/mesh-editor-tabs.test.ts` (5 : documents, historiques et sélections gardés, historique réduit à 20 pas, limite et fermeture du plus ancien non modifié, refus quand tous sont modifiés, fermeture, types) ; navigateur `tests/e2e/meshs-tabs.spec.ts` (deux onglets, type, annulation gardée, boîte de fermeture, aucune boîte du navigateur) ; `meshs-atelier.spec.ts` adapté (suppression confirmée par la boîte de l'atelier).

## 4. Questions de retour (MR-1)

1. **Six onglets** au plus : assez, ou trop pour un vieux PC ?
2. Au-delà, l'onglet non modifié le plus ancien se ferme tout seul (avec un message). Préférez-vous un refus avec un message ?
3. Un onglet inactif ne garde que **20 pas d'annulation**. Suffisant ?
4. « Nouveau » et « + » font la même chose (un asset vide dans un nouvel onglet). On retire « Nouveau » au lot MR-2, quand l'écran d'accueil arrive ?
