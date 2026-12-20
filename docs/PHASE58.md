# PHASE 5.8 — LA CHAÎNE DES APPELS

Date : 20 décembre 2026. Version : **5.8.0**. Cache : **`tlc-shell-v5-8-0`** (purge des caches `tlc-shell-*`).

## 1. Périmètre livré

- **Nuit 9 « Le fil »** : contenu bilingue (`src/data/night9.ts`), état et règles (`src/core/night9.ts`, `tlc.night9.v1` par profil), UI (`src/ui/night9.ts`), styles (`src/v5_8_night9.css`), traductions EN (`src/i18n/parts/en-night9.ts`). 8 appels entrants (`n9_c01` à `n9_c08`), 6 indices (`n9_*`), 2 cinématiques (`n9_intro`, `n9_outro`, total **38**), choix final `relier` / `couper`, 17e fin secrète `le_fil`, 4 succès. Déverrouillée après la nuit 8 terminée (`tlc.night8.v1` `finished`), 10 cartes dans le Menu des nuits. Sauvegardes 1–7, nuit 0 et nuit 8 non modifiées.
- **Le Fil rouge** : `src/data/red-thread.ts` (10 hypothèses dont 3 fausses sur 20 indices candidats), `src/core/red-thread.ts` (`tlc.redthread.v1`, `solved[]`, `falseIds[]`, `falseAttempts`, `cooldownUntil`), `src/ui/red-thread.ts`, `src/v5_8_redthread.css`. Onglet `redthread` du Dossier Bellgrave. Hypothèse juste : piste ouverte ; fausse : verrou réel de **15 secondes** (compte à rebours, persistant au rechargement) ; paire inconnue : sans coût ; même fausse paire retentée : sans nouveau coût. Clavier, tactile, `aria-pressed`, `aria-live`.
- **Ligne d'écoute** : `src/data/listen-line.ts` (QCM dérivés des appels et indices des nuits 1 à 9), `src/core/listen-line.ts` (score, bonus, top 10, `tlc.listenline.v1`), `src/ui/listen-line.ts`, `src/v5_8_listenline.css`. Mode autonome depuis le menu principal, chunk séparé précaché. 4 handicaps : `sans_journal`, `sans_sous_titres`, `horloge_reduite` (10 s au lieu de 20 s), `une_seule_chance` (mauvaise réponse ou temps écoulé = échec immédiat sans score). Classement local top 10 plafonné, un succès par handicap réussi.
- **Succès, galerie, complétion, Dossier** : 8 nouveaux succès FR/EN (`n9_operateur`, `n9_notebook`, `n9_reels`, `n9_secret`, `sans_journal`, `sans_sous_titres`, `horloge_reduite`, `une_seule_chance`), total **72 succès** ; galerie **17 fins** ; complétion **17 / 66 / 20 / 21 / 72** ; Dossier Bellgrave à **143 entrées** (20 personnages, 20 lieux, 22 appels, 66 indices, 15 bandes), avec 4 nouveaux personnages et 3 nouveaux lieux de la nuit 9 débloqués par `n9_c01`–`n9_c08`, les indices `n9_*` et la fin `le_fil`, traduits en EN.
- **Version et documentation** : `package.json` / `package-lock.json` 5.8.0, `GAME_VERSION` 5.8.0, `GAME_CODENAME` « LA CHAÎNE DES APPELS », `META` à jour, `public/sw.js` et `src/core/pwa.ts` en `tlc-shell-v5-8-0`, `index.html`, `README.md` §v5.8, `docs/bible-narrative.md` §24, ce document.

## 2. Vérifications exécutées localement

- `npx tsc --noEmit` : succès.
- `npm run build` : succès, **145 fichiers précachés** dans `dist/sw.js` (dont chunks `night9-*`, `red-thread-*`, `listen-line-*`).
- `npm run validate` : validateurs historiques retokénisés + `scripts/validate-v58.ts` (sortie de commande verte).
- **Premier écran** : `index-*.js` + `app-*.js` + `profiles-screen-*.js` = **116 401 octets gzip = 113,67 Ko** (< 114 Ko gzip = 116 736 octets, marge **335 octets**), 345 002 octets brut.
- **Tests navigateur locaux (Chromium headless, serveur local `dist`)** :
  - lot 1 (`.cache/pw/lot1v58.mjs`) : nuit 9 verrouillée sans nuit 8, débloquée avec `tlc.night8.v1` `finished`, 10 cartes, briefing, cinématiques, playthrough « relier » → fin 17 / 17 + 4 succès `n9_*` (6 indices, 8 appels, 2 cinématiques), playthrough « couper » sans fin, FR/EN, 0 erreur JS, sauvegardes 1–7, nuit 0 et nuit 8 sentinelles intactes.
  - lot 2 (`.cache/pw/lot2v58.mjs`) : onglet Fil rouge, 20 indices candidats, sélection au clavier (Tab/Entrée), hypothèse juste `h01` → piste ouverte, hypothèse inconnue sans coût, hypothèse fausse `h08` → verrou 15 s réel (boutons désactivés, `falseAttempts` = 1), persistance du compte à rebours après rechargement du Dossier, déverrouillage après ~15 s, nouvelle hypothèse juste `h02`, hypothèse déjà reliée sans doublon, EN, indices masqués non cliquables sans découverte, 0 erreur JS.
  - lot 3 (`.cache/pw/lot3v58.mjs`) : 9 nuits, 4 handicaps, nuit 9 en `sans_journal` (carnet masqué) puis `sans_sous_titres` (sous-titre masqué, 6 / 6, score 858 pts, rang #1), `horloge_reduite` (limite 10 s, compte à rebours réel 10 → 9 s), `une_seule_chance` (mauvaise réponse → « Ligne coupée », aucun score ajouté), top 10 plafonné avec 10 scores préexistants (nouveau run hors top 10), EN, 0 erreur JS.
  - lot 4 (`.cache/pw/lot4v58.mjs`) : badges menu 143 entrées / 0 / 72 / 0 / 17 / 10 nuits, playthrough nuit 9 → galerie 17 cartes dont `le_fil` vue, Dossier 20 personnages / 20 lieux avec les 7 nouvelles fiches découvertes, 4 succès `n9_*` puis 4 succès Ligne d'écoute (8 / 72), complétion 100 % sur totaux 17/66/20/21/72, fiches et succès EN, 0 erreur JS.

## 3. Vérification du site déployé

Vérifié le 20 décembre 2026 sur https://alessio-m28.github.io/The-Last-Call/ après déploiement du commit `6db6bf5` (Chromium headless, script `.cache/pw/online58.mjs`) :

- `sw.js` distant en `service worker v5.8`, `CACHE = 'tlc-shell-v5-8-0'` ; service worker actif sur le scope du site, page contrôlée, `caches.keys()` = `["tlc-shell-v5-8-0"]` uniquement (ancien cache purgé).
- Menu FR : « LA CHAÎNE DES APPELS — ÉDITION 5.8 », version `5.8.0`, badges 143 entrées / 0 / 72 / 0 / 17 / 10 NUITS, bouton Ligne d'écoute présent.
- Galerie : 17 cartes, carte `le_fil` présente ; 10 cartes dans le Menu des nuits, nuit 9 débloquée par la nuit 8.
- Nuit 9 jouée en entier en mode « relier » : « Fin secrète débloquée : Le fil (17 / 17) », `tlc.endings` = `["le_fil"]`, 4 succès `n9_*`, sauvegarde `tlc.night9.v1` `finished` avec 8 appels, 6 indices et 2 cinématiques, sauvegardes 1–7 et nuit 0 sentinelles inchangées.
- Fil rouge : hypothèse juste `h01` → piste ouverte (classe `is-ok`), hypothèse fausse `h08` → `falseIds` = `["h08"]`, `falseAttempts` = 1, compte à rebours 15 s affiché, bouton de liaison désactivé (classe `is-bad`).
- Ligne d'écoute : nuit 9 en `sans_journal` terminée (carnet masqué, score 296 pts), score enregistré dans `tlc.listenline.v1`, `completed` = `["sans_journal"]`, succès `sans_journal` débloqué.
- Hors ligne : rechargement complet avec le contexte réseau coupé → écran des profils, menu et service worker contrôleur opérationnels.
- EN : « THE CHAIN OF CALLS — EDITION 5.8 », pied de menu anglais, Ligne d'écoute et Menu des nuits en anglais, galerie 17 cartes ; 0 erreur JS.

## 4. Limites et non vérifié

- Le son à l'oreille (tests Chromium avec audio coupé).
- Le rendu sur GPU physique et sur téléphone réel (Chromium headless logiciel uniquement).
- La durée réelle de la nuit 9 (20 à 30 min) : estimation, non chronométrée sur joueurs.
- La relecture des traductions anglaises par un locuteur natif.
