# Neural Boot — allumage industriel V8

Preset utilisateur : charge 2 (pulsée), flash 2 (projecteur industriel), time 1.6, build 1.5, power .8, body .6, beatBass 2.3, beatRate .5, beatDepth 1.3, tail .6, after 1, volume 1, beatTune 1.14, flashTune 1.03.

Production : remplacer le clic de 24 ms par le PCM procédural de 2.17 s, 16 kHz mono (34 720 échantillons, 138 880 octets). Flash à 1.6 s, illumination stable à 2.38 s ; la transition visuelle reste de .78 s. Les arêtes et le sol utilisent la phase du tambour en formule fermée, sans FFT. Le signal est rendu par blocs de 1024, directement dans l'AudioBuffer, avec un cache faible par contexte audio. Aucun asset réseau, Three.js ou import du lecteur de sons. Le volume global et le contexte partagé sont repris par des hooks légers. Le double ding reste distinct et ne démarre pas avant la fin de l'allumage. Un unlock pendant la charge commence au bon offset ; après le flash, le son n'est pas rejoué. Reset/fermeture/onglet masqué arrêtent la source. La readiness et le transfert ne dépendent pas de l'audio.

Les deux HTML V77 historiques restent inchangés (empreintes testées). Les adaptations production sont appliquées par tools/neural-boot-extract.mjs et engine.js est régénéré. Ne pas modifier engine.js à la main.

Validation : contrôler node tools/neural-boot-extract.mjs --check, npm test -- tests/neural-boot.test.ts, npm run typecheck, npm run test:e2e -- tests/e2e/neural-boot.spec.ts, puis tools/boot-bench.mjs et écoute Firefox sur PC faible (première ouverture, reprise audio, changements de salle, reset, erreur, volume à 0, onglet masqué). Mesurer décalage audio/flash, première image, CPU max et mémoire. Le visuel n'est pas retardé artificiellement si le navigateur refuse l'audio.

Le cube conserve sa précharge noir/blanc jusqu'au flash même si le niveau est déjà prêt ; aucune modification de l'autorisation réelle. Un test Playwright instrumente un contexte audio suspendu et vérifie que le PCM de 34 720 échantillons est créé et que le flash n'est pas rejoué à un déblocage tardif.

Correction architecture : les deux services Web Audio et volume sont dans `src/platform/` (feuilles navigateur sans import). Les anciens chemins `src/audio/context.ts` et `volume.ts` réexportent les mêmes instances. Le graphe d'architecture n'autorise que ces deux ports aux couches audio et loading. Le test du premier téléchargement reste une liste exacte, le moteur généré n'a aucun import : l'extracteur incorpore le synthétiseur V8 depuis son unique fichier source. Aucun changement de preset ni de référence historique.
