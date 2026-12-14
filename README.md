# MyGym V5

[Ouvrir MyGym](https://ekin0895.github.io/ekin-gym/) · Application locale, installable et utilisable hors ligne après le premier chargement.

- Full Body A/B/C, démonstrations et conseils V4 conservés. Réglages par exercice, reprise progressive, séance allégée et progression centrée sur le maintien de la force.
- Planning modifiable du lundi au vendredi, reports ponctuels sans sport le week-end.
- Suivi de l’eau, des pas et des minutes de marche saisis manuellement. Aucun accès à Apple Santé.
- Carnet de traitement, prévu pour enregistrer la prescription et les observations, pas pour proposer un dosage. Renseigner ses paramètres dans **Suivi → Wegovy**.
- Calories, protéines et macros détaillées quand elles sont renseignées. Objectifs personnels modifiables dans **Réglages**.
- Poids, tendance et mensurations, sans estimation de la masse musculaire.

## Données et mise à jour

La V5 utilise l’origine, l’identité PWA et la clé locale `myGymV4` de la V4, avec une copie avant migration. Les photos restent dans la même base IndexedDB. L’app ne synchronise ni ne transmet les journaux. Les animations sont dessinées hors ligne. Les vidéos YouTube restent accessibles sur demande avec une connexion. Le partage d’une photo de repas passe uniquement par une action explicite de l’utilisateur, en dehors des journaux locaux.

Utiliser **Réglages → Exporter (avec photos)** pour obtenir un JSON complet. Le fichier n’est pas chiffré. L’import complet remplace les journaux après confirmation, crée une copie locale de l’état précédent et ajoute les photos manquantes sans effacer celles déjà présentes. En cas de retour en arrière, consulter la [procédure de restauration V4](docs/rollback.md).

Sur iPhone, ouvrir l’app habituelle en ligne et la recharger si la V4 reste visible. Ne pas supprimer l’app ou les données du site pour forcer la mise à jour. Pour une première installation, ouvrir le site dans Safari puis utiliser **Sur l’écran d’accueil**.

## Tests reproductibles

Application statique sans build. Pour le test navigateur de migration et de restauration avec des données synthétiques :

```sh
python -m pip install playwright
python -m playwright install chromium webkit
python tests/regression.py
```

Le test couvre la migration et l’original octet pour octet, l’idempotence, les macros, la pesée, l’export et l’import de photos, les réglages existants et la persistance. Le profil iPhone émulé ne remplace pas un test sur iPhone physique.

## Version 5.0.1

Dans **Réglages → Profil local**, colle une ligne au format
`AAAA-MM-JJ|poids de référence|objectif de poids|kcal|protéines` (kg et g).
Vérifie l’aperçu puis applique le profil. Les objectifs déjà définis sont conservés.
La date et la référence ne créent ni pesée ni injection. Les injections se consignent
séparément dans **Suivi → Wegovy**.

Le tableau d’accueil suit la journée locale. Les journées libres restent sans
objectif sportif. Le volume de reprise dépend de la case **Je récupère bien**
dans **Séance → Régler la reprise**. La semaine 3 réintroduit une troisième
série sur le premier exercice principal, la semaine 4 sur les deux premiers,
puis la semaine 5 retrouve le volume initial si la récupération est bonne.

Exécuter aussi `python tests/scenarios.py` pour tester le profil, les séances,
les reports, les journaux et la réouverture après arrêt du serveur.

## Interface 5.2

- L’accueil affiche le jour sélectionné. Un autre jour donne un aperçu du programme. Le bouton + sur la carte Eau ajoute 250 ml.
- Le calendrier en haut de Séance ouvre le planning. La force se trouve dans Progrès, avec le poids et les mesures. Pendant un exercice, toucher le chiffre pour entrer une charge ou un nombre de répétitions. La liste en haut à droite permet de changer de machine et de terminer une séance partielle.
- Pendant le repos, on peut corriger une validation, ajuster la durée ou reprendre directement. À la fin du repos, le premier exercice restant est sélectionné à partir de la position courante.
- Les animations respectent la préférence de réduction des mouvements. Le stockage et les exports conservent le format de la V5.
- Suivi donne accès aux actions du jour. Déplie les historiques pour consulter ou corriger une saisie.
- Dans Nutrition, sélectionne une photo et partage-la avec ChatGPT si ton appareil le permet. Sinon, copie la consigne et joins manuellement la photo dans la conversation. La photo part vers le service choisi lors du partage. MyGym ne conserve aucune photo de repas dans le journal.
- Copie la ligne MYGYM de la réponse, puis utilise **Coller l’estimation**. Vérifie les portions, les huiles et les sauces avant de valider. Seules les valeurs confirmées sont enregistrées. Une photo seule ne permet pas de connaître les quantités exactes.
