# 226 — Chercher un nœud, en choisir plusieurs (onglet ZIA)

Demande de greg (2026-12-28) : dans les grandes conversations, retrouver une réplique en tapant un mot, et déplacer ou retirer tout un bloc à la fois.

## Chercher

Le champ « Chercher un mot… » est en haut à droite du graphe (**Ctrl+F** quand le graphe a le clavier).

- Il lit tout ce que porte un nœud : son nom, ses mots, ses réponses, les mots écoutés, le message envoyé. Sans accents ni majuscules ; le début d'un mot suffit ; plusieurs mots doivent tous y être.
- Les nœuds trouvés s'éclairent, les autres s'estompent. Le premier vient dans la vue, **sans changer le zoom**.
- **Entrée** ou ▶ : le suivant, avec ses réglages à droite. **Maj + Entrée** ou ◀ : celui d'avant. **Échap** : fin de la recherche.
- « Ailleurs » : les autres conversations du niveau qui portent ces mots. Un clic ouvre la conversation sur le nœud.
- « Choisir les N » : tous les nœuds trouvés deviennent un groupe.

## Choisir plusieurs

| Geste | Effet |
|---|---|
| **Maj + clic** (ou Ctrl + clic) | ajoute un nœud au groupe, ou l'en retire |
| **Maj + glisser sur le fond** | un cadre : tous les nœuds touchés |
| **⬚** dans la barre | les mêmes gestes sans touche, au doigt aussi ; Échap en sort |
| **Ctrl+A** | tous les nœuds |
| glisser un nœud du groupe | tout le groupe suit et garde sa forme |
| **Suppr** ou 🗑 | retire le groupe ; le départ reste toujours |
| **Échap** ou clic sur le fond | lâche le groupe |

À droite, la liste des nœuds choisis : un clic n'en garde qu'un. Déplacer ou retirer un groupe est **une seule** annulation. Comme pour un nœud seul, les sorties qui menaient aux nœuds retirés ne mènent plus nulle part.

## Code

- `src/apps/terminal-editor/dialogue-search.ts` : `findNodes`, le champ, la liste du groupe.
- `src/apps/terminal-editor/dialogue-editor.ts` : `pickNodes` et les gestes. Le groupe (`state.picked`) appartient à une conversation et n'est jamais enregistré dans le niveau.
- `src/content/dialogue-edit.ts` : `moveNodes`, `removeNodes`.

## Limites

« Dupliquer » et « Relier à… » agissent sur un seul nœud. Les flèches rejoignent un bloc déplacé quand on le lâche, comme pour un nœud seul.
