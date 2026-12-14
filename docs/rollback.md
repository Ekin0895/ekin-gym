# Restaurer MyGym V4 sans effacer l’appareil

La branche [backup/v4-before-v5](https://github.com/Ekin0895/ekin-gym/tree/backup/v4-before-v5) fige le code V4 au commit [`2a67a4cf03dc8ca7f58730a6ca2a88e45027a531`](https://github.com/Ekin0895/ekin-gym/commit/2a67a4cf03dc8ca7f58730a6ca2a88e45027a531). Elle ne contient pas les données personnelles de l’appareil.

## Avant de revenir en V4

1. Sur l’appareil et dans le navigateur ou la PWA utilisés au quotidien, exporte le JSON complet V5 (avec les photos) et le JSON compatible V4 depuis les réglages. Conserve les fichiers dans un emplacement privé : le JSON n’est pas chiffré.
2. Ferme les autres onglets MyGym avant le changement de version. N’efface ni les données du site, ni l’app installée. Les données principales restent sous `myGymV4` et les photos de progression dans IndexedDB sur le même site. La V4 peut relire les champs qu’elle connaît ; elle n’affichera pas le carnet V5.
3. Ne restaure pas systématiquement la copie d’avant migration : `myGymV4:pre-v5` est une photographie ancienne. La remplacer dans le stockage courant ferait perdre de la vue principale les modifications intervenues depuis, sauf si elles ont été conservées par export. Remets une copie ancienne uniquement pour récupérer un état endommagé, et seulement après sauvegarde de l’état courant.

## Remettre le code V4 en production

Conserver la même URL, le même chemin et le même identifiant PWA.

Crée une branche de restauration à partir de `main` ; ne déplace ni `main` ni la branche de sauvegarde avec un force-push. Dans une copie de travail propre :

```sh
git fetch origin
git switch -c rollback/mygym-v4 origin/main
git show HEAD:sw.js > /tmp/mygym-cache-worker.js
git restore --source=2a67a4cf03dc8ca7f58730a6ca2a88e45027a531 --staged --worktree -- .
```

En gardant le corps du service worker V5, crée un `sw.js` de restauration pour ne pas ressusciter le cache V4 historique : copie `/tmp/mygym-cache-worker.js` vers `sw.js`, donne à `REVISION` une valeur **nouvelle et unique** (par exemple `v4-rollback-1`), mets `SHELL_MARKER` à `null` pour ce HTML V4, puis retire **tous** les fichiers `v5-*.js`, `v5*.css`, `motion.js`, `motion.css`, `studio.js`, `studio.css` et `demonstrations.js` du tableau `CORE`. Vérifie que le tableau contient uniquement `index.html`, `manifest.webmanifest`, le logo et les icônes qui sont présents dans la V4. Conserve la suppression des anciennes révisions de cache MyGym. Le changement de révision concerne le cache des fichiers de l’app, pas le stockage des données.

```sh
node --check sw.js
git add sw.js
git diff --cached --stat
git commit -m "Restore MyGym V4 with a fresh app cache"
git push -u origin rollback/mygym-v4
```

Ouvre une pull request vers `main`, vérifie son contenu et fusionne-la pour relancer GitHub Pages. Sur l’appareil reconnecté, ouvre MyGym, puis rouvre ou actualise l’app après l’installation du nouveau service worker. Si le premier affichage est encore en V5, ferme l’app, rouvre-la en ligne et actualise de nouveau, **sans effacer le stockage**. Vérifie que les séances, aliments et mesures sont toujours présents avant de tester le mode avion.

Si le stockage local est perdu, le JSON compatible V4 permet de récupérer les données principales depuis **Réglages → Importer**. Le JSON complet V5 (photos incluses) doit être importé via la V5 ; la V4 ne sait pas restaurer des photos à partir de son import historique. Conserve donc le JSON V5 même après le retour à l’ancien code.
