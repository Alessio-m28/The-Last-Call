# PHASE 5.7 — LE DERNIER OPÉRATEUR

Date : 20 décembre 2026. Version : **5.7.0**. Cache : **`tlc-shell-v5-7-0`** (purge des caches `tlc-shell-*`).

## 1. Périmètre livré

- **Appels sortants** : 6 numéros (`src/data/outgoing.ts`), logique et stockage `tlc.outgoing.v1` par profil (`src/core/outgoing.ts`), UI Dossier (`src/ui/outgoing.ts`) et HUD en jeu (`src/ui/outgoing-game.ts`), styles `src/v5_7_outgoing.css`. 2 indices (`out_ines_pause`, `out_helene_depot`, total **66 indices**), 2 pistes fermées, 2 événements, coût de 4 à 9 minutes sur l’horloge, journal plafonné à 60 entrées, succès `out_first` / `out_all`.
- **Nuit 8 « Le dernier opérateur »** : contenu bilingue (`src/data/night8.ts`), état et règles (`src/core/night8.ts`, `tlc.night8.v1` par profil), UI (`src/ui/night8.ts`), styles (`src/v5_7_night8.css`), traductions EN (`src/i18n/parts/en-night8.ts`). 8 appels, 6 indices, 2 cinématiques (total **36**), choix final rester/partir, 4 succès, 16e fin secrète `dernier_operateur`.
- **Mode Archives** : `src/core/call-archives.ts` (`tlc.archives.v1` par profil), `src/ui/archives.ts`, `src/v5_7_archives.css`. Réécoute des appels entendus (sauvegardes, nuit 0, nuit 8, appels manqués), sous-titres, lecture/pause, précédent/suivant, pas de 2,6 s, annotation 280 caractères, saut au Dossier, succès `arc_first` / `arc_all`.
- **Succès, galerie, complétion, Dossier** : 8 nouveaux succès FR/EN (total **64**), galerie **16 fins**, complétion **16 / 66 / 20 / 21 / 64**, Dossier Bellgrave à **136 entrées** (16 personnages, 17 lieux, 22 appels, 66 indices, 15 bandes) avec 4 nouveaux personnages et 3 nouveaux lieux.
- **Version et documentation** : `package.json` / `package-lock.json` 5.7.0, `GAME_VERSION` 5.7.0, `GAME_CODENAME` « LE DERNIER OPÉRATEUR », `META` à jour, `public/sw.js` et `src/core/pwa.ts` en `tlc-shell-v5-7-0`, `index.html`, `README.md` §v5.7, `docs/bible-narrative.md` §23, ce document.

## 2. Vérifications exécutées

- `npx tsc --noEmit` : succès.
- `npm run build` : succès, **137 fichiers précachés** dans `dist/sw.js`.
- `npm run validate` : validateurs historiques retokénisés + `scripts/validate-v57.ts` (voir sortie de commande).
- **Premier écran** : `index-*.js` + `app-*.js` + `profiles-screen-*.js` = **115 910 octets gzip = 113,19 Ko** (< 114 Ko gzip = 116 736 octets, marge 826 octets). Chunks nuit 8, archives et sortants séparés et précachés.
- **Tests navigateur locaux (Chromium headless)** :
  - lot 1 (`.cache/pw/lot1v57.mjs`) : 6 cartes sortantes, déverrouillages, clavier Enter/Esc, sortie indice `out_ines_pause`, journal, succès `out_first`, rappel sans effet, horloge en jeu 0 → 4 → 10 min, drapeau `track_closed:commissariat_2011`, 0 erreur JS, sauvegardes sentinelles intactes, `tlc.outgoing.v1`.
  - lot 2 (`.cache/pw/lot2v57.mjs`) : nuit 8 verrouillée sans nuit 7, débloquée avec nuits 1–7, 9 cartes, briefing 4 lignes, cinématique d’intro, appel `n8_c01`, reprise, playthrough « rester » → fin 16 / 16, 4 succès, galerie 16 fins, playthrough « partir » sans fin, FR/EN, 0 erreur JS, sauvegardes 1–7 et nuit 0 intactes.
  - lot 3 (`.cache/pw/lot3v57.mjs`) : 4 appels entendus (nuit 0, nuit 1, nuit 8), sous-titres 22 lignes, lecture auto, clavier, annotation enregistrée dans `tlc.archives.v1`, succès `arc_first`, saut au Dossier sur l’indice `mme_fontaine_chat`, retour aux archives avec annotation visible, FR/EN, 0 erreur JS, sauvegardes intactes.
  - lot 4 (`.cache/pw/lot4v57.mjs`) : menu 5 / 64 succès, Dossier 136 entrées (16 personnages / 17 lieux), nouveaux personnages et lieux débloqués par les données de test, 64 cartes de succès, EN, 0 erreur JS.
- **Site déployé** : vérification après déploiement GitHub Pages (service worker `tlc-shell-v5-7-0`, cache unique, 16 fins, nuit 8 jouable, appel sortant, archives, hors ligne, 0 erreur JS) — voir rapport de livraison.

## 3. Limites et non vérifié

- Le son à l’oreille (tests Chromium avec audio coupé).
- Le rendu sur GPU physique et sur téléphone réel (Chromium headless logiciel uniquement).
- La durée réelle de la nuit 8 (20 à 30 min) : estimation, non chronométrée sur joueurs.
- La relecture des traductions anglaises par un locuteur natif.
