# THE LAST CALL

Jeu d'horreur psychologique 2D en six nuits. Vous êtes opérateur de nuit au centre de communications de Bellgrave. Vous remplacez quelqu'un qui n'est jamais parti.

**Nightmare Cut v3.1** : déplacements plus souples (course, trajectoires lissées, marqueur de destination), animations de marche et d'attente retravaillées, et appels qui sonnent, se décrochent et se déroulent ligne par ligne.

- **Techno** : TypeScript, Phaser 3 (monde 2D), DOM/CSS (interface, dialogues, ordinateur), Vite.
- **Plateformes** : navigateurs de bureau et mobiles (clavier, souris, tactile).
- **Sauvegardes** : IndexedDB, avec repli localStorage. 1 sauvegarde automatique + 3 emplacements manuels. Les sauvegardes restent dans le navigateur et ne se synchronisent pas entre appareils.
- **PWA** : installable depuis le navigateur. Ce n'est pas une application native ; le jeu s'installe et fonctionne hors ligne après un premier chargement complet.
- **Contenu** : prologue jouable, six nuits, cinq fins (dont une secrète), 40 appels, 17 cinématiques, 27 indices, 8 vérités, 10 recoupements et 16 succès locaux.
- **Avertissement** : le jeu contient du deuil, de la détresse psychologique et de la violence graphique fictive (incendie, corps, sang). Le réglage **Gore et effets sanglants** réduit les effets visuels ; l'histoire ne change pas.

## Lancer le jeu

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run validate   # données, graphes d'appels, progression complète
npm run build      # dist/
npm run preview    # http://localhost:4173
```

## Commandes

- **PC** : WASD / flèches pour marcher, **Maj** pour courir, clic pour se déplacer ou interagir, E pour interagir, Échap pour la pause.
- **Manette** : stick gauche pour marcher, bouton A pour interagir.
- **Mobile** : touchez le sol pour marcher, touchez un élément pour vous en approcher et interagir, boutons d'action à taille tactile. Le jeu se joue en paysage ou en portrait ; l'interface se réorganise.

## Nouveautés v3.1

- **Déplacements** : vitesse normale plus lisible, course avec Maj, diagonales à vitesse correcte, collisions aux quatre coins et trajectoires lissées qui évitent les zigzags de grille.
- **Repères** : un marqueur de destination pulse à l'endroit cliqué ; il disparaît à l'arrivée ou dès qu'une touche reprend la main.
- **Animations** : cadence de pas liée à la vitesse, poussière de course, léger balancement du corps, regard d'attente et correction du frame d'inactivité qui était écrasé à chaque image.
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
- **Monde** : nouvelles textures (sang, corps, entité, inscriptions), éclairages rouges, entité dans le couloir, cadavre au niveau −1.
- **Audio** : nouveaux effets (stinger, murmure, feu, goutte, os, cri, métal), cœur plus rapide à haute tension, limiteur.

## Déploiement GitHub Pages

Le build utilise `base: './'`, donc il fonctionne sur un site de projet (`https://compte.github.io/repo/`). Le workflow `.github/workflows/deploy.yml` construit et publie `dist` à chaque push sur `main`. Dans les réglages du dépôt : **Pages → Source : GitHub Actions**.

## Structure

```
src/
  core/      état, types, sauvegardes, audio, utilitaires
  world/     pièces, art procédural, scène Phaser, pont de vue
  ui/        application, menu, bureau/ordinateur, dialogues, cinématiques, prologue, peur
  game/      déroulé des nuits (beats)
  data/      nuits, appels, archives, personnages, indices, vérités, fins, cinématiques
public/
  art/       illustrations originales (dont les visuels v3)
  icons/     icônes PWA
docs/
  bible-narrative.md   vérité complète, chronologie, carte des fins (spoilers)
```

## Note de production

Les voix ne sont pas enregistrées : les appels utilisent des dialogues écrits, des blips vocaux synthétiques et un traitement sonore. Toute la musique et tous les effets sont synthétisés en WebAudio. Aucun asset externe protégé n'est utilisé.
