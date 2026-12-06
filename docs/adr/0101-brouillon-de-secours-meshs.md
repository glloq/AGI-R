# ADR 0101 — Brouillon de secours de l'atelier Meshs

Date : 2026-12-06. Statut : accepté. Document : docs/49 § 15 bis.

## Contexte

Le document de l'atelier Meshs ne vivait qu'en mémoire jusqu'à « Enregistrer ». Un rechargement, un onglet fermé ou un plantage du navigateur perdait tout le travail fait depuis. La confirmation « Les abandonner ? » ne protège que les sorties faites dans l'atelier lui‑même.

## Décision

1. La base locale `agi-r-assets` passe en **version 5**. La migration est additive : elle ajoute un magasin `mesh-drafts`, et les magasins existants gardent leurs enregistrements. Toutes les ouvertures passent toujours par `loading/asset-db.ts`.
2. Un brouillon par asset : `{ asset, at }`, rangé sous l'identifiant de l'asset, 8 au plus (les plus récents).
   - Il est écrit 1,5 s après la dernière modification (`DraftKeeper`, `apps/draft-keeper.ts` depuis l'ADR 0102), donc une fois par pause. Il est aussi écrit tout de suite quand la page est cachée ou fermée, et avant de passer à un autre asset.
   - Il est effacé quand le document redevient égal à sa révision enregistrée, ou quand l'auteur abandonne ses modifications.
3. Pas de validation à l'écriture, qui est fréquente. La validation se fait à la lecture : `migrateMeshAsset`, comme pour un asset. Un brouillon abîmé est ignoré, puis retiré au tri suivant.
4. Les brouillons sont proposés à l'ouverture de l'atelier (Reprendre / Écarter). Rien n'est rouvert sans le choix de l'auteur.
5. L'historique d'annulation n'est pas gardé : il peut peser des dizaines de Mio (budget de l'historique), et un brouillon repris commence un historique neuf.

## Conséquences

- Coût mesuré sur un asset lourd (23 552 triangles, 1,4 Mio) : 8,2 ms en médiane sur le fil principal par écriture, une fois par pause. Les assets dans leurs budgets sont environ cent fois plus petits.
- Un seul brouillon par asset : deux onglets qui modifient le même asset écrivent tour à tour le même brouillon, et le dernier écrit l'emporte.
- Tests : `tests/mesh-editor-recovery.test.ts` (7) et `tests/e2e/meshs-recovery.spec.ts`.
