/**
 * v5.2 — interface bilingue FR/EN.
 * v5.3 — profils, anomalies, Inès, deux fins alternatives et six succès.
 *
 * Le français reste la langue source. `t(fr, en)` et `tr(fr)` servent aux
 * textes écrits directement en bilingue (nuit 7, plan, chrono, menu) ;
 * `applyI18n(root)` traduit les écrans du menu et des paramètres à partir du
 * dictionnaire EN ci-dessous. Les réglages conservent la langue choisie.
 */
export type Locale = 'fr' | 'en';

let current: Locale = 'fr';
let contentEn: Record<string, string> = {};
let contentPromise: Promise<void> | null = null;
let contentReady = false;

export function setLocale(locale: Locale): void {
  current = locale === 'en' ? 'en' : 'fr';
  try {
    if (typeof document !== 'undefined') document.documentElement.lang = current === 'en' ? 'en' : 'fr';
  } catch {
    /* ignore */
  }
}

export function getLocale(): Locale {
  return current;
}

export function t(fr: string, en?: string): string {
  if (current === 'fr') return fr;
  return en ?? EN[fr] ?? fr;
}

/** v5.4 — enregistre le pack de traduction du contenu (chunk séparé). */
export function registerContentDictionary(dict: Record<string, string>): void {
  contentEn = dict;
  contentReady = true;
}

/** v5.4 — charge le pack de contenu anglais à la demande (jamais au premier écran). */
export async function ensureContentDictionary(): Promise<void> {
  if (current !== 'en' || contentReady) return;
  if (!contentPromise) {
    contentPromise = import('../i18n/en-content')
      .then((m) => registerContentDictionary(m.EN_CONTENT))
      .catch(() => {
        contentPromise = null;
      });
  }
  await contentPromise;
}

export function contentDictionaryReady(): boolean {
  return contentReady;
}

/** v5.4 — traduit un texte de contenu (dictionnaire EN complet + interface). */
export function tr(fr: string): string {
  if (current === 'fr') return fr;
  if (!fr) return fr;
  const key = fr.trim();
  if (!key) return fr;
  const hit = EN[key] ?? contentEn[key];
  if (hit === undefined) return fr;
  return fr.replace(key, hit);
}

const CHOICE_TAGS_EN: Record<string, string> = {
  calme: 'calm',
  ferme: 'firm',
  mentir: 'lie',
  doux: 'gentle',
  question: 'question',
  ignorer: 'ignore',
  répondre: 'answer',
  choisir: 'choose',
  dire: 'say',
  fuir: 'flee',
  obéir: 'obey',
  libérer: 'free',
  rester: 'stay',
  secret: 'secret',
  subir: 'suffer',
  veiller: 'watch',
  'dernier appel': 'last call',
  'deux voix': 'two voices',
  'appels manqués': 'missed calls',
  témoins: 'witnesses',
  rallumer: 'relight',
  éteindre: 'switch off',
};

/** v5.4 — libellé anglais des étiquettes de choix (calme, doux, ferme...). */
export function choiceTag(tag?: string): string {
  if (!tag) return '';
  if (current === 'fr') return tag;
  return CHOICE_TAGS_EN[tag] ?? EN[tag] ?? tag;
}

export function hasContentTranslation(fr: string): boolean {
  if (!fr) return true;
  const key = fr.trim();
  if (!key) return true;
  return EN[key] !== undefined || contentEn[key] !== undefined || key === 'FINS' || /^(FIN|SUCCÈS) \d+$/.test(key) || /^(NUIT|Nuit) \d+ — /.test(key);
}

/** Dictionnaire anglais (clés = texte français exact). */
export const EN: Record<string, string> = {
  'PARAMÈTRES': 'SETTINGS',
  'CRÉDITS': 'CREDITS',
  // ── Menu principal ─────────────────────────────────────────────────────
  'Continuer la partie': 'Continue',
  'Reprendre la nuit en cours': 'Resume the current night',
  'Nouvelle partie': 'New game',
  'Commencer au poste 04': 'Start at desk 04',
  'Nouvelle partie +': 'New game +',
  'Rejouer avec un écho de fin': 'Replay with an ending echo',
  'Dossier Bellgrave': 'Bellgrave Dossier',
  'Encyclopédie, personnages, lieux, indices': 'Encyclopedia, characters, places, clues',
  'entrées': 'entries',
  'Succès & carrière': 'Achievements & career',
  'Progression, statistiques et records': 'Progress, statistics and records',
  'Fins découvertes': 'Discovered endings',
  'Galerie des fins et épilogues jouables': 'Gallery of endings and playable epilogues',
  'Sauvegardes': 'Saves',
  'Charger une sauvegarde locale': 'Load a local save',
  'Paramètres': 'Settings',
  'Réglages, accessibilité, affichage': 'Audio, accessibility, display',
  'Guide du poste 04': 'Desk 04 guide',
  'Aide, commandes, conseils de nuit': 'Help, controls, night tips',
  'L’histoire jusqu’ici': 'The story so far',
  'Résumé des nuits précédentes': 'Summary of previous nights',
  'Crédits': 'Credits',
  'Générique et mentions': 'Credits and notices',
  'Nuit 7 — La nuit blanche': 'Night 7 — The White Night',
  'Nuit bonus secrète — débloquée après la fin 8': 'Secret bonus night — unlocked after ending 8',
  'La nuit blanche': 'The White Night',
  'SECRÈTE': 'SECRET',
  'SURVIVAL HORROR 3D — CENTRE 911 DE BELLGRAVE': 'SURVIVAL HORROR 3D — BELLGRAVE 911 CENTRE',
  'Bellgrave, 23 h 00. Un enfant a appelé pendant l’incendie de 2011. Personne n’a décroché. Quinze ans plus tard, il prend le poste. La ligne est toujours ouverte.':
    'Bellgrave, 11:00 pm. A child called during the 2011 fire. Nobody picked up. Fifteen years later, he takes the desk. The line is still open.',
  'SUTURE TÉLÉCOMS': 'SUTURE TELECOM',
  'CENTRE 911 DE BELLGRAVE': 'BELLGRAVE 911 CENTRE',
  'UNITÉ DE NUIT — POSTE 04': 'NIGHT UNIT — DESK 04',
  'ACCÈS RESTREINT': 'RESTRICTED ACCESS',
  '● LIGNE 0 OUVERTE': '● LINE 0 OPEN',
  'LIGNE 0 — EN ATTENTE DEPUIS 15 ANS': 'LINE 0 — ON HOLD FOR 15 YEARS',
  'POSTE 04 — MENU PRINCIPAL': 'DESK 04 — MAIN MENU',
  'EXPLORER': 'EXPLORE',
  FINS: 'ENDINGS',
  SUCCÈS: 'ACHIEVEMENTS',
  PARTIES: 'RUNS',
  INDICES: 'CLUES',
  'CARRIÈRE': 'CAREER',
  'PARTIE': 'RUN',
  'Aucune connexion requise • Sauvegarde locale': 'No connection required • Local save',
  'Casque recommandé': 'Headphones recommended',
  'Aucune sauvegarde': 'No save',
  'Meilleurs temps': 'Best times',
  'Meilleur temps par nuit': 'Best time per night',
  'Partie complète': 'Full run',
  'Temps total joué': 'Total play time',
  'Badge six nuits d’affilée': 'Six nights in a row badge',
  'Badge obtenu': 'Badge earned',
  'Chrono actif': 'Stopwatch on',
  'Chrono masqué': 'Stopwatch off',
  'Les records sont stockés dans ce navigateur. Aucune difficulté n’est modifiée.': 'Records are stored in this browser. Difficulty is not changed.',
  'Nuit 7': 'Night 7',
  // ── Sauvegardes ────────────────────────────────────────────────────────
  'Retour': 'Back',
  'SÉLECTION DE SAUVEGARDE': 'SAVE SELECTION',
  'NOUVELLE PARTIE + — ÉCHO': 'NEW GAME + — ECHO',
  'Nouvelle partie + —': 'New game + —',
  'Choisissez un emplacement. La progression est sauvegardée automatiquement dans cet emplacement. Une sauvegarde existante n’est écrasée qu’après confirmation.':
    'Choose a slot. Progress is saved automatically in this slot. An existing save is overwritten only after confirmation.',
  'Choisissez un emplacement : la nuit blanche se joue depuis son propre départ, sans écraser les six nuits classiques. Une sauvegarde existante n’est écrasée qu’après confirmation.':
    'Choose a slot: the White Night starts from its own beginning, without overwriting the six classic nights. An existing save is overwritten only after confirmation.',
  'Les sauvegardes sont stockées dans ce navigateur. Elles ne sont pas synchronisées entre appareils.':
    'Saves are stored in this browser. They are not synced between devices.',
  'SAUVEGARDE AUTOMATIQUE — NUIT': 'AUTO SAVE — NIGHT',
  'Emplacement vide': 'Empty slot',
  'Aucune progression enregistrée': 'No saved progress',
  'Charger': 'Load',
  'Effacer': 'Delete',
  'Commencer': 'Start',
  'Relancer ici': 'Start here',
  'Sauvegarde locale.': 'Local save.',
  'Effacez les données du site et vos sauvegardes seront perdues. Le jeu fonctionne hors ligne et ne crée aucun compte.':
    'If you clear site data, your saves will be lost. The game works offline and creates no account.',
  // ── Succès & carrière ─────────────────────────────────────────────────
  'SUCCÈS & CARRIÈRE': 'ACHIEVEMENTS & CAREER',
  'Ce que la ligne a retenu': 'What the line remembers',
  'Les succès et la carrière sont enregistrés dans ce navigateur. Ils ne modifient ni l’histoire ni les sauvegardes.':
    'Achievements and career are stored in this browser. They change neither the story nor the saves.',
  'PARTIES TERMINÉES': 'RUNS COMPLETED',
  'APPELS TRAITÉS': 'CALLS HANDLED',
  'INDICES DÉCOUVERTS': 'CLUES DISCOVERED',
  'FINS VUES': 'ENDINGS SEEN',
  'TEMPS DE JEU': 'PLAY TIME',
  'TEMPS TOTAL JOUÉ': 'TOTAL PLAY TIME',
  'NOUVELLES PARTIES +': 'NEW GAME + RUNS',
  'DÉBLOQUÉ': 'UNLOCKED',
  'Succès secret': 'Secret achievement',
  'Rejouez les nuits pour compléter la collection.': 'Replay the nights to complete the collection.',
  'Record de partie complète': 'Best full run',
  // ── Fins ───────────────────────────────────────────────────────────────
  'GALERIE DES FINS': 'ENDING GALLERY',
  'Ce que la ligne a gardé': 'What the line kept',
  'Chaque fin vue affiche son résumé, sa condition, le numéro de la partie où elle a été obtenue et son épilogue jouable. Les fins non découvertes restent floues, avec un indice pour les chercher.':
    'Each discovered ending shows its summary, condition, the run in which it was obtained and its playable epilogue. Undiscovered endings stay blurred, with a hint to look for them.',
  'FIN': 'ENDING',
  'FIN MASQUÉE': 'HIDDEN ENDING',
  'À DÉCOUVRIR': 'UNDISCOVERED',
  'INDICE': 'HINT',
  'CONDITION': 'CONDITION',
  'OBTENUE': 'OBTAINED',
  'MAUVAISE': 'BAD',
  'ÉPILOGUE JOUEABLE': 'PLAYABLE EPILOGUE',
  'Revoir l’épilogue': 'Replay epilogue',
  'Jouer l’épilogue': 'Play epilogue',
  'TERMINÉ': 'COMPLETED',
  'DISPONIBLE': 'AVAILABLE',
  'Rejouez les six nuits pour découvrir cette fin.': 'Replay the six nights to discover this ending.',
  'Les fins découvertes restent enregistrées dans ce navigateur, même après avoir effacé une sauvegarde. Chaque fin débloque son épilogue jouable, à terminer puis à rejouer autant de fois que vous voulez.':
    'Discovered endings stay saved in this browser, even after deleting a save. Each ending unlocks its playable epilogue.',
  // ── Dossier ────────────────────────────────────────────────────────────
  'DOSSIER BELLGRAVE': 'BELLGRAVE DOSSIER',
  'Tout ce que la ligne vous a laissé voir : les visages, les pièces du centre, les appels qui comptent, les indices et les bandes. Le dossier se remplit au fil des parties ; une entrée que vous n’avez pas encore trouvée reste floutée.':
    'Everything the line has let you see: faces, rooms of the centre, calls that matter, clues and tapes. The dossier fills up as you play; an entry you have not found yet stays blurred.',
  'entrées découvertes': 'entries discovered',
  'Sections du dossier Bellgrave': 'Bellgrave dossier sections',
  Personnages: 'Characters',
  Lieux: 'Places',
  Appels: 'Calls',
  Indices: 'Clues',
  Bandes: 'Tapes',
  Plan: 'Map',
  'Plan de l’immeuble': 'Building map',
  'Entrée masquée': 'Hidden entry',
  'Entrée non découverte': 'Undiscovered entry',
  'Indice secret': 'Secret clue',
  'Indice facultatif': 'Optional clue',
  'Indice du carnet': 'Notebook clue',
  'Le dossier est conservé dans ce navigateur et se met à jour à chaque partie, à chaque indice et à chaque bande découverts.':
    'The dossier is kept in this browser and updates with every run, clue and tape discovered.',
  // ── Plan interactif ────────────────────────────────────────────────────
  'PLAN DE L’IMMEUBLE': 'BUILDING MAP',
  'Plan interactif — cliquez une pièce ou utilisez les flèches puis Entrée.': 'Interactive map — click a room or use the arrow keys then Enter.',
  'Documents': 'Documents',
  'pièces découvertes': 'rooms discovered',
  'éléments trouvés': 'items found',
  'Sélectionnez une pièce sur le plan pour voir ses appels, indices, documents et bandes déjà trouvés.':
    'Select a room on the map to see its discovered calls, clues, documents and tapes.',
  'Déjà trouvés': 'Discovered',
  'Aucun élément découvert dans cette pièce pour le moment.': 'Nothing discovered in this room yet.',
  'non découverts': 'undiscovered',
  'Ouvrir la fiche dans le Dossier': 'Open the dossier entry',
  'Lire le document': 'Read the document',
  'Fermer la fiche': 'Close the document',
  'DOCUMENT': 'DOCUMENT',
  'Appels reçus au poste 04': 'Calls received at desk 04',
  'Aucun document découvert dans cette pièce.': 'No document discovered in this room.',
  // ── Paramètres ─────────────────────────────────────────────────────────
  'Le son fait partie du jeu. Un casque rend les silences plus nets.': 'Sound is part of the game. Headphones make silences sharper.',
  'Volume général': 'Master volume',
  Musique: 'Music',
  'Effets sonores': 'Sound effects',
  Ambiance: 'Ambience',
  Voix: 'Voice',
  'Boucles discrètes du menu et de la tension': 'Discreet menu and tension loops',
  'Téléphones, pas, portes, bruits du bâtiment': 'Phones, steps, doors, building noises',
  'Néon, pluie, vent et bourdonnements propres à chaque nuit': 'Neon, rain, wind and hums for each night',
  'Souffles et textures vocales. Aucune voix n’est enregistrée : le jeu est intégralement écrit.':
    'Breaths and vocal textures. No recorded voices: the game is fully written.',
  'Couper tout le son': 'Mute all sound',
  'Coupe la musique, les effets et les ambiances. Le jeu reste jouable.': 'Mutes music, effects and ambience. The game stays playable.',
  'Son coupé': 'Muted',
  'Audio réduit (mobile)': 'Reduced audio (mobile)',
  'Moins de voix simultanées, pas de réverbération ni d’effets aléatoires.': 'Fewer simultaneous voices, no reverb or random effects.',
  'Activé': 'On',
  'Activée': 'On',
  'Activés': 'On',
  'Activées': 'On',
  'Indisponible sur cet appareil': 'Unavailable on this device',
  'AUCUNE SAUVEGARDE': 'NO SAVE',
  'Menu principal — écran.': 'Main menu — screen.',
  'Profil 1': 'Profile 1',
  'Profil 2': 'Profile 2',
  'Profil 3': 'Profile 3',
  'Navigation complète au clavier dans les menus, le poste 911, les appels, les documents et les épilogues : Tab pour passer d’un contrôle à l’autre, Entrée ou Espace pour valider, Échap pour revenir ou fermer, flèches pour parcourir les groupes de boutons et les onglets. En jeu : ZQSD ou WASD pour marcher (sur QWERTZ, Z avance et Q va à gauche), Maj pour courir, Ctrl ou C pour s’accroupir, souris pour regarder, clic ou E pour interagir, F pour la lampe torche, Échap pour la pause. Manette : stick gauche pour marcher, stick droit pour regarder, A pour interagir, X pour la lampe. Écran tactile : moitié gauche pour marcher, glisser à droite pour regarder, boutons à l’écran pour interagir et allumer la lampe.': 'Full keyboard navigation in menus, the 911 desk, calls, documents and epilogues: Tab moves between controls, Enter or Space confirms, Escape goes back or closes, arrow keys move through button groups and tabs. In game: WASD or ZQSD to walk (on QWERTZ, Z moves forward and Q goes left), Shift to run, Ctrl or C to crouch, mouse to look, click or E to interact, F for the flashlight, Escape to pause. Gamepad: left stick to walk, right stick to look, A to interact, X for the flashlight. Touch screen: left half to walk, drag on the right to look, on-screen buttons to interact and switch on the flashlight.',
  'Vibrations du téléphone': 'Phone vibrations',
  'Sur les téléphones compatibles : sonneries, décrochage et peurs.': 'On compatible phones: rings, pickup and scares.',
  'Mode nouveau joueur': 'New player mode',
  'Conseils d’opérateur 911 au premier usage du poste, sans pause ni tutoriel lourd.': '911 operator tips on first use, with no heavy tutorial.',
  'Lent': 'Slow',
  Normal: 'Normal',
  Rapide: 'Fast',
  'Vitesse du texte': 'Text speed',
  'S’applique aux dialogues et aux appels suivants.': 'Applies to later dialogues and calls.',
  'Effets d’écran': 'Screen effects',
  'Lignes de balayage, grain, vignettage. Désactivez si l’image fatigue vos yeux.': 'Scanlines, grain, vignette. Turn off if the picture tires your eyes.',
  'Gore et effets sanglants': 'Gore and blood effects',
  'Sang, corps et effets de choc. Désactivez pour réduire le contenu graphique ; l’histoire reste la même.':
    'Blood, bodies and impact effects. Turn off to reduce graphic content; the story is unchanged.',
  'Qualité graphique': 'Graphics quality',
  'Élevée': 'High',
  'Performante': 'Performance',
  'Réduit les particules et les effets de lumière sur les appareils modestes. La qualité automatique peut l’abaisser si le matériel peine.':
    'Reduces particles and light effects on modest devices. Auto quality may lower it if the hardware struggles.',
  'Qualité automatique': 'Automatic quality',
  'Abaisse la résolution puis les effets si les images par seconde passent sous la cible (30 sur téléphone), sans retirer le jeu. Remonte après une longue période fluide.':
    'Lowers resolution then effects if frame rate drops below target (30 on phones), without removing gameplay. Rises again after a long smooth period.',
  'Réduire les animations': 'Reduce animations',
  'Diminue les mouvements de caméra et les transitions.': 'Reduces camera motion and transitions.',
  'Police lisible (dyslexie)': 'Readable font (dyslexia)',
  'Police sans empattement, lettres et mots plus espacés, interlignes aérés. Sans police à télécharger.':
    'Sans-serif font, wider letters and words, airy line spacing. No font to download.',
  'Réduire les effets': 'Reduce effects',
  'Coupe le grain, les secousses, les flashs et les animations brusques (sans retirer le jeu).':
    'Cuts grain, shakes, flashes and sudden animations (without removing gameplay).',
  'Mode sans minutage': 'Untimed mode',
  'Les appels et les choix attendent le joueur : aucun compte à rebours ne fait perdre un appel ni ne met le correspondant en attente de force.':
    'Calls and choices wait for the player: no countdown loses a call or forces a caller to wait.',
  'Sous-titres sonores': 'Sound subtitles',
  'Affiche un sous-titre pour les sons importants : sirène, porte, coup de téléphone, ligne, murmures.':
    'Shows a subtitle for important sounds: siren, door, phone, line, whispers.',
  'Taille du texte': 'Text size',
  'Grand': 'Large',
  'Très grand': 'Extra large',
  'Normal, grand ou très grand : agrandit toute l’interface, les appels et les dialogues, sans changer le monde.':
    'Normal, large or extra large: enlarges the whole interface, calls and dialogues, without changing the world.',
  'Contraste élevé': 'High contrast',
  'Renforce les textes, les bordures et les panneaux pour les écrans sombres.': 'Strengthens text, borders and panels for dark screens.',
  'Langue / Language': 'Language / Langue',
  'Français': 'Français',
  'English': 'English',
  'Langue de l’interface et des nouveaux contenus v5.2 (nuit 7, chrono, plan, succès, menu, réglages).':
    'Language of the interface and v5.2 content (night 7, stopwatch, map, achievements, menu, settings).',
  'Mode contre-la-montre': 'Stopwatch mode',
  'Affiche le chronomètre par nuit et par partie complète dans le HUD et enregistre vos records personnels. Aucune difficulté n’est modifiée.':
    'Shows the per-night and full-run stopwatch in the HUD and records your personal bests. Difficulty is not changed.',
  'Chronomètre affiché': 'Stopwatch shown',
  'RECORDS & CHRONO': 'RECORDS & STOPWATCH',
  'Records personnels.': 'Personal bests.',
  'Commandes.': 'Controls.',
  // ── Crédits ────────────────────────────────────────────────────────────
  'Un jeu d’horreur psychologique 3D à la première personne — v5.2 Édition définitive · Nightmare Cut':
    'A first-person 3D psychological horror game — v5.2 Definitive Edition · Nightmare Cut',
  'Conception & écriture': 'Design & writing',
  'Programmation': 'Programming',
  'Direction artistique': 'Art direction',
  Son: 'Sound',
  Accessibilité: 'Accessibility',
  Avertissement: 'Warning',
  // ── Toasts / HUD / night 7 ─────────────────────────────────────────────
  'Record personnel': 'Personal best',
  'Meilleure partie': 'Best run',
  'Nuit chronométrée': 'Night timed',
  'Chronomètre masqué dans les paramètres.': 'Stopwatch hidden in settings.',
  'LA NUIT BLANCHE': 'THE WHITE NIGHT',
  'PLUS RAPIDE, PLUS PROFOND': 'FASTER, DEEPER',
  'LE STANDARD RALLUME': 'THE SWITCHBOARD WAKES',
  'Vous avez rendu la parole à ceux qui attendaient.': 'You gave a voice back to those who waited.',
  'Tourner la clé du standard': 'Turn the switchboard key',
  'Redescendre sans tourner la clé': 'Go back down without turning the key',

  // ── Succès (32) ────────────────────────────────────────────────────────
  'Premier décroché': 'First pickup',
  'Terminer votre premier appel.': 'Complete your first call.',
  'Première nuit': 'First night',
  'Terminer la nuit 1.': 'Complete night 1.',
  'Le milieu de la nuit': 'Middle of the night',
  'Atteindre la nuit 3.': 'Reach night 3.',
  'Ligne profonde': 'Deep line',
  'Atteindre la nuit 5.': 'Reach night 5.',
  'Dernier appel': 'Last call',
  'Atteindre la nuit 6.': 'Reach night 6.',
  'Mémoire vive': 'Live memory',
  'Rassembler 10 indices.': 'Collect 10 clues.',
  Archiviste: 'Archivist',
  'Rassembler 20 indices.': 'Collect 20 clues.',
  'Bande magnétique': 'Magnetic tape',
  'Écouter 6 enregistrements.': 'Listen to 6 recordings.',
  Paperasse: 'Paperwork',
  'Lire 10 documents.': 'Read 10 documents.',
  'Rapport de nuit': 'Night report',
  'Rédiger 5 rapports.': 'Write 5 reports.',
  'Fil rouge': 'Red thread',
  'Établir 4 recoupements dans le carnet.': 'Make 4 connections in the notebook.',
  '14 mars 2011': '14 March 2011',
  'Vivre le prologue jusqu’au bout.': 'Play through the prologue.',
  'Entre deux fréquences': 'Between two frequencies',
  'Trouver la ligne qui respire au banc d’écoute.': 'Find the breathing line on the listening desk.',
  'Dossier complet': 'Complete dossier',
  'Établir les huit vérités du dossier.': 'Establish all eight dossier truths.',
  'Le premier mot': 'The first word',
  'Atteindre la fin secrète.': 'Reach the secret ending.',
  'Toutes les voix': 'All voices',
  'Découvrir les onze fins.': 'Discover all eleven endings.',
  'Découvrir les neuf fins.': 'Discover all eleven endings.',
  'Déchiffrer l’impossible': 'Decipher the impossible',
  'Traiter jusqu’au bout un appel marqué impossible.': 'Handle an impossible-marked call to the end.',
  'Les secours sont en route': 'Help is on the way',
  'Envoyer les pompiers ou une ambulance à Yanis Kaddour, blessé dans le fossé.': 'Send firefighters or an ambulance to Yanis Kaddour, hurt in the ditch.',
  'Sans la fuir': 'Without fleeing her',
  'Comprendre la silhouette : emprise < 4, nom lu et 4 signes compris.': 'Understand the figure: hold < 4, name read and 4 signs understood.',
  'Bande originale': 'Original soundtrack',
  'Écouter toutes les bandes magnétiques du centre.': 'Listen to every magnetic tape in the centre.',
  'Toute la paperasse': 'All the paperwork',
  'Lire tous les documents du centre, y compris celui qui n’existe pas.': 'Read every document in the centre, including the one that does not exist.',
  'Carnet complet': 'Complete notebook',
  'Rassembler tous les indices, échos de Nouvelle partie + compris.': 'Collect every clue, including New Game + echoes.',
  'Deuxième écoute': 'Second listen',
  'Lancer une Nouvelle partie + après avoir obtenu une fin.': 'Start a New Game + after reaching an ending.',
  'La ligne oubliée': 'The forgotten line',
  'Répondre à l’appel qui n’existe sur aucun standard.': 'Answer the call that exists on no switchboard.',
  'La lettre de Nora': 'Nora’s letter',
  'Lire le document caché qui change le sens d’Inès.': 'Read the hidden document that changes Inès’s meaning.',
  'Le dernier message': 'The last message',
  'Écouter le message laissé après la meilleure fin.': 'Listen to the message left after the best ending.',
  // ── Fins (9) ──────────────────────────────────────────────────────────
  'DÉCONNEXION': 'DISCONNECTED',
  'Vous avez raccroché. La ligne, non.': 'You hung up. The line did not.',
  'Vous arrachez la fiche de la ligne 0 et quittez Bellgrave. La ligne vous retrouve chez vous, un mardi à 02:14.': 'You rip out line 0’s plug and leave Bellgrave. The line finds you at home, on a Tuesday at 02:14.',
  'Au local technique, choisir « Arracher la fiche de la ligne 0 et sortir du bâtiment ».': 'In the technical room, choose “Rip out line 0’s plug and leave the building”.',
  'Au local technique, il reste toujours la porte de sortie. La ligne vous suivra peut-être.': 'In the technical room, the exit door is always there. The line might follow you.',
  'LA MAUVAISE LIGNE': 'THE WRONG LINE',
  'Ils vous ont proposé de rester. Vous avez accepté.': 'They offered you a place to stay. You accepted.',
  'Vous remettez le dossier à Kessler et acceptez son poste. Un nouveau visage s’assoit au poste 04.': 'You hand the file to Kessler and accept his job. A new face sits at desk 04.',
  'Appeler Kessler au local technique et accepter sa proposition.': 'Call Kessler from the technical room and accept his offer.',
  'Kessler cherche quelqu’un de stable au poste 04. Laissez-lui le dossier.': 'Kessler wants someone steady at desk 04. Leave him the file.',
  'LE DERNIER MESSAGE': 'THE LAST MESSAGE',
  'Vous avez libéré Ilya. Il manquait une voix.': 'You freed Ilya. One voice was missing.',
  'Vous rejouez l’appel d’Ilya à sa fille. Il sort du local ; le centre, lui, ne s’éteint pas.': 'You replay Ilya’s call to his daughter. He leaves the room; the centre stays on.',
  'Rejouer l’appel d’Ilya jusqu’au bout depuis le local technique.': 'Replay Ilya’s call to the end from the technical room.',
  'La voix de Maëlle tient dans une bande. Rendez-la à Ilya.': 'Maëlle’s voice fits on one tape. Give it back to Ilya.',
  'LE RELAIS': 'THE RELAY',
  'Vous avez pris la place. Le central vous garde.': 'You took the place. The switchboard keeps you.',
  'Vous branchez votre voix dans la bâtie et prenez la place de la ligne 0.': 'You plug your voice into the rack and take line 0’s place.',
  'Prendre sa place et devenir la voix qui répond.': 'Take her place and become the voice that answers.',
  'La chaise technique tend les bras. Asseyez-vous et décrochez.': 'The technical chair reaches out. Sit down and pick up.',
  'LE PREMIER MOT': 'THE FIRST WORD',
  'Fin secrète — l’appel de 2011 est fermé.': 'Secret ending — the 2011 call is closed.',
  'La meilleure fin : vous dites à l’enfant les mots qu’il attend depuis 2011 et la ligne 0 se ferme.': 'The best ending: you tell the child the words he has waited for since 2011 and line 0 closes.',
  'Réunir les cinq indices secrets, écouter la bande complète, retrouver Ilya, puis dire « Je suis là ».': 'Gather the five secret clues, listen to the complete tape, find Ilya, then say “I am here”.',
  'La machine attend une phrase d’enfant. Il faut avoir écouté la face B et retrouvé Ilya.': 'The machine waits for a child’s sentence. You must have heard side B and found Ilya.',
  'ELLE A PRIS LE POSTE': 'SHE TOOK THE DESK',
  'Fin mauvaise — la silhouette a gagné.': 'Bad ending — the figure won.',
  'La silhouette s’assoit au poste 04 à votre place. La ronde recommence sans vous.': 'The figure sits at desk 04 in your place. The rounds start again without you.',
  'Laisser l’emprise atteindre 4/4 (signes ignorés ou confrontations) puis céder au local technique.': 'Let the hold reach 4/4 (ignored signs or confrontations), then give in at the technical room.',
  'Ignorez les signes, laissez le froid monter, et le poste 04 finira par se libérer.': 'Ignore the signs, let the cold rise, and desk 04 will eventually free itself.',
  'LA RONDE': 'THE ROUNDS',
  'Fin cachée — vous l’avez comprise sans la fuir.': 'Hidden ending — you understood her without fleeing.',
  'Vous décrochez, appelez Nora par son nom et faites la ronde avec elle jusqu’à l’aube.': 'You pick up, call Nora by her name and walk the rounds with her until dawn.',
  'Emprise < 4, avoir vu la silhouette de près, lire son nom et au moins 4 signes, puis faire la ronde.': 'Hold < 4, see the figure up close, read her name and at least 4 signs, then walk the rounds.',
  'Lisez les signes sans laisser l’emprise monter. Le nom est écrit dans la buée du couloir.': 'Read the signs without letting the hold rise. The name is written in the corridor fog.',
  'Fin secrète — la ligne 0 a enfin une voix vivante.': 'Secret ending — line 0 finally has a living voice.',
  'Vous avez écouté les cinq appels de la ligne 2, réuni les preuves, compris Nora et refait la ronde. Au local technique, vous répondez à la ligne 0 avec vos propres mots : la boucle se referme, et la dernière sonnerie s’éteint.': 'You listened to all five calls of line 2, gathered the evidence, understood Nora and walked the rounds. In the technical room, you answer line 0 with your own words: the loop closes and the last ring fades.',
  'Répondre avec écoute aux cinq appels optionnels (ligne 2, nuits 2 à 6), obtenir leurs cinq indices, réunir les cinq indices secrets + la bande 2011 + Ilya, comprendre la silhouette (emprise < 4, 4 signes lus, Nora nommée) puis, à la finale, choisir « Ici le poste quatre » et raccrocher.': 'Answer the five optional calls with care (line 2, nights 2 to 6), get their five clues, gather the five secret clues + the 2011 tape + Ilya, understand the figure (hold < 4, 4 signs read, Nora named), then at the finale choose “Desk four here” and hang up.',
  'Chaque nuit, la ligne 2 appelle. Écoutez-la jusqu’au bout. Puis faites ce que Nora attend : comprenez-la sans la fuir, et répondez enfin avec vos mots.': 'Every night, line 2 calls. Listen to it to the end. Then do what Nora waits for: understand her without fleeing, and finally answer with your own words.',
  'Au toit, vous tournez la clé du standard. Les six lignes se rallument une à une : le centre 911 répond de nouveau, pour les vivants comme pour ceux qui n’avaient jamais eu de réponse.': 'On the roof, you turn the switchboard key. The six lines light up one by one: the 911 centre answers again, for the living and for those who never got an answer.',
  'Terminer la nuit 7 « La nuit blanche », monter sur le toit et tourner la clé du standard.': 'Complete night 7, “The White Night”, climb to the roof and turn the switchboard key.',
  'La nuit blanche n’est pas une fin ordinaire : montez au toit et rallumez le standard.': 'The White Night is no ordinary ending: climb to the roof and relight the switchboard.',
  // ── v5.2 — Dossier : lieux, appels et indices de la nuit 7 ────────────
  'Cage d’escalier': 'Stairwell',
  'Niveau 2 — accès toit': 'Level 2 — roof access',
  'L’escalier de service monte au-dessus du palier jusqu’au toit. Treize marches, une lucarne pâle et une comptine que quelqu’un compte à voix basse. C’est ici que le badge de la continuité attend, entre deux paliers qui n’existent pas.':
    'The service staircase climbs above the landing to the roof. Thirteen steps, a pale skylight, and a rhyme somebody counts under their breath. This is where the continuity badge waits, between two landings that do not exist.',
  'Le toit': 'The roof',
  'Niveau 2 — terrasse technique': 'Level 2 — technical terrace',
  'La terrasse du centre, sous la neige de la nuit blanche : l’antenne, les conduits et le vieux standard de 1974. C’est depuis le toit que la ligne 0 peut être rallumée, ou laissée éteinte pour de bon.':
    'The centre’s terrace, under the snow of the white night: the antenna, the ducts and the old 1974 switchboard. It is from the roof that line 0 can be relit, or left off for good.',
  'Le standard se réveille': 'The switchboard wakes',
  'Standard 1974 — 00 00': '1974 switchboard — 00 00',
  'La nuit blanche s’ouvre sur un appel du standard manuel de 1974. Personne n’a composé ce numéro : la vieille plaque s’allume seule et une voix de standardiste demande si l’on veut « reprendre la ligne ».':
    'The white night opens with a call from the 1974 manual switchboard. Nobody dialled that number: the old plate lights up by itself and an operator’s voice asks whether you want to “take the line back”.',
  'L’enfant qui compte': 'The counting child',
  'Cage d’escalier — 04 11': 'Stairwell — 04 11',
  'Depuis la cage d’escalier, un enfant compte les marches : treize, puis treize encore. Il demande à l’opérateur de ne pas raccrocher avant que le compte soit juste.':
    'From the stairwell, a child counts the steps: thirteen, then thirteen again. He asks the operator not to hang up before the count is right.',
  'La standardiste de 1974': 'The 1974 switchboard operator',
  'Mme Arnaud — standardiste': 'Mrs Arnaud — switchboard operator',
  'Mme Arnaud tenait le standard manuel en 1974. Elle explique comment rallumer la ligne 0 sans brûler le bâtiment, et ce qu’il en coûte de laisser le standard s’éteindre.':
    'Mrs Arnaud ran the manual switchboard in 1974. She explains how to relight line 0 without burning the building, and what it costs to let the switchboard go dark.',
  'L’appel sortant': 'The outgoing call',
  'Ligne sortante — 9': 'Outgoing line — 9',
  'Pour la première fois, la ligne 0 permet un appel sortant. Au bout du fil, le standard de secours de Bellgrave, en 2011, décroche enfin.':
    'For the first time, line 0 allows an outgoing call. At the other end, Bellgrave’s emergency switchboard, in 2011, finally picks up.',
  'Minuit blanc': 'White midnight',
  'Nora appelle à minuit pile, depuis le poste 04 de 2011. Elle ne demande rien : elle vérifie seulement que quelqu’un répond encore, et que son fils n’a pas pris la ligne.':
    'Nora calls at midnight sharp, from desk 04 in 2011. She asks for nothing: she only checks that somebody still answers, and that her son has not taken the line.',
  'Le dernier standard': 'The last switchboard',
  'Le standard': 'The switchboard',
  'Le standard parle avec toutes les voix qu’il a gardées. Il propose un dernier choix : tourner la clé et rallumer, ou redescendre et laisser la nuit blanche se refermer.':
    'The switchboard speaks with every voice it has kept. It offers one last choice: turn the key and relight, or go back down and let the white night close.',
  'La comptine des treize marches': 'The thirteen-step rhyme',
  'Dans la cage d’escalier, un enfant compte les marches : « Treize marches, minuit blanc, le standard compte en montant. » Il y en avait douze avant la nuit blanche. La treizième mène au palier du standard, puis au toit.':
    'In the stairwell, a child counts the steps: “Thirteen steps, white midnight, the switchboard counts as it climbs.” There were twelve before the white night. The thirteenth leads to the switchboard landing, then to the roof.',
  'Le registre de Mme Arnaud': 'Mrs Arnaud’s register',
  'Mme Arnaud a tenu le standard de Bellgrave de 1974 à 2011. Quatre fiches reviennent chaque nuit blanche : 04 (vous), 11 (l’enfant de la cage), 13 (le toit) et 00 (le standard). On ne rallume pas le standard pour les morts, mais pour que les vivants répondent.':
    'Mrs Arnaud ran the Bellgrave switchboard from 1974 to 2011. Four cards return every white night: 04 (you), 11 (the child in the stairwell), 13 (the roof) and 00 (the switchboard). The switchboard is not relit for the dead, but so that the living answer.',
  'La ligne sortante 9': 'Outgoing line 9',
  'Le poste 04 possède une ligne sortante unique, numéro 9. Elle n’appelle que vous-même, ou le toit si l’on bascule l’appel vers la fiche 13. Le standard enregistre chaque voix qui accepte d’aller au bout.':
    'Desk 04 has a single outgoing line, number 9. It only calls yourself, or the roof if the call is switched to card 13. The switchboard records every voice that agrees to go all the way.',
  'La voix de Nora à 02:14': 'Nora’s voice at 02:14',
  'Nora Vasseur a appelé le poste 04 à 02:14 pendant la nuit blanche. Elle dit que le standard s’allume avec quelqu’un qui reste, pas avec du courant. Elle a laissé une clé dans le bureau : elle ne sert à ouvrir aucune porte, mais à rallumer les lignes.':
    'Nora Vasseur called desk 04 at 02:14 during the white night. She says the switchboard lights up with someone who stays, not with current. She left a key in the office: it opens no door, but it relights the lines.',
  'LE DERNIER APPEL': 'THE LAST CALL',
  'Terminer la nuit 7 « La nuit blanche ».': 'Complete night 7, “The White Night”.',
  'Le standard rallume': 'The switchboard wakes',
  'Atteindre la 9e fin : rallumer le standard depuis le toit.': 'Reach the 9th ending: relight the switchboard from the roof.',
  'Contre-la-montre': 'Against the clock',
  'Boucler une nuit avec le chronomètre actif.': 'Finish a night with the stopwatch active.',
  'Six nuits d’affilée': 'Six nights in a row',
  'Obtenir le badge des six nuits classiques bouclées d’affilée.': 'Earn the badge for completing the six classic nights in a row.',
  'Course parfaite': 'Perfect run',
  'Terminer une partie complète chronométrée, de la nuit 1 à la fin.': 'Finish one complete timed run, from night 1 to an ending.',
  'Cartographe de Bellgrave': 'Cartographer of Bellgrave',
  'Ouvrir le plan interactif du Dossier Bellgrave.': 'Open the interactive map of the Bellgrave Dossier.',
  'Nora Vasseur — 04': 'Nora Vasseur — 04',
  // ── v5.3 — LA MAISON ENTIÈRE : profils, anomalies, Inès ──────────────
  'LA VEILLEUSE': 'THE WATCH',
  'LA DEUXIÈME VOIX': 'THE SECOND VOICE',
  'Fin alternative d’Inès — trois annotations, une place tenue.': 'Inès’s alternate ending — three annotations, a place kept.',
  'Inès ne raccroche pas : elle s’assoit à la veilleuse, écrit ce que les appelants ne disent pas, et tient la ligne jusqu’au matin.': 'Inès does not hang up: she sits watch, writes down what callers do not say, and keeps the line until morning.',
  'Jouer Inès et réunir les annotations des nuits 1, 3 et 5 (L’enfant qui compte, La bobine 6, La chaise de veille), puis choisir « Tenir la veilleuse » à la finale.': 'Play as Inès and gather the night 1, 3 and 5 annotations (The child who counts, Reel 6, The watch chair), then choose “Hold the watch” at the finale.',
  'Avec Inès, notez ce que chaque nuit vous dit vraiment : l’enfant, la bande, la chaise de veille.': 'As Inès, write down what each night really tells you: the child, the tape, the watch chair.',
  'Inès pose le combiné sur le bureau sans raccrocher. Elle ouvre son carnet à la dernière page et écrit : « Ce soir, personne ne répond seul. »': 'Inès lays the handset on the desk without hanging up. She opens her notebook to the last page and writes: “Tonight, no one answers alone.”',
  'Les appels continuent de tomber. Elle les prend un par un, note le nom de l’enfant, la bobine 6, la chaise de veille. La ligne 0 cesse de gronder : elle a une veilleuse.': 'Calls keep coming in. She takes them one by one, writes the child’s name, reel 6, the watch chair. Line 0 stops growling: it has a watch.',
  'Au matin, Kessler trouve le poste 04 tenu par une écriture fine. Sur la première page : « La ligne reste ouverte. Inès veille. »': 'In the morning, Kessler finds desk 04 held by fine handwriting. On the first page: “The line stays open. Inès watches.”',
  'Fin alternative d’Inès — deux voix sur la même ligne.': 'Inès’s alternate ending — two voices on the same line.',
  'Inès partage la ligne 0 avec Léo : l’un écoute, l’autre répond. La machine ne sait plus à qui parler, et se tait.': 'Inès shares line 0 with Léo: one listens, the other answers. The machine no longer knows whom to speak to, and falls silent.',
  'Jouer Inès et réunir les annotations des nuits 2, 4 et 6 (La place vide, Le couloir de 2011, La promesse du poste 04), puis choisir « Répondre à deux voix » à la finale.': 'Play as Inès and gather the night 2, 4 and 6 annotations (The empty place, The 2011 corridor, The desk 04 promise), then choose “Answer in two voices” at the finale.',
  'Avec Inès, notez la place vide, le couloir de l’incendie et la promesse du poste 04.': 'As Inès, write down the empty place, the fire corridor and the desk 04 promise.',
  'Inès décroche le téléphone noir et le tend à Léo. Elle garde le combiné contre son oreille, la main posée sur la sienne.': 'Inès picks up the black phone and holds it out to Léo. She keeps the handset to her ear, her hand on his.',
  'Quand l’enfant demande « Tu es là ? », deux voix répondent ensemble : « Oui. » La ligne 0 hésite, cherche une seule bouche, n’en trouve pas.': 'When the child asks “Are you there?”, two voices answer together: “Yes.” Line 0 hesitates, looks for a single mouth, finds none.',
  'Le standard s’éteint doucement, ligne après ligne. Sur le carnet d’Inès, une phrase barrée puis réécrite : « On a répondu à deux. »': 'The switchboard goes dark softly, line after line. In Inès’s notebook, a crossed-out sentence rewritten: “We answered together.”',
  'Faille dans le décor': 'Crack in the set',
  'Repérer une anomalie pendant une nuit rejouée.': 'Spot one anomaly during a replayed night.',
  'Les vingt et une failles': 'Twenty-one cracks',
  'Repérer les 21 anomalies : trois par nuit, des nuits 1 à 7.': 'Spot all 21 anomalies: three per night, nights 1 to 7.',
  'La voix d’Inès': 'Inès’s voice',
  'Terminer une nuit des nuits 1 à 6 avec Inès.': 'Complete a night from nights 1 to 6 as Inès.',
  'Carnet d’Inès': 'Inès’s notebook',
  'Noter les six observations du carnet d’Inès, une par nuit.': 'Write all six Inès notebook observations, one per night.',
  'Une autre version': 'Another version',
  'Atteindre l’une des deux fins alternatives d’Inès.': 'Reach one of Inès’s two alternate endings.',
  'Trois maisons': 'Three houses',
  'Ouvrir une session sur chacun des trois profils de sauvegarde.': 'Open a session on each of the three save profiles.',
  'Anomalie non repérée': 'Anomaly not spotted',
  'Carnet de nuit': 'Night notebook',
  'L’objet déplacé': 'The moved object',
  'L’appel sans ligne': 'The lineless call',
  'La pièce qui change': 'The shifting room',
  'Le texte corrigé': 'The corrected text',
  'LA MAISON ENTIÈRE — ÉDITION 5.3': 'THE WHOLE HOUSE — EDITION 5.3',
  'Changer de profil': 'Switch profile',
  'Choisir ce profil': 'Choose this profile',
  'Continuer avec ce profil': 'Continue with this profile',
  'Renommer': 'Rename',
  'Exporter': 'Export',
  'Importer': 'Import',
  'Supprimer': 'Delete',
  'Supprimer ce profil ?': 'Delete this profile?',
  'Renommer le profil': 'Rename profile',
  'Importer ce profil ?': 'Import this profile?',
  'Anomalies': 'Anomalies',
  'Anomaly spotted': 'Anomaly spotted',
  'Anomalie repérée': 'Anomaly spotted',
  'Mode Anomalies': 'Anomaly mode',
  'Incarner Léo': 'Play as Léo',
  'Incarner Inès': 'Play as Inès',
  'Débloquer Inès — fin 3': 'Unlock Inès — ending 3',
  'DÉBLOQUÉE': 'UNLOCKED',
  'VERROUILLÉE': 'LOCKED',
  'CHOIX DU PERSONNAGE': 'CHARACTER SELECT',
  'PROFILS DE SAUVEGARDE': 'SAVE PROFILES',
};

/** Traduit un texte français simple (menu, paramètres, succès, fins, plan). */
export function translateText(fr: string): string {
  if (current === 'fr') return fr;
  const key = fr.trim();
  if (!key) return fr;
  if (EN[key]) return fr.replace(key, EN[key]);
  if (contentEn[key]) return fr.replace(key, contentEn[key]);
  // Titres dynamiques : « FIN 01 », « SUCCÈS 12 », « Nuit 3 — ... », « 7 / 9 FINS ».
  const mFin = /^FIN (\d+)$/.exec(key);
  if (mFin) return fr.replace(key, `ENDING ${mFin[1]}`);
  const mAch = /^SUCCÈS (\d+)$/.exec(key);
  if (mAch) return fr.replace(key, `ACHIEVEMENT ${mAch[1]}`);
  const mNight = /^NUIT (\d+) — (.+)$/.exec(key);
  if (mNight) {
    const title = NIGHT_TITLES_EN[mNight[2]] ?? mNight[2];
    return fr.replace(key, `NIGHT ${mNight[1]} — ${title}`);
  }
  const mNight2 = /^Nuit (\d+) — (.+)$/.exec(key);
  if (mNight2) {
    const title = NIGHT_TITLES_EN[mNight2[2]] ?? mNight2[2];
    return fr.replace(key, `Night ${mNight2[1]} — ${title}`);
  }
  if (key === 'FINS') return fr.replace(key, 'ENDINGS');
  return fr;
}

export const NIGHT_TITLES_EN: Record<string, string> = {
  'LE PREMIER APPEL': 'THE FIRST CALL',
  'LA VOIX DANS LE MUR': 'THE VOICE IN THE WALL',
  'LES BANDES DE 2011': 'THE 2011 TAPES',
  'TOUTES LES LIGNES': 'ALL LINES',
  'NE PAS RACCROCHER': 'DO NOT HANG UP',
  'LE DERNIER APPEL': 'THE LAST CALL',
  'LA NUIT BLANCHE': 'THE WHITE NIGHT',
};

// ── v5.4 — localisation des données en place ────────────────────────────────
const ORIGINALS = new WeakMap<object, Map<string, string>>();
const TECHNICAL_KEYS = new Set([
  'id', 'folder', 'requires', 'clue', 'doc', 'recording', 'line', 'room', 'next', 'start', 'tone', 'who',
  'type', 'value', 'spot', 'kind', 'flag', 'notFlag', 'ending', 'art', 'sfx', 'fx', 'tag', 'variant',
  'flags', 'duration', 'night', 'stress', 'relation', 'endingId', 'to',
]);

function backupFor(obj: object): Map<string, string> {
  let backup = ORIGINALS.get(obj);
  if (!backup) {
    backup = new Map<string, string>();
    ORIGINALS.set(obj, backup);
  }
  return backup;
}

function localizeWalk(value: unknown, seen: WeakSet<object>): void {
  if (!value || typeof value !== 'object') return;
  if (seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    const backup = backupFor(value);
    for (let i = 0; i < value.length; i++) {
      const item = value[i];
      const key = String(i);
      if (typeof item === 'string') {
        if (!backup.has(key)) backup.set(key, item);
        const fr = backup.get(key) as string;
        value[i] = current === 'en' ? tr(fr) : fr;
      } else if (item && typeof item === 'object') {
        localizeWalk(item, seen);
      }
    }
    return;
  }
  const obj = value as Record<string, unknown>;
  const backup = backupFor(obj);
  for (const key of Object.keys(obj)) {
    if (TECHNICAL_KEYS.has(key) || key.endsWith('En')) continue;
    const v = obj[key];
    if (typeof v === 'string') {
      if (!backup.has(key)) backup.set(key, v);
      const fr = backup.get(key) as string;
      obj[key] = current === 'en' ? tr(fr) : fr;
    } else if (v && typeof v === 'object') {
      localizeWalk(v, seen);
    }
  }
}

/** Localise récursivement un objet ou tableau de données en place (EN actif, FR restaure). */
export function localizeObject<T>(value: T): T {
  if (!value || typeof value !== 'object') return value;
  localizeWalk(value, new WeakSet<object>());
  return value;
}

/** Applique la langue à un objet déjà localisé (mêmes originaux sauvegardés). */
export function refreshObjectLocale<T>(value: T): T {
  return localizeObject(value);
}

/** Applique la langue au DOM (nœuds texte + attributs accessibles). */
export function applyI18n(root: ParentNode): void {
  if (current === 'fr' || typeof document === 'undefined') return;
  const doc = root.ownerDocument ?? document;
  const walker = doc.createTreeWalker(root as Node, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let n: Node | null = walker.nextNode();
  while (n) {
    nodes.push(n as Text);
    n = walker.nextNode();
  }
  for (const node of nodes) {
    const parent = node.parentElement;
    if (!parent || parent.closest('script, style, [data-no-i18n]')) continue;
    const raw = node.nodeValue ?? '';
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const out = translateText(trimmed);
    if (out !== trimmed) {
      const lead = raw.slice(0, raw.indexOf(trimmed));
      const tail = raw.slice(raw.indexOf(trimmed) + trimmed.length);
      node.nodeValue = lead + out + tail;
    }
  }
  const els = (root as Element).querySelectorAll ? (root as Element).querySelectorAll('[aria-label],[title],[placeholder]') : [];
  for (const el of Array.from(els)) {
    for (const attr of ['aria-label', 'title', 'placeholder']) {
      const v = el.getAttribute(attr);
      if (!v) continue;
      const out = translateText(v);
      if (out !== v) el.setAttribute(attr, out);
    }
  }
}
