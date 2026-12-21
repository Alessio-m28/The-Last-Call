# Phase 60 — THE LAST CALL v6.0 « LA DERNIÈRE NUIT »

Date : 20 décembre 2026. Version : **6.0.0**. Cache : **`tlc-shell-v6-0-0`** (purge des caches `tlc-shell-*`).

## Livré

1. **Nuit 11 « La dernière nuit »** : `src/data/night11.ts` (contenu bilingue FR/EN), `src/core/night11.ts` (état `tlc.night11.v1` par profil, déverrouillage après nuit 10, conditions des fins), `src/ui/night11.ts` (écran complet, cinématiques, briefing, 10 appels, milieu de nuit, fin à part), `src/v5_9_night11.css`. **10 appels**, **8 indices**, **3 cinématiques** (`n11_intro`, `n11_mid`, `n11_outro`), 3 choix décisifs (émetteur, fil, passé) avec option erronée comptée, choix final `page` / `aube` conditionné par le Fil rouge, `l_emetteur`, la nuit 10 parfaite et l'absence d'erreur. Textes de la nuit 11 ajoutés au dictionnaire EN (`src/i18n/parts/en-night11.ts`).
2. **Deux fins** : 19e fin secrète `la_derniere_nuit` « La dernière nuit » et 20e fin parfaite `aube_claire` « Aube claire » (nuits 10 et 11 réussies sans erreur, trois choix décisifs justes, Fil rouge complet, `l_emetteur` acquis), écran de fin parfaite distinct (classe `n11-ending--perfect`, `[data-n11-perfect-stage]`, rayons, fond `n11-dawn.svg`). Galerie à **20 fins**, complétion **20 / 74 / 20 / 21 / 88 = 100 %**.
3. **Nouvelle partie + — Maîtrise** : `src/data/ngplus.ts`, `src/core/ngplus.ts`, `src/ui/ngplus.ts`, `src/v6_ngplus.css`. **11 nuits** (1 à 11), 3 questions par nuit, **33 questions**, 100 points par bonne réponse + 100 points par nuit parfaite, score maximal **4 400**, maîtrise par nuit et globale, top 10 local, reprise de la course en cours, badges « DÉJÀ ENTENDU », sauvegarde séparée hors ligne **`tlc.ngplus.v1`**, 4 succès. Bouton menu `[data-menu-ngplus]` ; l'ancien écho de fin « Nouvelle partie + » est conservé.
4. **Graphismes et interface** : 4 illustrations vectorielles dans `public/art/scenes/` (`n11-hall.svg`, `n11-studio.svg`, `n11-thread.svg`, `n11-dawn.svg`), éclairage/grain et transitions dans `src/v5_9_night11.css`, menu retravaillé (carte nuit 11, bouton Maîtrise, tagline et pied de page 6.0), Dossier complété, écran de fin à part, respect de `prefers-reduced-motion`, `reduceEffects` et `reduceFlashing`.
5. **Succès et Dossier** : 8 nouveaux succès FR/EN (`n11_derniere_nuit`, `n11_notebook`, `n11_trois_bobines`, `n11_aube`, `ngplus_first`, `ngplus_all`, `ngplus_mastery`, `ngplus_ten`) → **88 succès**. Dossier Bellgrave : **169 entrées** — **26 personnages** (+2), **25 lieux** (+2), **27 appels** (+5), **74 indices** (+8), **17 bandes** (+2) ; découvertes mises à jour dans `src/core/codex.ts`, traduction EN comprise. Bible : section 26 dans `docs/bible-narrative.md`. README : `## Nouveautés v6.0 — LA DERNIÈRE NUIT` (inclut `validate-v58.ts`, `validate-v59.ts`, `validate-v60.ts`).
6. **Version, cache et poids** : `package.json` / `package-lock.json` **6.0.0**, `GAME_VERSION` 6.0.0, `GAME_CODENAME` « LA DERNIÈRE NUIT », `META` à jour (20 fins, 88 succès, 74 indices, 74 appels, 43 cinématiques, 12 nuits, Dossier 169), `public/sw.js` et `src/core/pwa.ts` en **`tlc-shell-v6-0-0`**, `index.html` à jour, **167 fichiers précachés** dans `dist/sw.js` (chunks `night11-*`, `ngplus-*`, `en-content-*`, `app-en-*`, illustrations `n11-*.svg` inclus, aucun préchargé par `index.html`). **Premier écran** (`index-*.js` + `app-*.js` + `profiles-screen-*.js`) : **114 866 octets gzip = 112,17 Ko** (340 360 octets brut), plafond 114 Ko gzip = 116 736 octets, **marge 1 870 octets**.

## Vérifications

- `npx tsc --noEmit` : succès.
- `npm run build` : succès, 167 fichiers précachés.
- `npm run validate` : **16 validateurs verts** (`validate-data.ts` + `validate-v42.ts` à `validate-v60.ts`), dont `validate-v60.ts` : 7 groupes de contrôles (nuit 11, fins et conditions, Nouvelle partie +, succès/Dossier/EN, non-régression/accessibilité, version/cache/docs, premier écran et précache).
Les modes historiques (Nuit blanche, La Boucle, nuit 9, nuit 10) restent inchangés et couverts par les validateurs.
- **Playwright local** (`.cache/pw/test-v60.mjs` sur `http://127.0.0.1:4173/`) : **44 / 44 contrôles OK**, 0 erreur JS sur les 5 sessions.
  - Session A (FR, nuit 11 parfaite) : menu v6.0 et bouton Maîtrise, 12 cartes, carte 11 débloquée, accueil, cinématique d'intro, briefing, 10 appels, cinématique du milieu après 5 appels, outro, option « Tenir l'aube » visible, 20e fin `aube_claire` avec écran parfait dédié et sceau 20/20, galerie `l_emetteur` + `la_derniere_nuit` + `aube_claire`, 4 succès `n11_*`, `tlc.night11.v1` (10 appels, 8 indices, 3 cinématiques, 0 erreur, final `aube`), sauvegardes 1–7, nuit 0, 8, 9, 10 et Fil rouge inchangés.
  - Session B (FR, une erreur à l'appel 3) : 10 appels, 3 cinématiques, option « Tenir l'aube » absente, 19e fin `la_derniere_nuit` seule, pas de succès `n11_aube`, `tlc.night11.v1` à 1 erreur et final `page`, anciennes sauvegardes intactes.
  - Session C (FR, sans `l_emetteur`) : option « Tenir l'aube » absente, 19e fin seule, `aube_claire` absente.
  - Session D (FR, Nouvelle partie +) : règles 11 nuits / 33 écoutes / 100 pts / top 10, 33 réponses justes, score **4 400**, maîtrise **100 %**, 11 nuits, badges déjà entendu (8) et nouveau (25), top 10 à 1 entrée, 4 succès `ngplus_*`, `tlc.ngplus.v1` séparé, reprise de la course après rechargement sur l'écoute 2 avec 100 pts, sauvegardes anciennes intactes.
  - Session E (EN) : menu THE LAST NIGHT / 20 ENDINGS / Mastery, accueil, cinématique et briefing EN, nuit 11 complète jusqu'à `aube_claire` « CLEAR DAWN », écran règles et première écoute de Nouvelle partie + en anglais.
- **Site déployé** (`https://alessio-m28.github.io/The-Last-Call/`, commit `7e3a2fd`) : `sw.js` distant en **`tlc-shell-v6-0-0`** (service worker v6.0), `index.html` en ligne identique octet pour octet au `dist/index.html` du build (3 034 octets, `index-DHpcfppA.js`), service worker actif et page contrôlée, `caches.keys()` = `["tlc-shell-v6-0-0"]` uniquement, illustrations `n11-dawn.svg`, `n11-hall.svg`, `n11-studio.svg`, `n11-thread.svg` précachées, 167 fichiers précachés. **Playwright sur le site déployé : 44 / 44 contrôles OK**, 0 erreur JS sur les 5 sessions (mêmes parcours FR/EN : nuit 11 parfaite → `aube_claire`, 19e fin avec erreur et sans `l_emetteur`, Nouvelle partie + 4 400 pts / 100 % / reprise, anciennes sauvegardes intactes).

## Limites

- Le son n'a pas été vérifié à l'oreille (haut-parleurs réels non écoutés).
- Rendu GPU réel non vérifié : Playwright tourne en headless avec rendu logiciel.
- Pas de test sur téléphone réel (tailles et règles CSS vérifiées, pas l'appareil).
- Traductions EN non relues par un anglophone natif.
- Durée réelle de jeu non chronométrée (durée de la nuit 11 estimée à 25–35 min).
