# Parlé : étude de faisabilité AGI-R

**Résultat actuel :** banc A/B reproductible, pas de reconnaissance de phonèmes validée, pas de synthèse de texte, ni de catégorie ajoutée au Lab. Aucun de ces outils n’entre dans le bundle joueur.

```sh
node tools/compoui/phonemes.mjs /tmp/agi-r-parle
```

Le script réutilise le ZzFX d’AGI-R, sans moteur de synthèse tiers. Il génère 18 stimuli (9 par méthode) et 2 planches WAV pour les écouter rapidement. Sur chaque planche : a, i, ou, u, sa, cha, pa, ta, ka. A = ZzFX seul avec ses réglages d’onde, de bruit et de filtre. B = même source ZzFX, trois résonances parallèles pour les voyelles et une bande de bruit pour les consonnes. Les paramètres sont des amorces de réglage, pas des mesures reprises d’un corpus. En B, on filtre les échantillons une seule fois à la création ; pas de chaînes de filtres simultanées en jeu.

## Viser un inventaire de travail de 36

- **12 voyelles orales :** /i y u e ø o ɛ œ ɔ a ɑ ə/.
- **4 nasales :** /ɛ̃ ɑ̃ ɔ̃ œ̃/.
- **3 semi-voyelles :** /j ɥ w/.
- **17 consonnes :** /p b t d k ɡ f v s z ʃ ʒ m n ɲ l ʁ/.
- Ce n’est pas une liste universelle : /a ~ ɑ/ et /ɛ̃ ~ œ̃/ peuvent se confondre selon la variété ; /ŋ/ d’emprunt est hors de ce premier lot. Les étiquettes sont des cibles de création, pas des sons déjà prêts.

Pour continuer : construire les autres noyaux oraux par résonances ; ajouter les nasales séparément (un filtre passe-bas ne suffit pas à imiter la nasalité) ; joindre des transitions aux semi-voyelles ; régler bruit, voisement et durée de relâchement pour les consonnes. Tester ensuite les distinctions /i y u/, /s ʃ/, /p t k/ et /b d ɡ/ **dans des syllabes**. Une voyelle tenue isolée n’est pas une preuve d’intelligibilité de mots.

## Intégration dans le compositeur si les essais passent

1. **Catalogue du Lab :** groupe replié **Parlé**, sous-groupes voyelles, consonnes, syllabes ; titre « ou /u/ » plutôt qu’un symbole seul. Reprendre écoute, glisser-déposer, édition des blocs et montage existants.
2. **Recettes ZzFX pures :** presets d’atelier, inspecteur existant. Matérialiser uniquement les recettes réellement posées et conservées, avec des identifiants stables pour éviter les doublons. Ne pas injecter la banque dans chaque salle : le niveau n’accepte que 24 variants et un composite direct 8 blocs. Pour la parole, tenir un petit catalogue de syllabes réutilisables plutôt que compter sur un bloc par phonème pour une phrase entière.
3. **Si A est insuffisant, B gagne :** rendre les syllabes ou répliques validées dans le Lab, puis passer par l’import et l’export Opus existants. Pas de nouveau synthé en jeu, pas de service ni d’extension. Le réencodage ajoute du poids aux seules répliques utilisées. À 16 kbit/s, 1 s coûte de l’ordre de 2 kO de flux compressé, hors conteneur et représentation dans le niveau. En PCM mono 22 050 Hz Float32, 1 s coûte environ 86 Kio, et 36 fragments de 120 ms environ 372 Kio au total ; vérifier le coût du décodeur réel sur PC modeste avant de faire un budget.
4. **Validation humaine :** présenter les WAV isolés à l’aveugle et en ordre mélangé. Minimum proposé : 3 personnes, deux passes, 80 % de bonnes réponses globales et aucune paire prioritaire régulièrement confondue avant d’élargir le lot. Ajuster niveau d’écoute avant une comparaison sérieuse : le prototype fixe des crêtes, pas la sonie. Faire ensuite un essai sur des mots courts et garder des sous-titres pour tout indice. Ne pas viser la lecture de texte libre tant que les transitions et la prosodie ne sont pas prouvées.

## Sources

- [Fougeron & Smith, illustration de l’API du français](https://www.cambridge.org/core/journals/journal-of-the-international-phonetic-association/article/french/E2BC8B1DD975FE4B272B088B8345B933), un exemple parisien, pas un inventaire de toutes les variétés.
- [Georgeton et al., analyse des formants des voyelles orales françaises](https://aclanthology.org/F12-1019/), à utiliser pour calibrer les prochaines recettes.
- [Klatt, synthèse par formants en cascade et en parallèle](https://doi.org/10.1121/1.383940), modèle source–filtre dont s’inspire l’essai B, sans réimplémenter son synthétiseur.
- [Styler, caractéristiques acoustiques de la nasalité vocalique](https://pubmed.ncbi.nlm.nih.gov/29092545/).
- [ZzFX, source officielle](https://github.com/KilledByAPixel/ZzFX).
