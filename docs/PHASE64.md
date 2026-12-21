# Phase 64 — LE PLATEAU D'ENQUÊTE (v6.4.0)

Rapport de livraison — mesures locales vérifiées, puis mesures du site déployé.

## Ce qui change

- **Le plateau d'enquête refondu** : tableau de liège zoomable (0,6× à 1,8×) et déplaçable, ficelle visible entre indices, 5 thèmes, disposition par profil dans `tlc.plateau.v1`, réinitialisation, clavier, tactile et hors ligne.
- **Mode Doute** : chaque indice a une fiabilité faible, moyen ou solide ; 2 indices faux (`n13_faux_relais`, `n13_voix_poste15`) ; une déduction fragile ne donne pas d'étoile, affiche une conséquence narrative (dialogue modifié), perd la piste, puis peut être corrigée en cours de nuit. Les badges annoncent les indices fragiles sans révéler lesquels sont faux.
- **Nuit 13 « La relève »** : 6 appels, 6 indices, 2 lieux (poste 15, quai de la relève), piste appuyée sur les indices cachés de la Deuxième écoute, sauvegarde `tlc.night13.v1`.
- **Fins 23 et 24** : 23e « La relève » (`relais_tenu`), 24e « Le fil réparé » (`fil_repare`, seule fin accessible si une déduction fausse a été corrigée en cours de nuit). La galerie compte 24 fins.
- **Succès et Dossier** : 120 succès (8 nouveaux), Dossier 190 entrées, 26 hypothèses, 83 indices, 80 appels (74 + 6), 105 couches de la Deuxième écoute conservées.
- **Version** : 6.4.0, cache `tlc-shell-v6-4-0`, `scripts/validate-v64.ts` câblé dans `npm run validate`.

## Vérifications locales

- `npx tsc --noEmit` : vert.
- `npm run build` : vert, 230 fichiers précachés, 43 SVG, cache `tlc-shell-v6-4-0`.
- `npm run validate` : vert, tous les validateurs historiques (v42 à v63) et `validate-v64` (8 groupes) OK.
- Premier écran : 113 076 octets gzip (110,43 Ko gzip, 327,4 Ko brut), soit 3 660 octets sous la limite de 114 Ko gzip (116 736 octets).
- Playwright local : 47 / 47 tests v6.4 OK (plateau, zoom, thème, ficelle, disposition, clavier, souris, tactile, doute, nuit 13, fins 23/24, Dossier, galerie, persistance, 360×640), 0 erreur JS.
- Smoke local : 20 / 20 OK, 0 erreur JS.
- Hors ligne local : 5 / 5 OK (service worker, rechargement hors ligne, plateau et nuit 13 depuis le cache, sentinelle intacte), 0 erreur JS.
- 6 captures dans `docs/captures-v6.4/` : menu, plateau zoomé + doute, doute corrigé, nuit 13 piste perdue, fin 24, mobile 360 plateau.

## Vérifications sur le site déployé

- Déploiement GitHub Pages (commit `507cf3b`, `main`) : `sw.js` distant en cache `tlc-shell-v6-4-0`, **230 entrées précachées**, SHA-256 tronqué identique au build local pour `sw.js` (`112858217d090268`) et `index.html` (`4b7ee6e41e6e398d`).
- Playwright site déployé (`https://alessio-m28.github.io/The-Last-Call/`) : **47 / 47 contrôles OK**, 0 échec, **0 erreur JS** (plateau zoomable/déplaçable, ficelle, thèmes, disposition `tlc.plateau.v1`, clavier, souris, tactile, doute + correction, nuit 13 avec et sans indices cachés, fins 23 et 24, Dossier 190, galerie 24 fins, persistance, 360×640, sauvegardes `tlc.*.v1` intactes).
- Smoke site déployé : **20 / 20 OK**, 0 erreur JS (sauvegarde sentinelle intacte, 12 nuits + nuit 13 verrouillée, Dossier 190, 120 succès, modes, réglages, crédits v6.4).
- Hors ligne site déployé : **5 / 5 OK** (service worker `tlc-shell-v6-4-0`, 230 entrées, rechargement hors ligne, plateau et nuit 13 chargés depuis le cache, sentinelle intacte), 0 erreur JS.

## Limites non vérifiées

Son à l'oreille, GPU réel (Chromium headless logiciel), téléphone réel et safe areas physiques, relecture EN par un natif, durée réelle de jeu, rendu regardé à l'œil.
