# ADR 0259 — Une conversation par IA, déduite des messages

Date : 2026-12-25. Lot TEL-1 (docs/187).

## Décision

- Les messages restent dans une seule liste du monde (`zia.state.posts`), chacun avec son auteur (`who`). L'interface en tire les conversations : pas de second stockage, pas de conversion des sauvegardes.
- La limite de 30 messages s'applique par IA, et non plus à toutes ensemble.
- Une réponse libre (`zia-type`) porte l'IA à qui elle est écrite. Un dialogue ne la prend que si c'est lui qui la demande au nom de cette IA. Elle est gardée dans le champ facultatif `replied` du message de la question.
- Ce qui est lu appartient à l'interface, pas au monde : la simulation n'en dépend pas.

## Pourquoi

- Sans destinataire vérifié, un mot écrit à ZIA répondait à la question de Rouge.
- Avec une limite commune, une IA bavarde effaçait la question d'une autre.
