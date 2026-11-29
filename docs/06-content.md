# Contenu, salles, inventaire et persistance

## Formats v1 à formaliser par schémas et fixtures
Campaign {schemaVersion,id,entryRoom,rooms,edges,globalRules,assetManifest}. Room {schemaVersion,id,spawnPoints,environment,assets,entities,links,rules,terminals,exits,budget}. Prefab {schemaVersion,id,assetId,components,defaults,ports}. Entity {id,prefab,transform,overrides}. Exit {id,targetRoom,targetSpawn,doorEntity,accessCondition,returnPolicy}. ID unique et stable dans son scope, chemins relatifs à manifest, référence room/entity/port explicite. Pas de chemins absolus ou traversal. Types de composants inconnus, références absentes, liens incompatibles => erreur de validation claire ; extension future versionnée.

Les salles ne sont pas forcément adjacentes physiquement : graphe et transitions, sas/coupure visuelle, une seule salle active. Portes verrouillées/déverrouillées/ouvertes, sauvegarde des états. Chargement annulable, erreur récupérable et retour à salle précédente. Précharge seulement voisin probable sous budget. Dépendances inter-salles évaluées à partir de faits persistés, pas d'entités déchargées. Retour possible sauf décision de scénario documentée avec récupération garantie.

## États
Distinguer objet physique unique et stackable (ID instance), information (photo/texte/symbole), capacité (équipement), flag d'énigme, état de porte, mécanisme et dialogue. Items critiques non détruisibles ou récupérables via reset/checkpoint ; transférer item vers socket de manière atomique. Inventaire et carnet ne révèlent pas automatiquement leur utilité.

SaveEnvelope {saveVersion,contentVersion,campaignId,player,inventory,knowledge,capabilities,roomStates,flags,ruleStates,settings}. IndexedDB, transactions, sauvegarde sur changement avec debounce et lors de transitions, restauration validée, slots et export/import JSON, récupération backup si corruption. Pas de références Three.js, objets DOM ou fonctions. Migrations explicites et tests aller-retour ; contenu absent/version incompatible signalé sans perte de sauvegarde. Réinitialiser salle ≠ réinitialiser campagne ; politique de reset par composant ; ne pas dupliquer récompenses.

## Validation et sécurité
Graphe de progression : vérifier références, salles inaccessibles, cycles de prérequis, objets critiques perdables, sorties sans retour possible ; simulateur de flags/items sur sous-ensemble déclaratif, rapport INCONNU pour règles non prouvables, pas de fausse preuve de solvabilité. Playtest humain requis. Aucun code exécutable dans contenu utilisateur ; valider fichiers et limites.
GitHub Pages est statique/public : réponses et assets locaux sont inspectables. Aucun secret, clé ou promesse anti-triche. Interface async pour futur serveur autoritaire (validation, progression, récompenses, accès salles). En futur serveur, ne jamais distribuer les solutions textuelles/règles sensibles au client ; indices visuels restent analysables.
