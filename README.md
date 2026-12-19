# THE LAST CALL

Jeu d'horreur psychologique 3D à la première personne en six nuits. Vous êtes opérateur 911 de nuit au centre 911 de Bellgrave. Vous remplacez quelqu'un qui n'est jamais parti.

**Nightmare Cut v4.4 — LA PRÉSENCE** : la silhouette devient une vraie menace qui circule dans le bâtiment. Chaque nuit, elle suit une **ronde déterministe** de 5 pas (mêmes pièces, mêmes instants à chaque partie) et laisse derrière elle un signe lisible : **traces mouillées**, **froid de cave**, **lumière éteinte** ou **pas qui s'éloignent**. Un **plan de présence** dans le HUD montre les pièces, la position du joueur, la silhouette et les signes non lus ; son arrivée déclenche une apparition brève à l'écran et un effet dans la pièce (lampes qui tombent, lumière froide, traces au sol, secousse). **Conséquences réelles** : un signe ignoré ou une confrontation non préparée augmente l'**emprise** (0 à 4) et déclenche en cycle une perte de sang-froid (+6/+10), un **document qui disparaît**, un **appel dégradé** (bannière + grésillement), un **indice manquant** ou un **appel perdu** (la ligne ne sonnera plus). À l'inverse, lire 2 signes dans une nuit apporte le **soutien d'Inès** (+1 relation) et l'accès à la **trace froide du couloir** (indice `veilleuse_nom`, 3 signes lus dans la semaine donnent `ronde_silhouette`) ; 4 signes lus, la trace examinée et une emprise < 4 débloquent la fin cachée. La **peur progressive** ajoute un palier visible **CALME / TENDU / PANIQUE** (nuits 1–2 / 3–4 / 5–6, ou plus tôt selon l'emprise) qui change la vignette, le grain, le plancher sonore (tension + cœur) et accélère la frappe (×1 / ×1,12 / ×1,26) sans jamais bloquer. **Deux nouvelles fins** : `taken` (« ELLE A PRIS LE POSTE », mauvaise fin à 4 d'emprise) et `vigil` (« LA RONDE », fin cachée) ; les 5 fins historiques restent intactes. 42 indices (+2 optionnels), 37 objets examinables (+1), 7 fins, 46 appels inchangés, sauvegardes v4.3 chargées.

**Nightmare Cut v4.3 — LE MONDE VIVANT** : le centre 911 de Bellgrave s'agrandit. Trois nouvelles pièces accessibles entre deux appels — le **vestiaire des opérateurs** (casier 04 de Voss, boîte aux lettres interne), le **palier de l'ascenseur** (cabine bouclée sur le niveau −2, baie vitrée, carnet d'entretien) et la **réserve du sous-sol** (magnétoscope encore sous tension, cassette 11-44-08, classeurs de l'ancien central). Neuf nouveaux objets à examiner, ouvrir, lire ou emporter (tiroir du bureau, casiers, classeurs, post-it, magnétoscope, boîte aux lettres…) avec rotation des objets déjà inspectés (14 objets, 19 faces) et 4 objets emportables. La vie du bâtiment est déterministe par nuit : 4 à 5 événements par nuit (porte qui claque, post-it apparu, lumière qui s'allume seule, téléphone interne qui sonne pour rien), jamais à moins de 48 s d'intervalle, avec effets sur la tension et les sons existants. Un **journal de nuit** discret récapitule appels traités, indices, objets trouvés, documents et ce qui a échappé. 5 nouveaux indices (40 au total), 3 nouveaux documents (18), 1 nouvelle bande (15) ; les 46 appels, 35 indices historiques, 5 fins et les sauvegardes v4.2 restent intacts.

**Nightmare Cut v4.2 — SON + FINITIONS + JOUEUR NEUF** : tout l'audio est synthétisé en WebAudio (aucun fichier audio) avec une ambiance propre à chaque nuit, quatre sonneries 911, bruit de ligne, blips vocaux, bips console, pas par surface, porte/tiroir retravaillés, stinger de peur et cœur lié à l'approche de la silhouette. Deux vraies boucles musicales composées (menu et tension), bus musique / effets / ambiance / voix réglables, coupure globale et option « Audio réduit » pour mobile. Côté finitions : vibrations téléphone si l'API existe, sauvegarde/reprise renforcée (miroir local immédiat + flush à la fermeture), écran de chargement soigné, aide contextuelle au premier usage, lisibilité mobile du carnet et des fiches, guide du poste 04 et mode « nouveau joueur ». Gouvernorat de performance avec profil mobile, modes Performante et Réduire les animations conservés.

**Nightmare Cut v4.1 — L'HISTOIRE** : six nouveaux appels 911 (un par nuit), huit nouveaux indices, cinq recoupements conditionnels, deux cinématiques sur le passé de Léo et SUTURE, quatre scènes de personnages et des épilogues qui changent selon les appels et les choix. Toutes les fins, la fin secrète, les sauvegardes et les compteurs restent compatibles avec la v4.0.

**Nightmare Cut v4.0 — graphismes & interface** : le monde 3D en WebGL 2 maison reçoit un éclairage retravaillé (plafonnier du poste, néons du couloir, suspensions de la salle, lueur froide des fenêtres, lampe torche), du post-traitement léger (flou de champ, grain, vignette, aberration chromatique liée à la peur) et une ambiance propre à chaque nuit : couleur, brouillard, intensité, lampes mortes et détails qui se dégradent. Les matériaux procéduraux se multiplient (béton, carrelage, bois de bureau, écran du central, affiches). Toute l'interface est refaite avec une police d'affichage serif, une police de lecture système, des animations sobres et une mise en page propre sur mobile : menu, paramètres, pause, console 911, carnet, fiches, cinématiques, cartes de nuit, prologue et fins.

- **Techno** : TypeScript, moteur 3D WebGL 2 maison (aucune bibliothèque 3D), DOM/CSS (interface, dialogues, ordinateur), Vite.
- **Plateformes** : navigateurs de bureau et mobiles avec WebGL 2 (clavier/souris, manette, tactile).
- **Sauvegardes** : IndexedDB, avec miroir localStorage écrit immédiatement et flush à la fermeture de l'onglet. 1 sauvegarde automatique + 3 emplacements manuels. Les sauvegardes restent dans le navigateur et ne se synchronisent pas entre appareils. Le format des sauvegardes ne change pas ; les anciennes sauvegardes restent lisibles.
- **PWA** : installable depuis le navigateur. Ce n'est pas une application native ; le jeu s'installe et fonctionne hors ligne après un premier chargement complet.
- **Contenu** : prologue jouable, six nuits, sept fins (dont deux secrètes et une mauvaise), 46 appels, 24 cinématiques, 42 indices, 15 recoupements, 17 conversations, 8 vérités et 16 succès locaux ; 12 pièces explorables, 37 objets examinables (14 rotatifs, 4 emportables), 18 documents et 15 bandes.
- **Avertissement** : le jeu contient du deuil, de la détresse psychologique et de la violence graphique fictive (incendie, corps, sang). Le réglage **Gore et effets sanglants** réduit les effets visuels ; l'histoire ne change pas.

## Lancer le jeu

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run validate   # données + progression complète, audio/options/sauvegardes v4.2, monde vivant v4.3, présence v4.4
npm run build      # dist/
npm run preview    # http://localhost:4173
```

## Commandes

- **Clavier et souris** : ZQSD ou WASD pour marcher (claviers AZERTY, QWERTY et QWERTZ : sur QWERTZ, **Z** avance et **Q** va à gauche ; **W**, **A**, **S**, **D** marchent aussi), **Maj** pour courir, **Ctrl** ou **C** pour s'accroupir, souris pour regarder, **E**, **Entrée** ou clic pour interagir, **F** pour la lampe torche, **Échap** pour la pause. Un clic dans la vue capture la souris ; si la capture est refusée, glissez la souris pour regarder.
- **Manette** : stick gauche pour marcher, stick droit pour regarder, A pour interagir, X pour la lampe, B pour la pause.
- **Mobile** : moitié gauche de l'écran pour marcher (joystick), glisser à droite pour regarder, boutons à l'écran pour interagir, courir et allumer la lampe. Le jeu se joue en paysage ou en portrait.

## Nouveautés v4.4 — LA PRÉSENCE

- **Silhouette active et déterministe** : 6 routes fixes de 6 pièces (5 pas par nuit), premier pas entre 24 et 32 s de jeu, écart minimal de 48 s entre deux pas, fin de ronde avant ~5 min. Aucun hasard : `presenceSchedule(nuit)` génère les mêmes instants, les mêmes pièces et les mêmes signes à chaque partie. Chaque pas quitte une pièce (où un signe apparaît) pour entrer dans la suivante.
- **Quatre signes lisibles** : `trace` (traces mouillées au sol + main), `cold` (froid de cave : lumière bleue glacée, buée et main sur le mur), `light` (lumière éteinte : plafonniers à 35 %, scintillement accru) et `sound` (pas qui s'éloignent : secousse, porte, son `door`). Les signes sont visibles en 3D dans la pièce, listés dans le **plan de présence** du HUD (T/F/L/S, grisés une fois lus) et lisibles en entrant dans la pièce : toast, texte complet, -2 tension et trace dans le journal de nuit.
- **Lire et anticiper** : le plan montre la silhouette (`data-sil-room`), la pièce du joueur, les signes non lus et l'emprise n/4. Chaque pas déclenche une phrase d'ambiance (« Le plan a bougé »), un cue visuel et l'apparition DOM non bloquante de la silhouette (`art/v3-entity.jpg`, 2,1 s).
- **Conséquences réelles** :
  - **Signe ignoré** (non lu avant le pas suivant) : emprise +1, tension +6, et conséquence cyclique `doc` (document supprimé des archives et illisible) → `degrade` (appel suivant dégradé : bannière « LIGNE DÉGRADÉE » + grésillement) → `clue` (indice optionnel non requis perdu, définitivement bloqué) → `lost` (appel suivant perdu : ne sonne plus, la nuit continue).
  - **Confrontation** (joueur dans la pièce où elle arrive, ou elle arrive dans la pièce du joueur) : sans compréhension, emprise +1, tension +10 et appel suivant dégradé ; avec compréhension, elle vous reconnaît (`presence_observed`, `veilleuse_nom`, tension -4).
  - **Récompenses** : 2 signes lus dans une nuit = `presence_comprise`, +1 Inès et accès au hotspot `couloir_veilleuse` (`trace_veilleuse` → indice `veilleuse_nom`, `presence_observed`, tension -2) ; 3 signes lus dans la semaine = indice `ronde_silhouette` ; 4 signes lus + trace examinée + emprise < 4 = fin cachée `vigil`.
- **Peur progressive** : paliers `calme` (nuits 1–2), `tendu` (3–4), `panique` (5–6), relevés plus tôt par l'emprise (≥ 2 → tendu, ≥ 4 → panique). Chip HUD « PEUR · CALME/TENDU/PANIQUE », vignette et grain renforcés (`.fx.fear-tendu`, `.fx.fear-panique`), plancher de tension audio (0,12 / 0,34 / 0,58) + cœur, vitesse de frappe ×1 / ×1,12 / ×1,26 appliquée aux dialogues, cinématiques, prologue et rythme des répliques téléphoniques. Jamais bloquant.
- **Deux nouvelles fins** (après les 5 historiques, ordre inchangé) : `taken` — « ELLE A PRIS LE POSTE » (mauvaise fin, emprise ≥ 4) et `vigil` — « LA RONDE » (fin cachée, comprise sans la fuir). Nouvelles clés d'épilogues `AFTER` et variante `SUTURE_VARIANT` (veilleuse / ronde). Menu, écran de fin et crédits comptent dynamiquement 7 fins.
- **Contenu** : +2 indices optionnels (`ronde_silhouette`, `veilleuse_nom`, 42 au total), +1 objet examinable (`trace_veilleuse`, 37 au total), +1 hotspot conditionnel (`couloir_veilleuse`). 46 appels, 18 documents, 15 bandes, 12 pièces et 5 fins historiques inchangés.
- **Ne rien casser** : format de sauvegarde inchangé (v4.3 sans champs de présence chargée et normalisée), cache du service worker `tlc-shell-v4-4-0`, version `4.4.0`.
- **Validation et tests** : `npm run validate` enchaîne les 5 groupes d'histoire (46 appels, 12 pièces, 18 documents, 15 bandes, 42/42 indices, 7 fins), les 9 groupes v4.2, les 5 groupes v4.3 et les 5 groupes de `scripts/validate-v44.ts` : planning déterministe (6 routes, 30 pas, 4 signes/nuit, écarts), conséquences/récompenses/fins (emprise, 4 conséquences, 7 fins, verrous), peur (paliers, vitesse, plancher), sauvegardes v4.3/v4.4 et 28 contrôles de câblage. Test navigateur réel et captures dans `shots/`.

## Nouveautés v4.3 — LE MONDE VIVANT

- **Trois nouvelles pièces** (12 au total, toutes éclairées et sonorisées par l'ambiance de pièce existante) :
  - **Vestiaire des opérateurs** (niveau 1, aile est, ouvert dès la nuit 1) : casiers, banc, miroir, boîte aux lettres interne. Le casier 04 de Voss cache une lettre de démission non signée et un ordre RH de ne pas clôturer son dossier ; la boîte aux lettres contient une lettre interne de Voss à l'occupant du poste 04.
  - **Palier de l'ascenseur** (niveau 1, cage nord, ouvert dès la nuit 1) : ascenseur scellé dont l'afficheur indique « −2 », baie vitrée sur la cage, classeur d'entretien. Le bouton d'appel s'allume seul et le carnet d'entretien raconte les arrêts inexpliqués de la cabine.
  - **Réserve du sous-sol** (niveau −2, ouverte avec les archives en nuit 3) : magnétoscope alimenté sans prise, cassette 11-44-08, classeurs de l'ancien central. La bande `rec_magneto_2011` est écoutable depuis le terminal d'archives une fois emportée.
- **Objets et interactions** : 9 nouveaux objets examinables (`tiroir_bureau`, `casier_voss`, `boite_lettres`, `baie_palier`, `ascenseur`, `magneto`, `cassette_2011`, `classeurs_sous_sol`, `postit_poste`) et 27 objets au total dans le jeu. La fenêtre d'observation permet de **tourner** les objets (14 objets rotatifs, 19 faces supplémentaires : badge, registre, photo, casiers, casier de Voss, boîte aux lettres, magnétoscope, ascenseur…), de **prendre** 4 objets (badge de Voss, lettre interne, cassette 11-44-08, post-it) et d'enrichir le carnet (indices, documents, bandes, notes). Les lieux emportés disparaissent de la scène et le hotspot se masque.
- **Vie ambiante déterministe** : chaque nuit a son planning calculé sans hasard (même nuit = mêmes événements aux mêmes instants), 4 à 5 événements par nuit, premier entre 34 et 48 s de jeu, écart minimal de 48 s, fini avant ~5 min. Les quatre familles sont présentes : porte qui claque (secousse + son `door`), post-it qui apparaît sur le poste 04 (visible en 3D, hotspot conditionnel, indice `postit_manquant`, une seule fois dans la semaine), lumière d'une pièce qui s'allume seule (halo lumineux + `switch`) et téléphone interne qui sonne pour rien (trois `ringback`, sans appel entrant). Chaque événement ajoute 2 à 4 points de tension et une phrase discrète à l'écran. L'option « Audio réduit » désactive ces événements, comme annoncé en v4.2.
- **Journal de nuit** : en fin de nuit (nuits 1 à 5), un écran sobre et discret (« JOURNAL DE NUIT ») affiche les appels traités sur le total, les appels d'ambiance, les nouveaux indices, les objets trouvés, les documents et bandes obtenus, les événements du bâtiment et « ce qui a échappé » (appels non traités, documents non lus, autres détails laissés de côté). Le journal est stocké dans la sauvegarde (`GameState.journal`, optionnel) sans casser les sauvegardes v4.2.
- **Indices et archives** : 5 nouveaux indices (`vestiaire_voss`, `ascenseur_boucle`, `magneto_2011`, `lettre_interne`, `postit_manquant`), tous optionnels et hors condition de fin secrète ; 3 nouveaux documents (`lettre_demission_voss`, `maintenance_ascenseur`, `lettre_interne`) et 1 nouvel enregistrement (`rec_magneto_2011`). Aucun identifiant existant n'est modifié : 46 appels, 15 recoupements, 5 fins, 35 indices historiques conservés.
- **Ne rien casser** : format de sauvegarde inchangé (les sauvegardes v4.2 sans journal se chargent et se normalisent), cache du service worker `tlc-shell-v4-3-0`, version `4.3.0`.
- **Validation et tests** : `npm run validate` enchaîne les 5 groupes d'histoire (46 appels, 12 pièces, 18 documents, 15 bandes, 42/42 indices, 7 fins), les 9 groupes v4.2, les 5 groupes v4.4 et les 5 groupes de `scripts/validate-v43.ts` : contenu des nouvelles pièces et objets (36 inspectables, 14 rotatifs / 19 faces, 4 emportables, textes et effets), planning ambiant déterministe (6 nuits, 3–5 événements, écart ≥ 48 s, 4 familles, sons existants, mode audio réduit), journal de nuit (compteurs, listes, oubliés, repli sans instantané), compatibilité des sauvegardes v4.2 et persistance du journal, 17 vérifications de câblage dans les sources.

## Nouveautés v4.2 — SON + FINITIONS + JOUEUR NEUF

- **Ambiance par nuit** : néons 100/50 Hz avec scintillement (nuits 1 à 5, de plus en plus fatigués), pluie extérieure, vent dans les gaines, ronflement électrique profond ; la nuit 6 tombe presque dans le silence (aucun néon, aucune pluie, aucun vent, ronflement minimal).
- **Téléphone et console** : quatre sonneries 911 distinctes selon l'appel (`normal`, `odd`, `urgent`, `impossible`) avec motifs et intervalles différents ; bruit de ligne filtré et craquements pendant l'appel ; blips vocaux à deux formants et souffle pour les appelants ; bips de console (ligne, validation, alerte, touche) ; sons de porte (loquet, gond, cadre) et de tiroir (glissière + butée) retravaillés.
- **Peur** : stinger en cluster de seconde mineure avec chute sub, et battement de cœur qui s'accélère quand la tension monte **et** quand la silhouette se rapproche (500 ms au plus proche).
- **Musique** : deux boucles composées déterministes, programmées note par note avec look-ahead : *Le central attend* (menu, 58 bpm, 32 temps, 33,1 s, 26 notes) et *Quelque chose répond* (tension, 76 bpm, 32 temps, 25,3 s, 48 notes).
- **Réglages audio** : cinq volumes (général, musique, effets, ambiance, voix), interrupteur « Couper tout le son », option « Audio réduit (mobile) » (activée par défaut au premier lancement sur pointeur grossier : moins de voix, pas de réverbération ni d'effets aléatoires, bus atténués) et « Vibrations du téléphone » (masquée/désactivée si `navigator.vibrate` est absent).
- **Finitions** : vibrations sur les sonneries, décrochage, raccrochage et peurs ; sauvegarde locale immédiate à chaque autosave + écriture complète sur `pagehide`, `beforeunload` et passage en arrière-plan ; reprise depuis l'enregistrement lisible le plus récent (IndexedDB ou miroir local), avec vérification de somme de contrôle et repli sur les anciennes sauvegardes ; écran de chargement avec étapes et télémétrie ; aide contextuelle affichée une seule fois par profil au premier usage (poste, appel, carnet, ordinateur, dialogue, observation, document) ; guide « Guide du poste 04 » depuis le menu et mode « nouveau joueur » (activé par défaut, désactivable) qui explique le métier d'opérateur 911 sans couper l'ambiance.
- **Lisibilité mobile** : indices à 16 px sur petit écran, sous-textes 13 px, paragraphes de documents ~16,3 px, tableaux de fiches sans débordement horizontal, modale limitée à 92 % de la hauteur visible.
- **Performance** : profil de rendu normal (plafond DPR 1,5 bureau / 1,25 mobile, 2,4 Mpx bureau / 1,45 Mpx mobile, HDR et effet complet conservés), gouverneur adaptatif 60/30 images/s qui abaisse légèrement la résolution interne (jamais sous 75 %) après deux fenêtres de 2 s sous la cible et la remonte quand la marge revient ; qualité « Performante » (0,66 ×, 0,7 Mpx) et « Réduire les animations » inchangés. `perfStats()` exposé pour les mesures.
- **Validation et tests** : `npm run validate` lance toujours les contrôles d'histoire (46 appels, 35/35 indices, 5/5 fins) puis `scripts/validate-v42.ts` : 6 ambiances distinctes et silence nuit 6, 4 sonneries et leurs vibrations, 2 boucles, gains des bus/coupure/réduction, seuils et monotonie du cœur, 4 sons de pas, 8 motifs de vibration, options et compatibilité des préférences, 10 aides contextuelles et guide, sauvegarde/reprise (checksum, altération, anciennes sauvegardes, record le plus récent, miroir local, latest/remove) et 20 vérifications de câblage dans les sources. Les mesures audio réelles du navigateur sont dans `docs/audio-report.json`.
- **Preuve son (sans écoute humaine)** : niveaux relevés après le limiteur maître dans Chromium (44100 Hz) — crête maximale −12,8 dBFS sur le cumul de pire cas (tension max + silhouette + stinger + porte + tiroir + cri + tonnerre + alarme), RMS moyen entre −24,4 et −30,5 dBFS selon les scènes, **0 échantillon écrêté** sur les 7 scènes mesurées ; coupure globale mesurée à 0 exactement ; audio réduit −4,9 dB de RMS sur la même scène ; aucun fichier audio généré ni présent dans `src/` ou `public/`.

## Nouveautés v4.1 — L'HISTOIRE

- **Six nouveaux appels, un par nuit** : Suzanne Delcourt, 86 ans, ex-standardiste réveillée chaque soir à 23 h 41 (nuit 1) ; Yanis Kaddour et la camionnette SUTURE sans plaque (nuit 2) ; Milo, 8 ans, qui compte jusqu'à quatorze derrière son radiateur (nuit 3) ; l'appel interne de Sonia et la caméra 3 datée du 14 mars 2011 (nuit 4) ; le canular de la cabine 2 débranchée qui a joint la ligne 0 (nuit 5) ; Hélène Ferrand, voisine de Nora en 2011, et son chèque de 3 000 euros (nuit 6). Chaque appel a sa fiche 911, ses choix, ses flags et ses conséquences.
- **Huit nouveaux indices** (35 au total) et **cinq recoupements conditionnels** (15 au total) : `meme_minute`, `quatorze_murs`, `camera_2011`, `cabine_morte`, `temoin_achete` ne s'ouvrent que si le joueur a écouté l'appel ou fait le choix correspondant.
- **Deux cinématiques** : « La cellule de continuité » (nuit 3, Kessler agent de continuité en 2011) et « L'enfant au palier » (nuit 5, l'homme de SUTURE dans l'escalier des Tilleuls). Elles utilisent les effets existants (scan, statique, murmures, glitch, clignotement, flammes, secousse).
- **Personnages approfondis** : Inès parle de sa mère Hélène Ferrand (`ines_mere`), Sonia de son père mort devant le central en 1997 (`sonia_n4`), Kessler de la feuille de service signée à 37 ans (`kessler_2011`), Ilya de Maëlle et de sa promesse (`ilya_apres`). Quatre nouveaux mails prolongent ces scènes.
- **Épilogues variables** : les cinq fins gardent leur texte, mais une ligne de mémoire s'ajoute selon les indices trouvés et les choix (déposition d'Hélène Ferrand, lettre de Nora, caméra 3, comptage de Milo, cabine, 23 h 41, etc.). Détail dans `docs/bible-narrative.md`.
- **Validation** : `npm run validate` simule deux parcours (choix normaux et alternatifs) et vérifie 35/35 indices atteignables, 5/5 recoupements conditionnels, 5/5 fins (fin secrète incluse) et les 46 appels, 24 cinématiques, 17 conversations et 14 mails.

## Nouveautés v4.0 — graphismes & interface

- **Éclairage** : plafonnier chaud au-dessus du poste 04, vrais néons dans le couloir, suspensions au-dessus des bureaux de la salle, lueur froide des fenêtres et lampe torche du joueur. Chaque nuit a sa couleur, son brouillard, son exposition et sa lampe torche.
- **Nuits différentes** : teinte froide en nuit 1, plus ambrée ensuite, rougeâtre en nuit 6. Des lampes s'éteignent à partir de la nuit 5, et les détails se dégradent au fil des nuits (feuilles au sol, câbles, salissures, murs vieillis).
- **Post-traitement léger** : flou de champ sur l'arrière-plan, grain de film, vignette et aberration chromatique qui s'intensifie avec la tension et la peur. « Qualité graphique : Performante » et « Réduire les animations » coupent le flou de champ, l'aberration chromatique et une partie du grain.
- **Matières** : nouveaux matériaux procéduraux (affiche 911, note de service, écran du central), bois de bureau, carrelage des sanitaires, fenêtres lumineuses ; moins de surfaces lisses uniformes.
- **Interface** : nouvelle feuille de style complète. Police d'affichage serif (Bodoni, Didot, Playfair, Palatino, Georgia) et police de lecture système (Avenir Next, Segoe UI, system-ui) ; aucune police n'est téléchargée. Menu principal, paramètres, pause, console 911, carnet, fiches, historique, cinématiques, cartes de nuit, prologue et fins sont refaits, avec des animations d'entrée sobres et des états de boutons nets.
- **Mobile** : mise en page vérifiée en 390×844. Les cinq onglets du poste restent visibles, les applications du terminal se replient sur deux lignes, le menu tient sans défilement et le HUD ne se chevauche plus.
- **HUD** : carte de lieu discrète, boussole, objectif en bas à gauche, raccourcis POSTE / CARNET / PAUSE, invite d'interaction repensée.
- **Sans changement** : 40 appels, 6 nuits, 22 cinématiques, 27 indices, 5 fins, sauvegardes, console 911, cinématiques et clavier QWERTZ.

## Nouveautés v3.7 — centre 911

- **Un vrai centre 911** : le « centre de communications » et le « centre d'appels » disparaissent. Le jeu se passe au **centre 911 de Bellgrave**. Vous êtes **opérateur 911** de nuit, au poste 04. Les appels, le prologue, les documents, les cinématiques, la bible et le menu emploient ce vocabulaire.
- **Console 911** : l'onglet **Appels 911** montre une plaque 911, la ligne 911, la **file des appels 911** et une barre de procédure : **Décrocher → Écouter → Répondre → Transférer → Clôturer**. Chaque étape s'allume selon l'état de l'appel.
- **Transfert aux secours** : « Transférer » propose cinq services : **Pompiers — répartition incendie**, **Police — répartition secteur nord**, **Ambulance — répartition médicale**, **Superviseur de site — R. Kessler** et **Cellule technique SUTURE**. Le service choisi apparaît dans le journal de ligne et dans la fiche.
- **Fiche 911** : le rapport d'appel devient la **fiche 911**. Catégories : urgence médicale, incendie / secours, sécurité / police, détresse psychologique, non-urgence / renseignement, anomalie technique, autre. Le résumé indique le service de transfert.
- **Prologue et histoire** : en 2011, Léo compose le **911** et tombe sur le répondeur du centre 911. L'histoire, les 40 appels, les 22 cinématiques, les 27 indices, les 8 vérités, les 10 recoupements, les 5 fins et les 16 succès ne changent pas. Les sauvegardes et les flags existants restent compatibles.
- **Clavier** : au poste 911, Entrée décroche, Espace lit la ligne suivante, 1–9 répondent (rangée du haut ou pavé numérique).

## Nouveautés v3.6.1 — clavier QWERTZ

- **Déplacements** : le jeu lit la position physique de la touche et la lettre imprimée. **WASD** marche sur les claviers QWERTY, AZERTY et QWERTZ ; **ZQSD** marche aussi sur QWERTZ (**Z** avance, **Q** va à gauche).
- **Poste téléphonique** : les touches **1** à **9** répondent avec la rangée du haut ou le pavé numérique, même si les chiffres demandent Maj (AZERTY).
- **Aide** : le menu Paramètres et le README indiquent les trois dispositions. Les sauvegardes et l'histoire ne changent pas.

## Nouveautés v3.6 — cinématiques spectaculaires

- **Cinq nouvelles cinématiques** : *Le Badge* (nuit 1), *Deux voix, une ligne* (nuit 2), *Quinze ans de boucle* (nuit 3), *La même distance* (nuit 5) et *Le Central s'éveille* (nuit 6). L'histoire, les indices, les compteurs et les fins ne changent pas.
- **Mise en scène** : carte de titre à la première diffusion, nom du locuteur au-dessus des répliques, fondu entre les images, zoom lent alterné et coupe au noir entre les scènes. La flèche droite avance aussi.
- **Effets d'image** : braises et lueur de feu, rideau de pluie et éclairs, néons qui lâchent, lignes de balayage, déchirures couleur et tremblement du texte, silhouette qui avance dans le cadre. Les effets STATIC et WHISPER des anciennes cinématiques sont désormais visibles eux aussi.
- **Réglages** : « Réduire les animations » coupe les effets animés ; « Gore et effets sanglants » masque toujours le sang.

## Nouveautés v3.5 — poste téléphonique retravaillé

- **Console d'appel** : le poste 04 ressemble à un vrai standard. Ligne, état de la communication (sonnerie, écoute, à vous, transfert, terminé), minuteur d'appel et horodatage de chaque réplique.
- **Écoute maîtrisée** : les répliques défilent toujours une par une, mais **Ligne suivante** (ou **Espace**) affiche la suivante tout de suite et **Tout afficher** montre le reste du bloc. Les choix sont numérotés : touches **1** à **9** (rangée du haut ou pavé numérique) pour répondre.
- **Mise en attente réelle** : *Attente* met le correspondant en attente, avec une jauge de patience de 30 s. Changer d'onglet met la ligne en attente automatiquement et une barre **Reprendre** reste visible sur les autres onglets. Passé 30 s, le correspondant raccroche ; un appel de l'histoire reste alors en file et resonne peu après.
- **Transfert** : le transfert part vers un vrai destinataire (secours, Kessler, SUTURE), avec tonalité de retour et confirmation dans le journal de ligne. Le transfert est repris dans le rapport.
- **Rapport d'appel** : résumé de l'appel (appelant, durée, issue), fiche appelant, catégories en boutons et note. Les compteurs d'anomalies et les indices ne changent pas.
- **File d'attente stable** : la ligne 2 ne change plus d'appelant à chaque réplique.
- **Clavier** : Entrée décroche, Espace lit la ligne suivante, 1–9 (rangée du haut ou pavé numérique) répondent. Les sauvegardes et l'histoire ne changent pas.

## Nouveautés v3.4 — personnages animés

- **Squelette et skinning** : chaque personnage a 24 os (bassin, colonne, tête, mâchoire, paupières, cheveux, bras, mains, doigts, jambes). Les matrices sont calculées à chaque image et appliquées dans le shader de sommet, pour le rendu principal comme pour les ombres. Aucune bibliothèque ajoutée.
- **Respiration et regards** : la poitrine se soulève, le buste se balance doucement, la tête et le haut du corps se tournent vers le joueur quand il approche (moins de 7 m) ; sinon, le regard vagabonde.
- **Clignements et parole** : paupières animées, mâchoire et lèvres qui bougent quand le personnage parle (Inès, Sonia, Kessler, Ilya).
- **Gestes** : Inès remet une mèche de cheveux en place, Sonia se tient les bras croisés et tapote des doigts, Kessler garde les mains dans le dos et consulte sa montre ou son menton.
- **Ilya** : désormais assis sous sa couverture, il respire, tremble, murmure « allô » et trace des numéros du bout des doigts sur le béton.
- **Silhouette** : balancement, secousses, tête qui bascule par à-coups, mâchoire pendante, bras démesurés et voile de cheveux qui suit. Quand elle apparaît dans le couloir, elle se tourne vers le joueur et avance par à-coups : une ruée rapide, puis un temps d'arrêt figé, en alternant les jambes. Elle disparaît avec le sursaut quand elle arrive à moins de 5,2 m.
- **Réglage** : « Réduire les animations » atténue les mouvements. Les sauvegardes et l'histoire ne changent pas.

## Nouveautés v3.3 — rendu haut de gamme

- **Moteur PBR** : matériaux métal/rugosité (GGX), cartes de normales, occlusion et émission. 64 matériaux procéduraux en tableaux de textures (384 px, mipmaps et filtrage anisotrope), détail procédural à l'échelle du monde et variation à grande échelle pour casser la répétition.
- **Éclairage** : cible HDR en demi-flottants, ombres de la lampe torche (2048 px, PCF 12 points) et jusqu'à deux lumières ponctuelles en cartes cubiques (512 px). Ombres portées sur les personnages et le mobilier, halos volumétriques dans la brume.
- **Effets d'image** : occlusion ambiante en espace écran (SSAO demi-résolution, upsample bilatéral), réflexions en espace écran (SSR) sur les sols cirés, faisceau volumétrique de la lampe torche raymarché avec la carte d'ombres, poussières en suspension dans le faisceau.
- **Bloom et étalonnage** : bloom progressif sur 6 niveaux avec poussière d'objectif, tone mapping ACES, étalonnage chaud/froid selon la nuit, virage rouge en cas de stress, vignette, grain, aberration chromatique et anticrénelage FXAA. La lampe torche prend un léger retard dans les virages.
- **Personnages et décor** : personnages lisses en volumes (torse, bassin, membres, têtes sculptées, yeux, lèvres, cheveux, cols, cravates, ceintures, badges), personnages redessinés pour chaque rôle (Inès, Sonia, Kessler, Ilya, Léo, la silhouette). Luminaires refaits (dalles à vasque et barreaux, suspensions industrielles), distributeur avec façade lumineuse, meubles chanfreinés.
- **Compatibilité** : mode qualité basse (résolution réduite, sans SSR/SSAO/volume, bloom allégé, atlas 192 px) et repli LDR si les cibles flottantes manquent. Les sauvegardes et l'histoire ne changent pas.

## Nouveautés v3.2 — 3D

- **Monde 3D** : neuf pièces construites en géométrie procédurale (murs, sols, plafonds, portes, mobilier, personnages). Rendu WebGL 2 avec atlas de textures, cartes de normales, 16 lumières ponctuelles, brouillard, tone mapping ACES, bloom, vignette et grain.
- **Lampe torche** : éclaire le centre du regard, projette des ombres et s'allume ou s'éteint avec **F**.
- **Déplacements** : vue première personne avec capture de souris, accélération lissée, glissement le long des murs, collisions contre les murs, meubles, personnages et objets, accroupissement, course et balancement de marche.
- **Interactions** : réticule au centre de l'écran, cône de visée et portée courte. Les portes, notes, terminaux et personnes s'activent avec **E**, **Entrée** ou clic.
- **Repères** : marqueur ambré dans la scène et boussole en haut de l'écran vers l'objectif ou la prochaine porte du chemin le plus court. Les portes scellées sont ignorées.
- **Éclairage** : néons de plafond, lampes de bureau, cierges, feux rouges d'horreur et ampoules qui grésillent, assombris par les coupures de courant.
- **Histoire inchangée** : prologue, six nuits, 40 appels, cinq fins et sauvegardes compatibles.

## Nouveautés v3.1

- **Appels entrants** : un appel de l'histoire sonne désormais au lieu de se décrocher tout seul. Le joueur peut décrocher, refuser, puis rappeler depuis la file.
- **Déroulé d'appel** : les répliques arrivent une par une, avec un indicateur de voix et un bouton **Passer la voix**. Les choix n'apparaissent qu'après la fin de la réplique.
- **Étapes visibles** : SONNERIE → DÉCROCHÉ → ÉCOUTE → RÉPONSE → FIN, avec la phase active mise en avant.
- **Appels ambiants** : après un silence, une ligne peut sonner d'elle-même. Elle n'interrompt jamais un appel de l'histoire.

## Nouveautés v3.0

- **Prologue jouable** : 14 mars 2011, l'incendie, l'appel, les quatorze minutes d'attente. Il pose l'histoire avant la première nuit.
- **Dossier — la vérité** : huit questions claires, réponses débloquées par l'enquête. Le carnet ne dépend plus de souvenirs éparpillés.
- **Cartes de nuit** : au début de chaque nuit, un rappel de ce que vous savez et l'objectif.
- **L'histoire jusqu'ici** : récapitulatif depuis le menu principal, avec les faits établis par la partie en cours.
- **Peur dirigée** : murmures, coupures de courant, ombres, visage dans la statique, battements de cœur liés à la tension.
- **Gore** : sang, corps carbonisés, mains, combinés poisseux. Réglable dans les paramètres.
- **Balayage des fréquences** : mini-jeu au banc d'écoute pour trouver la ligne qui respire.

## Déploiement GitHub Pages

Le build utilise `base: './'`, donc il fonctionne sur un site de projet (`https://compte.github.io/repo/`). Le workflow `.github/workflows/deploy.yml` construit et publie `dist` à chaque push sur `main`. Dans les réglages du dépôt : **Pages → Source : GitHub Actions**.

## Structure

```
src/
  core/      état, types, sauvegardes, audio, utilitaires
  world/     pièces, géométrie 3D, textures procédurales, moteur WebGL 2, scène première personne, pont de vue
  ui/        application, menu, bureau/ordinateur, dialogues, cinématiques, prologue, peur
  game/      déroulé des nuits (beats)
  data/      nuits, appels, archives, personnages, indices, vérités, fins, cinématiques
public/
  art/       illustrations originales
  icons/     icônes PWA
docs/
  bible-narrative.md   vérité complète, chronologie, carte des fins (spoilers)
  audio-report.json    mesures réelles du moteur WebAudio v4.2 (crêtes, RMS, écrêtage)
```

## Note de production

Les voix ne sont pas enregistrées : les appels utilisent des dialogues écrits, des blips vocaux synthétiques et un traitement sonore. Toute la musique et tous les effets sont synthétisés en WebAudio, sans aucun fichier audio externe. Aucun asset externe protégé n'est utilisé. Le son n'a pas été écouté par un humain lors de la validation : les niveaux, l'absence d'écrêtage, les durées de boucles et les déclencheurs ont été mesurés et testés (voir `docs/audio-report.json`).
