# 187 — Téléphone : une conversation par IA

Demande de greg (2026-12-25) : avec cinq IA, un menu doit montrer qui nous contacte, et les conversations doivent être séparées. Lot TEL-1. Décision technique : [ADR 0259](adr/0259-une-conversation-par-ia.md).

## Ce que voit le joueur

- **Menu « Messages »** : une ligne par IA avec son visage, son nom dans sa couleur, son dernier message, le nombre de messages à lire et « Attend ta réponse ». La dernière à avoir écrit est en haut.
- **Une conversation par IA**, à ses couleurs. La flèche en haut à gauche ramène au menu et compte ce qui n'est pas lu ailleurs.
- **Icône réseau** : une pastille rouge compte les messages à lire, même quand la notification a disparu.
- **Notification** : elle porte le nom de l'IA qui écrit et ouvre sa conversation. Téléphone ouvert sur une autre IA, elle s'affiche à côté.
- Les mots écrits par le joueur à une question de dialogue restent affichés sous la question.

## Règles

- Une IA n'est listée que si elle a écrit au moins un message au téléphone, si une question d'elle attend une réponse, ou si le niveau a des mots-clés pour elle. Les autres ne sont montrées nulle part.
- Avec une seule IA listée, le téléphone ouvre directement sa conversation, sans menu.
- Ce qu'on écrit à une IA ne répond qu'à ses questions à elle.
- Chaque IA garde ses 30 derniers messages.

L'auteur n'a rien à régler : tout vient de « ZIA écrit », des dialogues et des mots-clés du niveau.

## Limites

- Ce qui est lu n'est pas sauvegardé : à la reprise d'une partie, les anciens messages comptent comme lus.
- Vérifié sur PC et dans une petite fenêtre, pas sur un vrai téléphone.

## Tests

`tests/telephone-ia.test.ts`, `tests/e2e/telephone-ia.spec.ts`.
