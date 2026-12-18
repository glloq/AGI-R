# Parlé : étude de faisabilité AGI-R

**Parlé · expérimental** propose 36 cibles ZzFX dans le Lab. Dans Sons → Bibliothèque, le bouton Parlé ouvre la banque filtrée. Autre accès par Création → Composer un son → Famille de sons → Parlé. Chercher un exemple (pain, brun, chat) ou un symbole entre barres (/ɛ/ et /ɛ̃/). Dans cette famille, u seul désigne l’API /u/ de roue. Pour le u français, essayer lune ou /y/.

Écouter sans poser, cliquer ou glisser pour ajouter. Pour changer le timbre, sélectionner le bloc puis Remplacer le son, ou régler les paramètres ZzFX et appliquer. Le catalogue ne génère aucun PCM à l’ouverture. Seuls les sons retenus sont enregistrés avec le montage. Les limites restent de 24 variantes par niveau et 8 blocs directs par composition.

```sh
node tools/compoui/phonemes.mjs /tmp/agi-r-parle
```

Le script réutilise le ZzFX d’AGI-R, sans moteur de synthèse tiers. Il génère 18 stimuli (9 par méthode) et 2 planches WAV pour les écouter rapidement. Sur chaque planche : a, i, ou, u, sa, cha, pa, ta, ka. A reprend les recettes de catalogue/speech.ts sans traitement supplémentaire. B = même source ZzFX, trois résonances parallèles pour les voyelles et une bande de bruit pour les consonnes. Les paramètres sont des amorces de réglage, pas des mesures reprises d’un corpus. En B, on filtre les échantillons une seule fois à la création ; pas de chaînes de filtres simultanées en jeu.

## Viser un inventaire de travail de 36

- **12 voyelles orales :** /i y u e ø o ɛ œ ɔ a ɑ ə/.
- **4 nasales :** /ɛ̃ ɑ̃ ɔ̃ œ̃/.
- **3 semi-voyelles :** /j ɥ w/.
- **17 consonnes :** /p b t d k ɡ f v s z ʃ ʒ m n ɲ l ʁ/.
- Ce n’est pas une liste universelle : /a ~ ɑ/ et /ɛ̃ ~ œ̃/ peuvent se confondre selon la variété ; /ŋ/ d’emprunt est hors de ce premier lot. Les étiquettes sont des cibles de création, pas des sons déjà prêts.

## Écoute à l’aveugle

La commande ci-dessus (Node 24) produit aussi blind-A.wav et blind-B.wav. Faire écouter séparément, sans montrer key.txt. Choisir à chaque essai parmi /i y u sa ʃa pa ta ka/. La clé emploie la graphie française (u pour /y/, ou pour /u/). Permutation fixe commune, une seconde de pause, crête ramenée à 0,5 par stimulus, sonie non égalisée. Contrebalancer l’ordre A/B entre auditeurs et éviter de révéler les réponses avant la fin. Relever les confusions par paire. Dans cette première série, les consonnes sont suivies de /a/ comme dans les cinq premiers modèles.

Le script indique durée, crête et passages par zéro. Une onde stable, distincte et jouable ne prouve aucune identification humaine. Les voyelles natives modulent surtout la brillance. Les nasales ajoutent durée et bruit sans reproduire les antirésonances. Les sons voisés et les transitions restent schématiques. La variante à formants reste hors ligne, sans TTS ni lecture de texte.

## Modèles de syllabes

Dans Atelier ZzFX → famille Parlé, vider la recherche et ouvrir **Syllabes · 2 blocs** hors remplacement. Choisir /pa ta ka sa ʃa pi py pu/. **Écouter** joue une fois sans écrire. **Insérer** ajoute l’attaque et la voyelle à la fin de la piste sélectionnée. Un seul Ctrl+Z les retire, Ctrl+Y les rétablit. Sélectionner chaque bloc pour régler ZzFX. Pour /py/ choisir la graphie « pu » et pour /pu/ « pou ».

Le second bloc commence à la milliseconde supérieure après l’attaque, gain 75 %. Ce choix laisse une marge de crête et rend l’attaque /p/ plus présente par rapport au noyau. La transition est une juxtaposition des enveloppes natives, sans coarticulation.

La même commande génère syllabes-A.wav (modèles natifs) et syllabes-B.wav (résonances hors ligne), plus syllabes-cle.txt en API. Mêmes huit choix, ordre fixé pour comparer les deux méthodes, crête normalisée par stimulus pour ces pistes uniquement. Les mesures imprimées précèdent la normalisation. Le cosinus compare les formes d’onde des voyelles alignées sur leur départ. Il dépend de la phase et ne mesure ni la distance perceptive ni les bonnes réponses. /i/ et /y/ restent particulièrement proches. Comparer aussi /pa ta ka/ et /sa ʃa/ sans afficher la clé.

## Sources

- [Fougeron & Smith, illustration de l’API du français](https://www.cambridge.org/core/journals/journal-of-the-international-phonetic-association/article/french/E2BC8B1DD975FE4B272B088B8345B933), un exemple parisien, pas un inventaire de toutes les variétés.
- [Georgeton et al., analyse des formants des voyelles orales françaises](https://aclanthology.org/F12-1019/), à utiliser pour calibrer les prochaines recettes.
- [Klatt, synthèse par formants en cascade et en parallèle](https://doi.org/10.1121/1.383940), modèle source–filtre dont s’inspire l’essai B, sans réimplémenter son synthétiseur.
- [Styler, caractéristiques acoustiques de la nasalité vocalique](https://pubmed.ncbi.nlm.nih.gov/29092545/).
- [ZzFX, source officielle](https://github.com/KilledByAPixel/ZzFX).
