# 0238 — Boucles et réponses multiples dans les dialogues des IA

Décision du 23 décembre 2026 (docs/166, lots ZN).

Une boucle est un nœud à deux sorties (« à chaque tour », « ensuite ») dont le tour revient par une flèche dessinée : rien ne revient tout seul. Son plafond de tours est obligatoire, et le moteur impose 1 s entre deux passages d'un circuit sans attente ni question. Un dialogue ne peut donc ni figer le jeu ni l'inonder.

Plusieurs réponses possibles sont portées par la sortie (`also`, `vary`), pas par un nœud « hasard » intermédiaire : les mots reconnus mènent directement aux réponses. Le tirage dépend de l'heure de jeu, sans générateur aléatoire : une partie rejouée à l'identique donne les mêmes réponses.

Les trois canaux sont trois outils, mais un seul nœud Message dans les données : les niveaux existants s'ouvrent sans conversion.

Écarté : retour implicite en fin de tour (logique cachée) ; tolérance aux fautes de frappe (« rouge » et « bouge » se confondraient).
