# Phase 61 — v6.1 L'ÉDITION DÉFINITIVE

Date : 21 décembre 2026. Version : **6.1.0**. Cache : **`tlc-shell-v6-1-0`** (purge des caches `tlc-shell-*`).

## 1. Graphismes

- **43 illustrations vectorielles** de cinématiques : `public/art/scenes/cine-<id>.svg`, une par cinématique, **16 motifs** de composition, **230 scènes** couvertes (aucune scène sans image), SVG valides, **0 raster**, **0 base64**, 43 fichiers uniques. Les scènes de la nuit 11 qui portent déjà `n11-*.svg` les conservent ; les 40 autres cinématiques utilisent `cine-<id>.svg`.
- **Écran de titre** et **écran de fin** redessinés : `title-v61.svg`, `ending-v61.svg`.
- **Ambiance par nuit** : 12 jeux de variables CSS `.cine[data-cine-night="0..11"]` (lumière, lavis chaud/froid), grain, poussière du menu (18 particules), pluie, néons ; transition d'entrée `cineArtIn` (0,9 s) sur les illustrations.
- **Fonds du Dossier et du carnet** retravaillés : papier ligné, vignettes, bordures, encadré interne.

## 2. Interface

- **Menu principal en 6 entrées** : Jouer, Continuer, Galerie, Dossier, Modes, Réglages (`data-menu-main`).
- **Page Modes** : Cauchemar, Nuit blanche, Nouvelle partie + — Maîtrise, Ligne d'écoute, La Boucle, Menu des nuits, Nuit 7 secrète (si débloquée), Archives, Salle de projection, Mode écoute, Sauvegardes, Succès & carrière, Guide, Histoire, Crédits. Tous les boutons historiques `data-menu-*` sont conservés.
- **Lecture des appels** : largeur 68–72 caractères, interlignes 1,68–1,74, marges élargies ; **trois tailles de police** appliquées aussi aux appels, au carnet et aux dialogues (mesures navigateur : 19,84 px / 23,04 px / 30,66 px pour `.n0-text` en Normal / Grand / Très grand).
- **Animations discrètes** : `prefers-reduced-motion`, `reduce-motion`, `reduce-effects`, `reduce-flashing` coupent poussière, transitions et lavis ; réglage « Réduire les effets » vérifié en navigateur (classe `reduce-effects` posée puis retirée).

## 3. Mode Cauchemar

- **11 nuits × 3 écoutes = 33 écoutes** déterministes et uniques (dont 3 écoutes inédites pour la nuit 11), **une seule vie**.
- **Indices retirés des fiches** : extrait seul, aucun titre d'appel, aucun sous-titre d'aide, aucune explication avant la réponse (seul le verdict est donné, sauf handicap « sans explication »).
- **4 handicaps** tirés au hasard à chaque nuit sans répétition immédiate : `sans_journal`, `horloge_reduite` (10 s au lieu de 20 s), `sans_explication`, `sans_renfort` (pas de bonus de nuit).
- **Barème** : 100 points par bonne réponse + 2 points par seconde restante + 100 points de bonus par nuit (sauf sans renfort), maximum **5 720 points**.
- **Top 10 local hors ligne** dans `tlc.cauchemar.v1` ; 4 succès dédiés (`cg_first`, `cg_five`, `cg_eleven`, `cg_3000`) ; ambiances `nappe_cauchemar` et `nightmare`.

## 4. Succès et consultation

- **96 succès** (8 nouveaux) : 4 Cauchemar + 4 secrets liés aux fins (`secret_dix_fins`, `secret_quinze_fins`, `secret_fins_ines`, `secret_couronne`). Complétion 100 % (20 fins / 74 indices / 20 documents / 21 anomalies / 96 succès).
- **Galerie filtrable par nuit** : 20 fins, filtres Toutes / Nuit 0 / 6 / 7 / 8 / 9 / 10 / 11, compteur, accès Succès & projection.
- **Dossier** : 169 entrées ; recherche fine sans accents ni casse, plusieurs mots = tous requis, filtres `nuit:11` et `secret`, compteur, bouton Effacer ; les entrées non découvertes ne sont pas exposées par les filtres.

## 5. Audio

- **11 nappes distinctes** (nuits 1 à 11, `NIGHT_AUDIO_COUNT = 11`), ambiances `cauchemar` et `aube`, sons `nightmare` et `dawn`, sous-titres FR/EN des 4 nouveaux sons (`nappe_cauchemar`, `nappe_aube`, `nightmare`, `dawn`).
- Fin parfaite « Aube claire » : `Audio.ambience_('aube')` + `Audio.sfx('dawn')`.

## 6. Technique et poids

- `package.json` / `package-lock.json` **6.1.0**, `GAME_VERSION` 6.1.0, `GAME_CODENAME` « L'ÉDITION DÉFINITIVE », `META` à jour (20 fins, 96 succès, 169 entrées), `public/sw.js` et `src/core/pwa.ts` en **`tlc-shell-v6-1-0`**.
- **Premier écran** (`index-*.js` + `app-*.js` + `profiles-screen-*.js`) : **115 755 octets gzip = 113,04 Ko** (335,0 Ko brut), plafond 114 Ko gzip = 116 736 octets, **marge 981 octets**.
- **216 fichiers précachés** dans `dist/sw.js` (43 `cine-*.svg` + `n11-*.svg`, `title-v61.svg`, `ending-v61.svg`, chunk `cauchemar-*` JS + CSS inclus).
- **Validateurs** : `validate-data.ts`, `validate-v42.ts` à `validate-v60.ts` (16 historiques retokenisés) et `validate-v61.ts` (9 groupes) **tous verts** ; `npx tsc --noEmit` et `npm run build` verts.
- **Playwright local** (`http://127.0.0.1:4173/`) : **32 / 32 contrôles OK**, 0 erreur JS sur la session — menu 6 entrées, page Modes, projection 43 bobines (42 SVG distincts dont 40 nouveaux, tous lus et valides), lecteur de projection avec `cine-prologue_2011.svg` en nuit 0, Galerie filtres 0/6/7/11/toutes, Dossier (accents, ET, `nuit:11`, Effacer), 3 tailles de police, reduce effects, Cauchemar 33/33 jusqu'à la victoire (score 5 208, rang #1, 4 succès, top 10), défaite en nuit 1, sauvegardes `tlc.*.v1` sentinelles intactes, FR/EN, service worker `tlc-shell-v6-1-0` avec 216 fichiers précachés (43 `cine-*.svg` + titre/fin).
- **Playwright site déployé** (`https://alessio-m28.github.io/The-Last-Call/`, commit `0d880ee`) : **32 / 32 contrôles OK**, 0 erreur JS ; smoke modes historiques **17 / 17 OK** (Cauchemar, Nuit blanche, Ligne d'écoute, Nouvelle partie + — Maîtrise, La Boucle, Archives, Menu des nuits 0–11, Succès & carrière 96, Mode écoute, Sauvegardes, Guide, Histoire, Crédits v6.1, sous-titres/accessibilité FR/EN, sauvegarde sentinelle intacte).

## 7. Limites

Son non vérifié à l'oreille, GPU réel non testé (Chromium headless logiciel), pas de téléphone réel, relecture anglaise par un natif non faite, durée réelle de jeu non chronométrée, rendu non regardé à l'œil (pas de revue visuelle humaine).


## 8. Site déployé

- `https://alessio-m28.github.io/The-Last-Call/sw.js` en **`tlc-shell-v6-1-0`** (service worker v6.1) ; `index.html` en ligne identique octet pour octet au `dist/index.html` du build (empreinte SHA-256 `20e47251932d…`).
- Service worker actif et page contrôlée dans Chromium : `caches.keys()` = `["tlc-shell-v6-1-0"]` uniquement, **216 fichiers précachés**, `title-v61.svg`, `ending-v61.svg` et les **43 `cine-*.svg`** présents dans le cache.
- Playwright déployé : **32 / 32 contrôles OK** (dont Cauchemar 33/33, score 5 072, rang #1, 4 succès `cg_*`, top 10 local, défaite nuit 1, 0 erreur JS) ; smoke modes historiques **17 / 17 OK**.
