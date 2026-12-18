# IA-5 : répliques types et moustaches par personnalité (+2,1 ko gz au jeu)

- **Quoi** : `src/content/cast-lines.ts`, les phrases des 13 répliques types dans la voix du Chef, de la Maintenance et des deux chats (2 à 3 phrases calmes, parfois taquines ou basses) ; `ziaSays` les choisit selon qui parle. Les poses de moustache par émotion (banc V18) vont dans `cast-painter.ts`, module à la demande (+1,5 ko, 3,8 ko gz).
- **Mesure** (2026-12-18, `node tools/bundle-budget.mjs`) : JavaScript initial 464,1 ko gz sur main, 466,2 ko avec IA-5 (cible 450, limite 500).
- **Pourquoi pas à la demande** : `ziaSays` est appelé dans le pas de simulation (`runtime/zia.ts`, réactions et dialogues) et doit rendre la phrase tout de suite, de façon déterministe ; un chargement à la demande décalerait le message d'une image ou plus.
- **Piste** : charger les phrases des autres IA avec le peintre des autres IA (premier écran qui en montre une, ou première étape `who`), en gardant ZIA comme repli tant qu'elles ne sont pas là.
