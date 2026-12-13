# ZA-6 : pseudo-IA de ZIA (+3,0 ko gz avec ZA-5)

- Quoi : familles de mots fournies (~350 mots), recherche (pluriels, suites, codes), choix du mot-clé sous condition, « personnalité de base » et le terme `ziaHeard`.
- Combien : 431,3 ko gz contre 428,3 sur main (431,8 avec ZA-7 et ZA-8).
- Pourquoi pas à la demande : le schéma des salles (`ziaKeywords`) et la réponse du runtime au joueur sont synchrones et déterministes (sauvegarde, rejouabilité) ; les familles sont lues à chaque phrase. L'atelier (keywords.ts) reste dans le chunk du Lab.
- Sous la cible de 450 ko.
