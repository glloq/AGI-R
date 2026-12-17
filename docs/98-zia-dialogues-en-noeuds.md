# 98 — La logique des IA en nœuds de dialogue

Demande de greg (2026-12-17 14 h) : l'onglet ZIA ne garde que la logique des messages, des réactions de l'IA et du temps ; le « quand / par quoi » passe à Automatiser (peut-être renommé « Orchestrer »). La logique d'une IA se construit en graphe : un nœud de départ (son entrée vient d'Automatiser), des nœuds de message, de question, d'attente, d'humeur, d'animation, reliés par leurs sorties. Clic sur un nœud : ses réglages dans l'inspecteur ; rien de choisi : l'inspecteur fait essayer toute la conversation ouverte. Un onglet par dialogue ouvert, comme dans Meshs.

## Les trois canaux (greg)

| Canal | Ce qu'il permet |
|-------|-----------------|
| Téléphone | Un échange : questions à choix, réponse écrite (mots-clés), suite selon la réponse. |
| Notification | Un message, une icône, une image ; pas de réponse prévue (le joueur peut encore ouvrir le téléphone). |
| Haut-parleur | Une bulle volante près du haut-parleur, sans interaction. |

Le réseau garde ses règles : sans réseau, le téléphone attend qu'il revienne ; une notification flotte dans le monde 3D à côté d'un haut-parleur proche (jamais dans la vue du joueur), sinon elle attend (greg, réponse 942) ; le haut-parleur parle seulement si R-01 est dans sa pièce (8 m).

## Données (`room.dialogues`, champ optionnel, pas de montée de schéma)

Un dialogue : `{ id, label, who?, nodes }` ; `who` = l'IA qui parle par défaut (ZIA, Chef, Maintenance, chats), chaque nœud peut la changer. Un nœud a un `id`, une place sur le graphe (`at`) et ses sorties (`next`, ou une par choix). Chaque sortie peut aussi envoyer un message de niveau (`send`) : Automatiser l'écoute (« Quand le message X est envoyé »).

| Nœud | Réglages | Sorties |
|------|----------|---------|
| Départ | nom | 1 |
| Message | canal, qui, texte ou réplique type, humeur, image, symbole de direction | 1 |
| Question à choix | canal téléphone, texte, 2 à 4 réponses | une par réponse |
| Question texte | texte, mots ou familles par sortie (ceux de « Mots-clés ») | une par groupe de mots + « autre chose » |
| Attente | secondes, ce que fait l'IA pendant (réfléchit, cherche, rien) | 1 |
| Humeur | qui, humeur, affection (ZIA) | 1 |
| Animation | expression ou geste du visage | 1 |
| Condition (DG-4a, réponse 945) | conditions de la logique : humeur et affection de ZIA, mémoires, parties précédentes du joueur (les autres termes se règlent dans Automatiser) | 2 : « oui », « non » |
| Fin | — | 0 (peut envoyer un message) |

## Contrat avec Automatiser (fil Automatiser, docs/97)

- Entrée : étape `{ do: 'dialogue', dialogue: <id> }` (« Lancer le dialogue ») dans les réactions. Plus aucun déclencheur dans l'onglet ZIA.
- Sorties : `send` sur les sorties des nœuds.
- `dialogueLinks(room)` (src/content/dialogues.ts) : pour chaque dialogue, son id, son nom, son IA et les messages qu'il envoie (avec le libellé de la sortie). Automatiser dessine un nœud « Dialogue » (double clic : l'onglet ZIA sur ce dialogue).

## Exécution (`runtime/dialogues.ts`)

Déterministe et sauvée avec le monde, comme ZIA : le dialogue en cours, son nœud, l'attente ou la question en suspens. Un message passe par ZIA (`Zia.post`) avec son canal. Un dialogue relancé pendant qu'il tourne ne repart pas (comme `rerun: 'ignore'`).

## Lots

- **DG-1** — données, exécution, étape « Lancer le dialogue », `dialogueLinks`, Complexe (le Chat roux mène un dialogue après un « oui » à ZIA ; l'accueil de ZIA sera converti en DG-4).
- **DG-2** — l'éditeur en nœuds dans l'onglet ZIA : palette à gauche, graphe au centre (relier, déplacer), réglages du nœud à droite, onglets des dialogues ouverts.
- **DG-3** — l'essai de la conversation dans l'inspecteur quand rien n'est choisi.
- **DG-4** — conversion des échanges actuels (réactions du groupe ZIA) en dialogues, puis retrait du « Quand » de l'onglet ZIA.

## Réponses de greg (2026-12-17 14 h 16)

Oui à 940-945 : 940 dialogues en données à part ; 941 conversion des échanges de Complexe en DG-4 ; 942 le téléphone attend le réseau, une notification sans réseau flotte dans le monde 3D à côté d'un haut-parleur proche, pas dans la vue du joueur ; 943 `who` sur le dialogue, changeable par nœud ; 944 la question texte reprend les mots et familles de « Mots-clés » ; 945 nœud Condition après DG-3.
