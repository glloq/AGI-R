# 192 — Base de discussion des cinq IA

Demande de greg (2026-12-25) : les IA ont-elles une base de discussion et de réactions à une variété de familles de mots, facile à configurer pour un échange avec le joueur ? Lot REPLIQUES-1. Décision technique : [ADR 0264](adr/0264-base-de-discussion-a-la-demande.md). Questions 2900-2919 : aucune posée.

## Ce qui existait

Quinze familles de mots et un bouton « + Personnalité de base » qui copiait une vingtaine de mots-clés dans le niveau, pour chaque IA. Les cinq IA ensemble approchaient vite de la limite de 128 mots-clés, et il fallait les relire un par un pour changer un ton.

## Ce que fait la base

- **50 familles de mots** (politesse, sentiments, moral du joueur, qui est qui, le niveau, bavardage), sans accents ni majuscules, pluriels compris.
- **56 sujets** : les familles, les suites « oui / non » d'une question de l'IA, la question qu'elle ne comprend pas, tout le reste.
- **Cinq voix écrites à part** : ZIA, Rouge, Bleu, Gris, Roux. Chacune a ses phrases sur chaque sujet et sa sensibilité (un « merci » touche plus Roux que Rouge).
- **Le ton suit l'état de l'IA** : calme, taquine, fâchée, proche du joueur, ou « déjà dit » quand il insiste. Elle ne redit pas deux fois de suite la même phrase.
- **Mémoire courte** : trois insultes et elle boude, jusqu'à une excuse ou un mot gentil. « Pas nul » est gentil, « pas drôle » ne l'est pas.

## Fautes de frappe (REPLIQUES-2)

L'IA lit d'abord ce qui est écrit. Si rien n'est reconnu, ou seulement un bonjour, elle relit la phrase en réparant les mots mal tapés :

- une lettre en trop, oubliée, changée ou inversée (deux dans un mot de huit lettres ou plus) : « bonojur », « balgue » ;
- les lettres répétées (« merciiii »), l'apostrophe oubliée (« jmennuie »), l'écriture de téléphone (« slt », « pk », « koi »).

Un mot juste proche d'un autre n'est pas touché (« poste » ne devient pas « porte »). Un code reste à écrire exactement. Les mots-clés du niveau et les réponses attendues d'un dialogue en profitent aussi. L'essai du Lab dit ce que l'IA a lu.

Mesure sur 1 212 fautes fabriquées (une par mot, quatre sortes) : 1 158 comprises, 51 sans réponse précise, 3 prises pour un autre mot. Dans les 11 400 mots français les plus courants, les corrections restantes sont surtout des formes d'un même verbe (« trouver », « trouve »).

La réparation (`src/content/talk/typos.ts`, famille `talk_typos`) n'est chargée que par un niveau où une IA a sa base allumée.

## Dans le Lab : onglet ZIA, une IA, « Quand le joueur écrit »

1. Cocher **« Base de discussion »** : l'IA répond tout de suite. L'essai est à droite, avec le sujet reconnu sous chaque réponse.
2. Chercher un sujet par un mot, l'ouvrir, réécrire ses phrases ton par ton (une réponse par ligne). « Rendre ses phrases » revient en arrière.
3. Décocher un sujet : l'IA n'a plus de réponse propre à ce sujet.
4. **« En faire un mot-clé »** : le sujet devient un mot-clé du niveau, avec une condition ou un message pour Orchestrer.
5. **« Garder pour mes autres niveaux »** puis « Reprendre » dans un autre niveau (gardé dans ce navigateur).

Les mots-clés du niveau répondent toujours en premier.

**Dans un dialogue** : le nœud « Le joueur écrit » a l'option « Autre chose : … répond de sa base de discussion, puis attend encore ». Hors sujet, l'IA bavarde, et la question reste posée.

## Ce que le joueur charge

Le niveau ne garde que ce que l'auteur a changé (`ziaKeywords.talk.<ia>`, `{ off?, lines? }`, champ facultatif). Seules les voix des IA allumées sont chargées, à la demande (familles `talk` et `talk_<ia>`, docs/153).

## Niveaux

- **Complexe** : ZIA et Bleu ont leur base. « Code » et les autres mots-clés du niveau passent avant.
- **Niveau 01** : inchangé.

## Limites

- Reconnaissance par mots, sans compréhension de la phrase. Deux fautes dans un mot court, ou une première lettre fausse, ne sont pas rattrapées.
- Les réglages gardés restent dans le navigateur ; ils ne suivent pas l'auteur sur un autre ordinateur.

## Fichiers

`src/content/talk/` (familles, règles, cinq voix, groupes du Lab), `src/runtime/talk-kit.ts`, `src/apps/terminal-editor/talk-panel.ts`.

## Tests

`tests/zia-talk.test.ts`, `tests/complexe-discussion.test.ts`, `tests/e2e/zia-atelier.spec.ts`, `tests/e2e/zia-toutes.spec.ts`, `tests/e2e/dialogue-reponse.spec.ts`.
