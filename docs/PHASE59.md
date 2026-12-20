# PHASE 59 — v5.9 L'ÉMETTEUR

## Livré

- **Nuit 10 « L'émetteur »** : 9 appels (`n10_c01` à `n10_c09`), 8 indices, 2 cinématiques (`n10_intro`, `n10_outro`), choix final `emettre` / `eteindre`, sauvegarde dédiée `tlc.night10.v1` par profil, déverrouillée après la nuit 9 terminée, FR/EN (module `src/data/night10.ts`, cœur `src/core/night10.ts`, UI `src/ui/night10.ts`, styles `src/v5_9_night10.css`, traductions `src/i18n/parts/en-night10.ts`).
- **18e fin cachée `l_emetteur`** : fin secrète distincte, jamais proposée à la finale. Conditions : nuit 10 finie, 8 indices, choix `emettre`, et les 7 identifiants justes `RED_THREAD_TRUE_IDS` présents dans `solved` du Fil rouge (les 3 fausses hypothèses ne comptent pas). Total 18 fins.
- **Mode Nuit blanche** : 10 nuits × 3 questions, 20 s par question, 100 points + 2 par seconde restante + 100 points par nuit franchie, maximum 5 200 points ; une seule vie de fiche (erreur ou délai dépassé = fin de course) ; classement local top 10 dans `tlc.nuitblanche.v1` ; 4 succès `nb_first`, `nb_five`, `nb_ten`, `nb_3000`. Bouton dans le menu principal, module et CSS séparés.
- **Accessibilité** : option explicite « Réduire les effets clignotants » (`reduceFlashing`, classe `reduce-flashing`, règles CSS `animation: none !important` sur néons, scintillements, flashs et cinématiques), en plus de taille de texte, contraste renforcé, dyslexie, sans minutage et réduction des effets. Sous-titres FR/EN des sons importants : 27 libellés par langue, dont cadran, porteuse, ligne coupée, sonnerie lointaine, souffle et clic ; `captionFor()` choisit la langue active ; `Audio.sfx(scene.sfx)` déclenche les sons des cinématiques (nuits 0, 8, 9, 10). Navigation clavier et ARIA conservées et auditées par les tests.
- **Contenu** : 8 nouveaux succès (4 nuit 10, 4 Nuit blanche) soit 80 ; galerie 18 fins ; complétion 18/66/20/21/80 ; Dossier 150 entrées (24 personnages, 23 lieux, 22 appels, 66 indices, 15 bandes) avec 4 personnages et 3 lieux de la nuit 10 ; 40 cinématiques ; 11 nuits.
- **Poids et cache** : version 5.9.0, cache `tlc-shell-v5-9-0` (public/sw.js, src/core/pwa.ts, dist/sw.js), 155 fichiers précachés. Extraction hors premier écran des textes anglais du plan (`src/i18n/app-en.ts`) et des épilogues (`src/data/epilogues.ts`, chargé à l'ouverture d'une fin) ; modules nuit 10, Nuit blanche, nuit 9, Fil rouge, Ligne d'écoute, EN et `app-en` non préchargés par index.html. **Premier écran : 113 873 octets gzip (111,20 Ko)**, plafond 114 Ko gzip = 116 736 octets, marge 2 863 octets (v5.8 : 116 401 octets, 113,67 Ko).
- **Documentation** : README §v5.9, bible narrative §25 (clôture de l'arc sans contredire les 17 fins existantes), ce document, `scripts/validate-v59.ts` câblé dans `npm run validate` à la suite des validateurs historiques (validate-data, v42 à v58) retokénisés vers 5.9.0 / 18 fins / 80 succès / 150 entrées / 40 cinématiques / 11 nuits.

## Vérifications

- `npx tsc --noEmit` : OK.
- `npm run build` : OK, 155 fichiers précachés.
- `npm run validate` : validate-data, v42 à v59 OK.
- Playwright locaux (Chromium headless, serveur local, 2 sessions FR et EN) : **43 / 43 contrôles OK**. Nuit 10 jouée jusqu'à la fin (9 appels, 8/8 indices, 2/2 cinématiques, briefing 21 novembre 2026 22 h 04) avec les 7 hypothèses justes du Fil rouge et le choix « Émettre » → 18e fin `l_emetteur` affichée et enregistrée, 4 succès `n10_*`, message « Fin cachée débloquée : L’émetteur (18 / 18) ». Nuit blanche : 10 nuits franchies (score mesuré 5 142, 30/30 écoutes), 4 succès `nb_*`, entrée au rang 1 du top 10 ; puis erreur volontaire à la 1re écoute → fiche barrée, 0 nuit, score 0, 2e entrée au classement, record précédent conservé. Sous-titres sonores FR « Cadran téléphonique qui tourne » et EN « Rotary phone dial turning » affichés en cinématique. Option « Réduire les effets clignotants » activée (classe `reduce-flashing` + persistance `reduceFlashing`), contraste élevé (`high-contrast`), taille de texte (`text-xl`), Tab clavier, 8 zones `aria-live`, API `__TLC_A11Y__` et zone `#sound-captions` présentes. Interface et contenus Nuit blanche / nuit 10 vérifiés en anglais (accueil, cinématique, briefing, règles). Sauvegardes 1 à 7, nuit 0, nuit 8 et nuit 9 sentinelles identiques avant/après les deux sessions ; 0 erreur JS.
- Vérification du site déployé après push : à consigner après exécution.

## Limites

- Le son n'a pas été vérifié à l'oreille : les tests tournent en headless avec audio coupé ; les sous-titres et déclenchements sont vérifiés par le code et les événements, pas par l'écoute.
- Rendu vérifié en Chromium headless en rendu logiciel uniquement : pas de GPU physique, pas de téléphone réel.
- Traductions anglaises non relues par un locuteur natif.
- Durée réelle de jeu non chronométrée.
