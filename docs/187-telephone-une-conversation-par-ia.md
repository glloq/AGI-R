# 187 — Téléphone : une conversation par IA

Demande de greg (2026-12-25) : avec cinq IA, un menu doit montrer qui nous contacte, et les conversations doivent être séparées. Lot TEL-1. Décision technique : [ADR 0259](adr/0259-une-conversation-par-ia.md).

## Ce que voit le joueur

- **Menu « Messages »** : une ligne par IA avec son visage, son nom dans sa couleur, son dernier message, le nombre de messages à lire et « Attend ta réponse ». La dernière à avoir écrit est en haut.
- **Une conversation par IA**, à ses couleurs. La flèche en haut à gauche ramène au menu et compte ce qui n'est pas lu ailleurs.
- **Icône réseau** : une pastille rouge compte les messages à lire, même quand la notification a disparu.
- **Notification** : elle porte le nom de l'IA qui écrit et ouvre sa conversation. Téléphone ouvert sur une autre IA, elle s'affiche à côté.
- Les mots écrits par le joueur à une question de dialogue restent affichés sous la question.

- **Question** (TEL-2, greg, 2026-12-27) : le téléphone s'ouvre tout seul sur la conversation de l'IA, dès que R-01 est à l'arrêt depuis une demi-seconde. Un simple message reste une notification.

## Règles

- **Sans réseau, aucune notification** (TEL-3, greg, 2026-12-27) : ni avis « en attente du réseau », ni pastille. Les messages écrits pendant la coupure arrivent, avec leur notification, au retour du réseau.
- **Un message de haut-parleur n'est jamais dans le téléphone** (TEL-3) : c'est une communication hors réseau, même quand l'IA parle au haut-parleur avec du réseau. Ce qui doit pouvoir être relu s'écrit au téléphone.

- Une IA n'est listée que si elle a écrit au moins un message au téléphone, si une question d'elle attend une réponse, ou si le niveau a des mots-clés pour elle. Les autres ne sont montrées nulle part.
- Avec une seule IA listée, le téléphone ouvre directement sa conversation, sans menu.
- Ce qu'on écrit à une IA ne répond qu'à ses questions à elle.
- Chaque IA garde ses 30 derniers messages.

- Le téléphone ne s'ouvre jamais seul pendant que R-01 roule, saute ou charge un saut, ni pendant une cinématique, une fenêtre ouverte ou sans réseau : la notification attend, puis il s'ouvre.
- Fermé par le joueur, il ne se rouvre pas pour la même question. Ouvert tout seul, il se range quand R-01 repart, une fois la question répondue.

L'auteur n'a rien à régler : tout vient de « ZIA écrit », des dialogues et des mots-clés du niveau. Une seule case, par IA, dans « Voix » de l'onglet ZIA : « Ouvre le téléphone pour ses questions », cochée d'origine (`settings.voices[ia].quiet` quand elle est décochée).

## Limites

- Ce qui est lu n'est pas sauvegardé : à la reprise d'une partie, les anciens messages comptent comme lus.
- Vérifié sur PC et dans une petite fenêtre, pas sur un vrai téléphone.

## Tests

`tests/telephone-ia.test.ts`, `tests/e2e/telephone-ia.spec.ts`, `tests/e2e/dialogue-reponse.spec.ts` (TEL-2), `tests/e2e/zia-voix.spec.ts` (la case).
