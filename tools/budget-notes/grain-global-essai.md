# Essai matériaux / lumière sur Complexe

La version sans paramètre reste le contrôle. On peut réutiliser la même scène et la même caméra :
- `grain-test=1` : superpose un grain moyen aux revêtements intégrés qui n'ont pas déjà de grain effectif. Inclut sols, murs, plafonds et gros objets à matière procédurale. Les images et indices importés sont exclus. Aucun changement de plan ou d’export, aucun nouveau lot de matériau créé par le paramètre. Les zones de Meshs conservent leurs réglages. Le cas « aucun » et le réglage absent ont déjà la même clé de rendu : dans ce banc seulement, le rendu équivalent par défaut reçoit aussi le grain.
- `light-test=1` : n’applique plus les paliers de lumière BD aux revêtements procéduraux non émissifs. La lampe garde son gradient, le trait noir et les ombres restent. Ne change ni l’exposition globale, ni la simulation optique. Si des anneaux restent, examiner la projection du faisceau séparément.
- `grain-test=1&light-test=1&relief-pilot=1` : associe les options et active aussi une profondeur modérée sur le carrelage et la tôle à pastilles sans profondeur déjà réglée. La propagation indirecte et la retouche d’exposition ne font pas partie de cette expérience.

Comparer en jeu, à fenêtre identique, la même rotation avec lampe allumée dans les profils Qualité 30 / Normal 20 / Éco 20. Le grain ajoute un échantillonnage et du calcul sur les surfaces concernées, sans texture embarquée ; le lissage retire des instructions aux shaders de ces surfaces. Ne pas inférer un coût en ms sans mesure matérielle.

Un revêtement opaque intégré ne perd pas son grain quand l’exposition émissive ou la réflexion change. La texture d’émission reste identique ; les images importées ne reçoivent pas ce grain.
