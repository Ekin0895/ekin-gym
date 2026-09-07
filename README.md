# MyGym V4

Version personnelle complète, conçue pour être installée comme PWA sur iPhone sans coût supplémentaire.

## Remplacer la version actuelle sur GitHub Pages
1. Télécharge et décompresse `MyGym_V3.zip`.
2. Dans ton dépôt GitHub Pages, remplace les anciens fichiers par :
   - index.html
   - manifest.webmanifest
   - sw.js
   - brand-logo.png
   - icon-192.png
   - icon-512.png
3. Commit changes.
4. Attends 1 à 3 minutes.
5. Sur iPhone : supprime l'ancienne icône MyGym, ouvre l'URL GitHub Pages dans Safari, recharge, puis Partager > Sur l'écran d'accueil.

## V3 inclut
- Branding MyGym et splash screen
- Onboarding reprise
- Accueil animé et interactif
- Full Body A/B/C machines
- Fiches exercices détaillées et visuelles
- Historique charges / reps / RPE
- Suggestions simples de progression de charge
- Mode salle blindée + alternatives + déplacer exercice
- Mode Express 25 min / anti-flemme
- Séance plein écran, progression live, volume
- Timer animé, son, notifications de fin de repos, vibration si supportée
- Résumé de séance / ressenti / affluence
- Nutrition calories + protéines
- Favoris / copier hier
- Photo repas + partage iOS vers ChatGPT sans API payante
- Poids, courbe, moyenne glissante, paliers
- Mensurations
- Photos de progression stockées en IndexedDB
- Motivation : XP, niveaux, badges, streaks
- Affluence personnelle On Air Saint-Brice
- Rappels iPhone gratuits via fichier calendrier .ics
- Notifications web quand techniquement disponibles
- Export / import JSON
- Offline via service worker

## Limites iPhone gratuites
- La vibration via navigateur/PWA dépend de WebKit/iOS et n'est pas garantie.
- Les notifications Web Push fiables quand l'application est totalement fermée nécessitent normalement une infrastructure push. Pour rester à 0 €, MyGym V4 génère des rappels Calendrier iPhone avec alertes, plus fiables et gratuits.
- Les données principales sont locales au navigateur. Faire des exports de sauvegarde régulièrement.


## V4 — vidéos directement dans MyGym
La partie séance utilise maintenant des lecteurs YouTube intégrés directement dans les fiches et pendant la séance.
Les démonstrations restent en streaming : une connexion internet est nécessaire pour la vidéo.
Les pages Docteur Fitness servent de référence technique et sont accessibles depuis les fiches exercices.
Les vidéos ne sont pas copiées ni réhébergées dans le dépôt.
