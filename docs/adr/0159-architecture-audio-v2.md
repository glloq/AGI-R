# ADR 0159 — Architecture audio v2 : profils, priorités, banque, cache, compilation

Date : 2026-12-13. Statut : accepté sur la branche `feat/audio-v2-optimized` (docs/89).

## Décision

1. **Un seul `AudioContext` par page** (`audio/context.ts`). Le jeu, le Lab, les aperçus et les mini-jeux le partagent ; le dernier utilisateur le ferme.
2. **Plafonds par profil de conception** (`content/audio-profiles.ts`), les mêmes dans le Lab et dans le jeu :

   | Profil | Mémoire PCM | Effets | Boucles |
   |---|---|---|---|
   | Ultra Low | 2 Mio | 8 | 2 |
   | Low Spec | 4 Mio | 16 | 4 |
   | Balanced | 8 Mio | 24 | 6 |
   | Standard | 16 Mio | 32 | 8 |

   Les fondus comptent dans le plafond.
3. **Priorités P0 à P5** (`audio/priorities.ts`) :
   - un son-indice (`soundClue`) est P0 : il n'est jamais coupé et passe devant les boucles ;
   - il écrit aussi une note dans le carnet, sa représentation visuelle ;
   - un son plus important prend la place du moins important ;
   - l'écart mini entre deux mêmes sons d'une source dépend de la priorité.
4. **Banque du niveau** : les variantes de `settings.soundLibrary`, à identifiants stables `son-…`, sont de quatre sortes : `synth`, `zzfx`, `sample` et `composite`.
   - Un composé nomme d'autres sons de la banque ou du moteur, avec délai, volume, hauteur et répétitions.
   - Les références, les cycles et la profondeur sont vérifiés par le schéma, qui suit les versions de la salle (champs optionnels, aucune migration).
5. **Cache PCM** (`audio/pcm-cache.ts`) :
   - les sons ZzFX et les fichiers sont faits une fois, au départ du niveau ;
   - les tampons sont dédupliqués par contenu et bornés par le profil ;
   - l'éviction se fait par portée (transition, puis salle, puis commun), puis par ancienneté ;
   - un tampon qui joue n'est jamais évincé.
6. **Générateurs et décodeurs à la demande** : `audio/zzfx.ts` et `audio/sample-decode.ts` ne sont téléchargés que si le niveau en a besoin.
7. **Sons de machine** (`soundEvents`) : démarrage et arrêt à la place des sons de mise en marche et d'arrêt, marche en boucle (son de la banque) tant que l'objet tourne ; pour un convoyeur, sa vitesse donne la hauteur.
8. **Boucles** :
   - les k plus fortes sont choisies sans tri complet ;
   - une boucle qui sonne garde sa place face à une à peine plus forte, et une nouvelle doit dépasser le double du seuil de silence ;
   - les trajets ne sont refaits que si R-01 bouge de 25 cm ou si une porte change (`audio/loop-hearing.ts`).
9. **Compilation à l'export** (Studio seulement, `content/sound-compile.ts`) :
   - seuls les sons entendus restent ;
   - les doublons sont réunis et les fichiers non joués retirés ;
   - un rapport est fait par niveau et par campagne.
   
   Le jeu n'atteint jamais ce code (`tests/architecture.test.ts`).

## Écarté

- HRTF, réverbération lourde, mixage à l'export : trop coûteux pour les vieux PC, ou figés.
- Banque commune de campagne : mesurée, pas faite tant qu'aucune campagne n'en a besoin.
