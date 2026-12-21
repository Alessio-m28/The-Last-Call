# PHASE 6.2 — LE CONFORT ET LE SON

Date : 21 décembre 2026. Version : **6.2.0**. Cache : **`tlc-shell-v6-2-0`**.

## 1. Périmètre livré

1. **Son** : onze nappes harmoniques dédiées (une par nuit 1 à 11) avec accord, timbre, filtre, panoramique et variation lente (LFO) propres, dans le moteur différé `src/core/audio-engine-v62.ts` (données `src/core/audio-v62.ts`). Sept sons d'appel enrichis : `pickup_call` (décrocher), `hangup_call` (raccrocher), `dialtone` (tonalité d'attente), `busytone` (tonalité occupée), `crackle` (grésillement), `breath_call` (respiration), `linehiss` (souffle de ligne). Réverbération de pièce par envois depuis les bus voix et effets vers le convolveur existant. Panoramique stéréo des voix par personnage (`StereoPannerNode` dans `blip()`). Réglages séparés **voix / ambiance / effets** avec **sourdine** (`data-audio-slider`, `data-setting="muted"`). Tous les nouveaux sons ont un sous-titre FR/EN (`registerSoundCaptions`, 20 clés).
2. **Téléphone** : `src/v6_2_phone.css` (importé dans `main.ts`) et `src/v6_2_free.css` : **360x640**, **390x844**, **844x390** ; cibles tactiles ≥ 44 px (boutons, onglets, filtres, curseurs, cases), safe areas iPhone (`--safe-t`, `--safe-b`, `--safe-l`, `--safe-r` + `viewport-fit=cover`), `overflow-x: clip` et grilles `minmax(0, 1fr)`, lecture des appels d'une main (texte 1,04–1,06 rem, choix pleine largeur ≥ 48 px, contrôles du lecteur Écoute libre collés en bas avec `position: sticky` et `min-height: calc(100dvh - …)`).
3. **Écoute libre** : `src/core/free-listen.ts` (`tlc.freelisten.v1` par profil) et `src/ui/free-listen.ts` + `src/v6_2_free.css`. Catalogue de **105 appels** sur les 12 nuits (6, 11, 11, 11, 9, 7, 9, 6, 8, 8, 9, 10). Accessible depuis le Dossier (bouton d'en-tête `[data-codex-freelisten]` + encart `[data-codex-freelisten-note]`) et depuis Modes (`[data-menu-freelisten]`). Transcription complète, filtre par nuit, compteur global et progression par nuit, lecteur avec lecture/pause, précédent/suivant, sons d'appel, nappe de la nuit, clavier (Échap, Espace, flèches), hors ligne (chunks et données précachés).
4. **Fluidité** : premier écran mesuré au build (**116 310 octets gzip = 113,58 Ko**, marge 426 octets sous 114 Ko gzip = 116 736 octets ; 336,5 Ko brut). Illustrations de cinématiques paresseuses dans `projection.ts` (`IntersectionObserver`, `data-poster`, `data-poster-loaded`, marge 260 px) et préchargement du seul chapitre suivant dans `cinematic.ts` et `ProjectionPlayer`. Restauration rapide après retour arrière : `main.ts` détecte `pageshow.persisted` et `navigation.type === 'back_forward'`, ajoute `from-bfcache`, `app.ts` ignore le boot et réinitialise l'audio, CSS `.from-bfcache .boot { display: none }`.
5. **Succès et Dossier** : 8 nouveaux succès FR/EN (total **104 succès**), dont 3 liés à l'Écoute libre (`fl_first`, `fl_night`, `fl_all`) et 5 liés au confort audio (`aud_mix`, `aud_mute`, `aud_nappes`, `aud_call_sfx`, `aud_subs`). Complétion 100 % sur 104, profil plafonné à 104, Dossier 169 entrées avec accès direct à l'Écoute libre.

## 2. Fichiers créés / modifiés

- Créés : `src/core/audio-v62.ts`, `src/core/audio-engine-v62.ts`, `src/core/audio-v62-store.ts`, `src/core/free-listen.ts`, `src/ui/free-listen.ts`, `src/v6_2_free.css`, `src/v6_2_phone.css`, `scripts/validate-v62.ts`, `docs/PHASE62.md`.
- Modifiés : `src/core/audio.ts` (moteur différé, panoramique des voix, diagnostic), `src/core/a11y.ts` (`registerSoundCaptions`), `src/ui/menu.ts` (Écoute libre, Dossier, réglages audio, textes v6.2), `src/ui/app.ts` (sous-titres sonores suivis, boot rapide, textes v6.2), `src/ui/projection.ts` et `src/ui/cinematic.ts` (illustrations paresseuses), `src/data/achievements.ts`, `src/core/profile.ts`, `src/data/meta.ts`, `src/main.ts`, `index.html`, `public/sw.js` (correspondance des assets en cache avec `ignoreVary` pour rester hors ligne derrière un serveur qui envoie `Vary: Origin`), `src/core/pwa.ts`, `package.json`, `package-lock.json`, `README.md`, `docs/bible-narrative.md`, les 17 validateurs historiques retokenisés (version, cache, 104 succès, « LE CONFORT ET LE SON »).

## 3. Vérifications

- `npx tsc --noEmit` : succès.
- `npm run build` : succès, **221 fichiers précachés**, 43 SVG de cinématiques + `title-v61.svg` + `ending-v61.svg`.
- `npm run validate` : `validate-data.ts` + `validate-v42.ts` à `validate-v61.ts` + `validate-v62.ts` verts (v62 : 8 groupes de contrôles).
- **Playwright local** : **79 / 79 contrôles OK, 0 erreur JS** (`test-v62.mjs` sur le build local) : Écoute libre (catalogue 105 appels, 13 filtres, progression `tlc.freelisten.v1`, 6 sons d'appel, 5 nappes, 7 succès sur 8 dont `fl_first`, `fl_night`, `aud_mix`, `aud_mute`, `aud_nappes`, `aud_call_sfx`, `aud_subs`), réglages voix/ambiance/effets + sourdine, projection paresseuse (6/43 illustrations au départ, 43/43 après défilement), retour arrière sans boot (≈ 0,5 s), hors ligne après service worker, **360x640, 390x844 et 844x390** (aucun défilement horizontal, cibles ≥ 44 px, safe areas simulées, 6 entrées de menu visibles, lecteur une main), anciennes sauvegardes `tlc.*.v1` intactes.
- **Playwright site déployé** : à compléter.

## 4. Limites non vérifiées

Son à l'oreille, GPU réel (Chromium headless logiciel), téléphone réel et safe areas physiques iPhone, relecture EN par un natif, durée réelle de jeu, rendu regardé à l'œil.
