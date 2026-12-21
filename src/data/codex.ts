/**
 * v5.0 — Dossier Bellgrave : fiches humaines, lieux, appels marquants.
 * Les indices et les bandes sont assemblés depuis CLUES et RECORDINGS.
 * Chaque fiche reste masquée et floutée tant que le joueur ne l'a pas découverte.
 */
export interface CodexCharacter {
  id: string;
  name: string;
  role: string;
  text: string;
}

export interface CodexPlace {
  id: string;
  name: string;
  floor: string;
  text: string;
}

export interface CodexCall {
  id: string;
  title: string;
  night: number;
  from: string;
  text: string;
}

export const CODEX_CHARACTERS: CodexCharacter[] = [
  {
    id: 'leo',
    name: 'Léo Vasseur',
    role: 'Opérateur 911 de nuit — poste 04',
    text: 'Vingt et un ans. Il prend le poste de nuit au centre 911 de Bellgrave en novembre 2026. Il a grandi aux Tilleuls ; sa mère, Nora, est morte dans l’incendie du 14 mars 2011. Il n’a jamais su pourquoi personne n’avait répondu à l’appel de cette nuit-là.',
  },
  {
    id: 'ines',
    name: 'Inès Ferrand',
    role: 'Opératrice 911 — poste 02',
    text: 'Collègue de Léo en salle des opérateurs. Elle connaît les consignes, les pauses et les silences du centre. Elle parle peu de sa famille et encore moins de la ligne 0. Selon les nuits, elle reste jusqu’à l’aube ou elle coupe son badge.',
  },
  {
    id: 'sonia',
    name: 'Sonia Varga',
    role: 'Opératrice surveillance — ligne interne 03',
    text: 'Elle tient la salle de surveillance et les caméras. En 2026, elle remarque que le poste 04 apparaît occupé sur la caméra 3 avec un horodatage de 2011. Elle garde une copie de la bande avant de quitter Bellgrave.',
  },
  {
    id: 'kessler',
    name: 'Roland Kessler',
    role: 'Superviseur de site',
    text: 'Il a trente-sept ans en 2011 et signe déjà les feuilles de service de l’unité de nuit. En 2026, il gère les plannings, le stylo SUTURE et les dossiers qu’on ne rouvre pas. Il propose à Léo de rester, avec un badge bleu et un poste de superviseur adjoint.',
  },
  {
    id: 'ilya',
    name: 'Ilya Voss',
    role: 'Ancien opérateur du poste 04 — porté disparu',
    text: 'Opérateur de nuit, père de Maëlle. Il a quitté son poste le 3 septembre 2026 sans préavis. On le retrouve dans le local technique, les doigts en sang, branché sur la ligne 0. Il refuse de prononcer les mots que la machine attend.',
  },
  {
    id: 'nora',
    name: 'Nora Vasseur',
    role: 'Mère de Léo — morte le 14 mars 2011',
    text: 'Elle habitait au troisième étage de la résidence des Tilleuls avec son fils de six ans. Elle est morte dans l’incendie. Depuis, une silhouette pâle refait la ronde dans Bellgrave : elle compte les pièces et vérifie que quelqu’un répond encore. Son prénom s’écrit dans la buée du couloir.',
  },
  {
    id: 'helene',
    name: 'Hélène Ferrand',
    role: 'Voisine des Tilleuls en 2011 — 74 ans',
    text: 'Elle a gardé Léo le soir de l’incendie et signé une décharge pour SUTURE. Elle a reçu 3 000 euros qu’elle n’a jamais dépensés. En 2026, elle appelle le poste 04 pour dire ce qu’elle sait de la ligne 0 et de la nuit du 14 mars.',
  },
  {
    id: 'adele',
    name: 'Adèle Fontaine',
    role: 'Appelante décédée le 4 août 2026',
    text: 'Une voix identique à celle de ses appels de 2024 revient sur la ligne pendant la nuit du 14 au 15 novembre 2026. Elle parle d’un autre monsieur, de Joseph, et d’une porte qui claque. Sa fiche 911 a été remplie par une morte.',
  },
  {
    id: 'milo',
    name: 'Milo Dufresne',
    role: 'Habitant des Tilleuls — 8 ans',
    text: 'Il appelle seul depuis la résidence des Tilleuls, bâtiment D. Derrière le radiateur de la cuisine, un bruit compte jusqu’à quatorze. Il compte lui aussi pour ne pas avoir peur. Sa mère fait changer le radiateur ; le nouveau ne sait compter que jusqu’à midi.',
  },
  {
    id: 'yanis',
    name: 'Yanis Kaddour',
    role: 'Témoin de la route de Mireval — 19 ans',
    text: 'Retrouvé dans le fossé après le pont des Tilleuls. Une camionnette blanche de SUTURE l’a forcé à sortir de la route, puis a retiré sa plaque. Il a lu le numéro à l’envers dans son rétroviseur : 2011.',
  },
  {
    id: 'suzanne',
    name: 'Suzanne Delcourt',
    role: 'Ancienne standardiste du central — 86 ans',
    text: 'Elle a travaillé sur le central manuel de Bellgrave avant sa fermeture. Chaque soir, son téléphone sonne à 23 h 41 : l’heure exacte de l’appel de 2011. Elle ne décroche plus. Elle dit que quelqu’un a fini par répondre.',
  },
  {
    id: 'nadia',
    name: 'Nadia Kervella',
    role: 'Appelante du premier accident — route 9',
    text: 'Elle signale un accident sur la route 9 pendant la première nuit. Sa voix tremble, mais elle reste en ligne et suit les consignes. Elle donne le tempo de la nuit : écouter d’abord, transmettre ensuite.',
  },
  // ── v5.7 — nouveaux personnages (appels sortants et nuit 8) ────────────────
  {
    id: 'rondeau',
    name: 'Brigadier Rondeau',
    role: 'Commissariat de Bellgrave — accueil des plaintes',
    text: 'Brigadier au commissariat de Bellgrave. Il répond aux appels sortants du poste 04 et refuse de rouvrir le dossier de l’incendie des Tilleuls, classé « accident électrique » en 2011. Toute demande à ce sujet est renvoyée à SUTURE Télécoms.',
  },
  {
    id: 'maelle',
    name: 'Maëlle Voss',
    role: 'Fille d’Ilya Voss — voix sur bande',
    text: 'La fille d’Ilya Voss. Sa voix tient sur la bande que Léo rejoue dans le local technique pour libérer Ilya. Elle est aussi la raison pour laquelle Ilya refuse de raccrocher : il n’a jamais réussi à lui dire qu’il était là.',
  },
  {
    id: 'technicien',
    name: 'Technicien SUTURE',
    role: 'Transfert des lignes — 20 novembre 2026, 06 h 00',
    text: 'Il arrive au centre 911 de Bellgrave à six heures avec une caisse à outils pour couper les lignes une à une. Kessler lui a transmis l’ordre de fermeture. Sur la ligne 0, il hésite : le fil est tiède, puis froid.',
  },
  {
    id: 'voix_standard',
    name: 'La voix du standard',
    role: 'Standard de 1974 — vingt fiches, une cire',
    text: 'La voix très ancienne et polie qui répond au poste 04 depuis la nuit 0. Elle ne répète pas les voix : elle les garde. Pendant la nuit 8, elle explique la fiche seize et attend qu’un opérateur accepte la relève.',
  },

  {
    id: 'claire',
    name: 'Claire Delcourt',
    role: 'Archiviste municipale — petite-fille de Suzanne Delcourt',
    text: 'Elle a numérisé les bandes de 2011 et reconnaît, sur l’appel 4 de la nuit 9, la voix de sa grand-mère Suzanne. C’est elle qui dépose le carton « Bellgrave 14/03/2011 » aux archives et qui guide Léo vers la salle du fil.',
  },
  {
    id: 'ligne_controle',
    name: 'La ligne de contrôle',
    role: 'Voix SUTURE — nuit 9',
    text: 'Après la fermeture du centre, cette ligne SUTURE appelle encore le poste 04. Elle enregistre les six appels sortants, transforme chaque numéro en nœud et annonce huit appels entrants. Au dernier appel, elle laisse Léo relier les lignes ou couper le fil.',
  },
  {
    id: 'archiviste_nuit',
    name: 'L’archiviste de nuit',
    role: 'Dépôt SUTURE — salle 3',
    text: 'Voix du dépôt SUTURE, elle sort le carton de 2011 et lit le plan de dérivation : toutes les lignes du 911 passaient par un standard de secours, la salle du fil, et par le numéro d’origine du commissariat, 08 17 00.',
  },
  {
    id: 'standard_secours',
    name: 'La voix du standard de secours',
    role: 'Salle du fil — standard de secours',
    text: 'Huit numéros et six lignes tenus par une seule main. Cette voix du standard de secours explique que le fil relie les vivants, les disparus de 2011 et le standard : le relier rend la ligne à ceux qui y sont restés accrochés.',
  },
  // ── v5.9 — nouveaux personnages (nuit 10 « L'émetteur ») ──────────────────
  {
    id: 'emetteur',
    name: "L’Émetteur",
    role: 'Émetteur de secours SUTURE — 04,4 MHz',
    text: "Installé en mars 2011 dans l’ancien studio du sous-sol, cet émetteur devait relayer les lignes coupées. Il a enregistré l’appel de Nora Vasseur le 14 mars 2011 à 23 h 41 et diffuse sa voix en boucle sur 04,4 MHz. La nuit 10 permet de l’éteindre ou d’y diffuser la vérité.",
  },
  {
    id: 'nora_emission',
    name: "Nora Vasseur — voix de l’émission",
    role: 'Standardiste du 14 mars 2011 — boucle 04,4 MHz',
    text: "La voix qui tourne sur 04,4 MHz est l’enregistrement de Nora Vasseur au standard, le 14 mars 2011 à 23 h 41 : « Ici Nora, je suis au standard, quelqu’un m’entend ? » Sa fille Maëlle a grandi avec cette boucle pour seule berceuse.",
  },
  {
    id: 'directeur_suture',
    name: 'Directeur de la continuité SUTURE',
    role: 'Cellule de continuité — ordre de 2011',
    text: "Responsable de la cellule qui a laissé l’appel de Nora se perdre puis a ordonné au technicien de ne pas toucher à l’émetteur. Pour SUTURE, la porteuse 04,4 MHz est une preuve à garder cachée, pas un appel à transmettre.",
  },
  {
    id: 'antenniste',
    name: 'Antenniste de Bellgrave',
    role: 'Entretien du toit et du relais de Mireval — nuit 10',
    text: "L’antenniste qui a installé le relais de Mireval en 2011. Il explique dans l’appel 3 de la nuit 10 que l’antenne du toit relaie la porteuse 04,4 MHz jusque dans toutes les lignes du centre. Son boîtier est soudé : impossible de le couper à la main.",
  },
  // ── v6.0 — nouveaux personnages (nuit 11 « La dernière nuit ») ─────────────
  {
    id: 'nora_derniere_ligne',
    name: 'Nora Vasseur — dernière ligne',
    role: 'Voix rendue — nuit 11, 02 h 14',
    text: "Sur la dernière ligne de la nuit 11, la voix de Nora n’est plus une boucle : elle demande à Léo qui il est. Elle ne veut pas qu’il réponde comme un opérateur, mais qu’il dise son nom et le sien.",
  },
  {
    id: 'leo_derniere_nuit',
    name: 'Léo Vasseur — dernière nuit',
    role: 'Opérateur du poste 04 — conclusion de la saison 1',
    text: "Léo a grandi aux Tilleuls ; Nora a tenu la porte de l’escalier pour le laisser sortir en 2011, et Ilya l’a confié à Hélène Ferrand. La nuit 11 lui demande de rendre la voix, de relier les sept fils justes et de dire son nom.",
  },
];

export const CODEX_PLACES: CodexPlace[] = [
  {
    id: 'accueil',
    name: 'Accueil',
    floor: 'Niveau 0 — entrée sud',
    text: 'Le hall d’entrée du centre 911, entre la baie vitrée et le comptoir de garde. Les visiteurs n’y restent jamais longtemps. C’est le premier lieu que Léo traverse en arrivant, et la dernière porte avant le parking.',
  },
  {
    id: 'salle',
    name: 'Salle des opérateurs',
    floor: 'Niveau 1 — poste 04',
    text: 'La grande salle des standardistes, ses écrans, ses néons et le poste 04. Inès et Sonia y travaillent selon les nuits. C’est ici que le téléphone noir de la ligne 0 apparaît et que tout commence.',
  },
  {
    id: 'couloir',
    name: 'Couloir',
    floor: 'Niveau 1 — circulation',
    text: 'Le couloir relie la salle, le bureau du superviseur, la salle de repos et le palier. La veilleuse des archives s’y éteint parfois toute seule. Sur le mur, la buée porte un prénom quand la silhouette passe.',
  },
  {
    id: 'bureau',
    name: 'Bureau du superviseur',
    floor: 'Niveau 1 — accès restreint',
    text: 'Le bureau de Roland Kessler : buvard, tiroir fermé à clé, stylo SUTURE et chemises en attente. On y trouve les plannings, la clé plate et les traces de ce qui a été signé en 2011.',
  },
  {
    id: 'repos',
    name: 'Salle de repos',
    floor: 'Niveau 1 — pause',
    text: 'Une petite pièce avec un canapé, une table et une photo de Nora posée contre le mur. Les opérateurs y prennent leur pause entre deux appels. C’est aussi là que Sonia laisse parfois une note.',
  },
  {
    id: 'sanitaires',
    name: 'Sanitaires',
    floor: 'Niveau 1 — aile ouest',
    text: 'Les toilettes du personnel. Le miroir s’y couvre de buée même quand l’eau ne coule pas. Les traces mouillées qui sortent du couloir passent souvent par ici.',
  },
  {
    id: 'surveillance',
    name: 'Salle de surveillance',
    floor: 'Niveau 1 — lignes et écoutes',
    text: 'Écrans de caméras, banc d’écoute et magnétophones. Sonia y surveille les couloirs et les lignes. La caméra 3 a enregistré le poste 04 occupé un 14 mars 2011 à 23 h 41.',
  },
  {
    id: 'archives',
    name: 'Archives',
    floor: 'Niveau −1 — accès badge',
    text: 'Des rayonnages de dossiers RH, de rapports municipaux et de registres d’appels. On y retrouve les pièces de 2011 : la fiche de Nora, la décharge d’Hélène Ferrand et les consignes de SUTURE.',
  },
  {
    id: 'technique',
    name: 'Local technique',
    floor: 'Niveau −1 — ligne 0',
    text: 'La pièce de la bâtie de brassage, des câbles et du central manuel. La ligne 0 y aboutit, sur un téléphone noir qui n’existe sur aucun plan. C’est ici qu’Ilya s’est enfermé et que la chaise technique attend.',
  },
  {
    id: 'vestiaire',
    name: 'Vestiaire des opérateurs',
    floor: 'Niveau 1 — aile est',
    text: 'Les casiers du personnel, les badges et les manteaux de nuit. Le casque de Voss y est resté accroché. Une bonne partie des affaires oubliées de 2011 n’a jamais été réclamée.',
  },
  {
    id: 'palier',
    name: 'Palier de l’ascenseur',
    floor: 'Niveau 1 — cage nord',
    text: 'L’ascenseur de service relie les niveaux du centre. Son carnet d’entretien signale des arrêts à des étages qui n’existent pas. La porte s’ouvre parfois sur un couloir qui n’est plus le bon.',
  },
  {
    id: 'sous_sol',
    name: 'Réserve du sous-sol',
    floor: 'Niveau −2 — ancien central',
    text: 'Sous le local technique, une réserve humide et sans fenêtre où dorment l’ancien central de la ville et les caisses de SUTURE. C’est là que Léo se réveille dans la fin « Elle a pris le poste ».',
  },
  {
    id: 'cage',
    name: 'Cage d’escalier',
    floor: 'Niveau 2 — accès toit',
    text: 'L’escalier de service monte au-dessus du palier jusqu’au toit. Treize marches, une lucarne pâle et une comptine que quelqu’un compte à voix basse. C’est ici que le badge de la continuité attend, entre deux paliers qui n’existent pas.',
  },
  {
    id: 'toit',
    name: 'Le toit',
    floor: 'Niveau 2 — terrasse technique',
    text: 'La terrasse du centre, sous la neige de la nuit blanche : l’antenne, les conduits et le vieux standard de 1974. C’est depuis le toit que la ligne 0 peut être rallumée, ou laissée éteinte pour de bon.',
  },
  // ── v5.7 — nouveaux lieux (appels sortants et nuit 8) ──────────────────────
  {
    id: 'commissariat',
    name: 'Commissariat de Bellgrave',
    floor: 'Hors centre — ligne publique',
    text: 'Le commissariat de la ville, joint par le numéro sortant 01 44 08 17 00. Le dossier de l’incendie des Tilleuls y dort sous la mention « accident électrique ». Le brigadier Rondeau y répond, puis conseille de ne pas rappeler.',
  },
  {
    id: 'parking',
    name: 'Parking du centre 911',
    floor: 'Extérieur — sortie de l’escalier de service',
    text: 'Le parking derrière le centre, où Inès attend près de sa voiture à l’aube. C’est par là que descendent Léo et Ilya après la dernière garde, quand le technicien de SUTURE coupe la ligne 0.',
  },
  {
    id: 'standard_1974',
    name: 'Débarras du standard de 1974',
    floor: 'Niveau 0 — derrière la salle des opérateurs',
    text: 'Le réduit où dort le standard en bois de 1974 : vingt fiches, de la cire et une lampe que Kessler n’a jamais éteinte. La dix-septième fiche, marquée d’un trait de cire, attend l’opérateur sortant qui acceptera la relève.',
  },

  {
    id: 'archives_municipales',
    name: 'Archives municipales de Bellgrave',
    floor: 'Hors du centre — nuit 9',
    text: 'Claire Delcourt y travaille et y a numérisé les bandes de 2011. C’est là que le carton « Bellgrave 14/03/2011 » est déposé au matin du 21 novembre 2026, avec la fiche des lignes reliées.',
  },
  {
    id: 'depot_suture',
    name: 'Dépôt SUTURE — salle 3',
    floor: 'Hors du centre — nuit 9',
    text: 'La salle 3 du dépôt SUTURE garde les cartons de l’incendie des Tilleuls. L’archiviste de nuit y ouvre celui de 2011 : six bandes, un plan de dérivation et le numéro manquant 08 17 00.',
  },
  {
    id: 'salle_fil',
    name: 'Salle du fil — standard de secours',
    floor: 'Sous le centre 911 — nuit 9',
    text: 'Standard de secours caché où aboutissent toutes les lignes du centre. Huit branches, un seul fil : au dernier appel, Léo peut relier les huit voix à leur numéro ou couper la ligne pour de bon.',
  },
  // ── v5.9 — nouveaux lieux (nuit 10 « L'émetteur ») ────────────────────────
  {
    id: 'antenne_bellgrave',
    name: 'Antenne relais de Bellgrave',
    floor: 'Toit du centre 911 — nuit 10',
    text: "L’antenne du toit relaie la porteuse 04,4 MHz jusqu’au relais de Mireval, qui la renvoie plus fort dans toutes les lignes du centre. C’est elle qui fait sonner chaque téléphone de Bellgrave à 02 h 14.",
  },
  {
    id: 'studio_044',
    name: 'Studio de la porteuse 04,4 MHz',
    floor: 'Sous-sol du centre 911 — nuit 10',
    text: "Ancien studio de secours SUTURE, derrière la salle du fil. L’émetteur de 2011 y tourne en boucle avec la bande de service de Nora. À 02 h 00, Léo peut y diffuser la vérité ou éteindre la porteuse pour toujours.",
  },
  {
    id: 'relais_mireval',
    name: 'Relais de Mireval',
    floor: 'Colline de Mireval — hors du centre — nuit 10',
    text: "Vieille antenne SUTURE sur la colline de Mireval, reliée au toit du centre 911. Elle reçoit la porteuse 04,4 MHz et la renvoie plus fort. Yanis la voit s’allumer depuis la route dans l’appel 3 de la nuit 10 ; elle s’éteint à 02 h 00 quand la boucle se referme.",
  },
  // ── v6.0 — nouveaux lieux (nuit 11 « La dernière nuit ») ───────────────────
  {
    id: 'hall_derniere_nuit',
    name: 'Hall du centre 911 — 23 h 02',
    floor: 'Rez-de-chaussée du centre 911 — nuit 11',
    text: "Le hall du centre 911 garde une lumière allumée au-dessus du poste 04 pendant la nuit 11. C’est là que le standard noir sonne une dernière fois, avant que la dernière ligne ne se coupe à 02 h 40.",
  },
  {
    id: 'cage_tilleuls_2011',
    name: 'Cage d’escalier des Tilleuls — 2011',
    floor: 'Résidence des Tilleuls — 14 mars 2011 — nuit 11',
    text: "La porte de la cage d’escalier des Tilleuls était bloquée par un meuble la nuit de l’incendie. Nora Vasseur l’a tenue ouverte avec tout son poids pour laisser sortir Léo, six ans. La caméra 3 de la nuit 11 montre cet instant.",
  },
  // ── v6.4 — deux nouveaux lieux (nuit 13 « La relève ») ─────────────────────
  {
    id: 'poste_15',
    name: 'Le poste 15 — standard neuf',
    floor: 'Salle des opérateurs du centre 911 — nuit 13',
    text: "Standard neuf installé pour la garde de la nuit 13. Le poste 15 décroche seul toutes les cinq minutes et répète « Relève en attente, ne pas quitter le poste ». Sa voix vient d’une ligne branchée en dérivation, pas du standard neuf.",
  },
  {
    id: 'quai_relève',
    name: 'Le quai de la relève',
    floor: 'Arrière du centre 911 — nuit 13',
    text: "Quai de service derrière le centre 911, où les fiches de garde changent de main. Hélène Ferrand y trouve une pancarte « Relève » et le mot TILLEULS enfin écrit à l’endroit, après la Deuxième écoute.",
  },
];

export const CODEX_CALLS: CodexCall[] = [
  {
    id: 'n1_c01',
    title: 'Le premier appel',
    night: 1,
    from: 'Berthe Lemoine, 82 ans',
    text: 'Premier appel de la première nuit. Une voix de 82 ans cherche à joindre quelqu’un et parle d’un autre monsieur. Le ton est posé, presque quotidien ; derrière, déjà, la ligne 0 écoute.',
  },
  {
    id: 'n1_c06',
    title: 'Odeur de gaz aux Tilleuls',
    night: 1,
    from: 'Résidence des Tilleuls — bâtiment C',
    text: 'Une odeur de gaz monte dans la cage d’escalier du bâtiment C, 44 rue des Tilleuls. L’adresse de l’enfance de Léo. La standardiste doit choisir entre transmettre vite et vérifier le numéro.',
  },
  {
    id: 'n1_c08',
    title: 'La lumière de la vieille bâtie',
    night: 1,
    from: 'Atelier Bellgrave — Pak, entretien',
    text: 'Pak remonte du sous-sol : une lumière clignote sur la vieille bâtie, celle de la ligne 0. Il n’y a pas de ligne 0 sur les plans de Léo. Elle figure pourtant sur l’ancien central de la ville.',
  },
  {
    id: 'n1_c09',
    title: '« Il est au poste quatre »',
    night: 1,
    from: 'Numéro masqué — voix de femme',
    text: 'Une femme demande à parler à son fils, au poste 04. Elle dit qu’il est petit et qu’il va avoir peur. Derrière sa voix : une cage d’escalier, une alarme lointaine et un crépitement qui n’est pas de la friture.',
  },
  {
    id: 'n2_c01',
    title: 'L’appel du proche décédé',
    night: 2,
    from: 'Camille Roux',
    text: 'Camille Roux déclare avoir reçu un appel d’un proche décédé. La nuit 2 commence par un témoignage que le standard ne sait pas classer : canular, détresse, ou quelque chose qui remonte la ligne.',
  },
  {
    id: 'n2_c05',
    title: 'L’enfant sur une ligne interne',
    night: 2,
    from: 'Appelant — enfant',
    text: 'Un enfant parle sur une ligne interne impossible : aucun poste du centre ne correspond. Sa voix connaît le bâtiment, les couloirs et le nom de gens qu’il ne devrait pas connaître.',
  },
  {
    id: 'n3_c01',
    title: 'Adèle Fontaine, décédée',
    night: 3,
    from: 'Adèle Fontaine — fichier 911',
    text: 'Le fichier affiche Adèle Fontaine, décédée le 4 août 2026. Elle appelle pourtant cette nuit-là, avec la même voix que sur les bandes de 2024. La vérification demandée par le poste 04 ne change rien : la morte parle.',
  },
  {
    id: 'n3_line0',
    title: 'La ligne 0 appelle',
    night: 3,
    from: 'LIGNE 0 — interne',
    text: 'Le standard interne affiche LIGNE 0. Aucun poste du bâtiment ne porte ce numéro. La communication est pourtant établie, avec un souffle que Léo commence à reconnaître.',
  },
  {
    id: 'n4_all_phones',
    title: 'Toutes les lignes à la fois',
    night: 4,
    from: '24 LIGNES',
    text: 'Toutes les lignes du centre sonnent en même temps. Vingt-quatre sonneries, un seul souffle au bout du fil, et l’ordre habituel du standard qui se fissure. C’est le pic de la nuit 4.',
  },
  {
    id: 'n4_c10',
    title: 'La caméra 3',
    night: 4,
    from: 'Sonia Varga — ligne interne 03',
    text: 'Sonia appelle la surveillance : sur la caméra 3, le poste 04 apparaît occupé avec un horodatage du 14 mars 2011 à 23 h 41. Elle garde une copie de la bande. Elle demande à Léo de ne pas prononcer son nom.',
  },
  {
    id: 'n5_c09',
    title: 'La femme du 22',
    night: 5,
    from: 'La femme du 22',
    text: 'Une femme appelle au sujet de son mari, qui « travaille chez vous, au poste 04 ». Elle le voit assis dans le couloir par la vitre. Dans le reflet, elle est derrière Léo, téléphone collé à l’oreille : elle n’est pas dans la rue.',
  },
  {
    id: 'n6_c01',
    title: 'Kessler au bout du fil',
    night: 6,
    from: 'R. Kessler — superviseur',
    text: 'Kessler appelle depuis sa voiture, sous la pluie. Il dit à Léo de quitter le bâtiment tout de suite : prendre son manteau, descendre, ne pas se retourner. Sa voix est celle d’un homme qui sait ce qui attend au sous-sol.',
  },
  {
    id: 'n6_c02',
    title: 'Inès, la dernière nuit',
    night: 6,
    from: 'Inès Ferrand — collègue',
    text: 'Inès appelle depuis sa voiture, garée en face du centre. Elle dit s’être réveillée là, sans souvenir d’être entrée. Elle voit la silhouette de Léo au poste 04 et les traînées rouges qui coulent vers le haut derrière les vitres.',
  },
  {
    id: 'n6_c03',
    title: 'La session de 2011',
    night: 6,
    from: 'Appelant — enfant',
    text: 'L’enfant de l’appel de 2011 revient sur la ligne. C’est la session restée ouverte depuis quinze ans. Il ne demande pas d’explication : il attend une phrase d’enfant, celle que la machine n’a jamais reçue.',
  },
  {
    id: 'n6_c10',
    title: 'La voisine de 2011',
    night: 6,
    from: 'Hélène Ferrand, 74 ans',
    text: 'Hélène Ferrand demande le poste 04. Elle dit avoir gardé Léo le soir du 14 mars 2011, avoir signé pour SUTURE et gardé l’argent sans jamais y toucher. Elle donne le nom de l’homme au carton d’archives.',
  },
  {
    id: 'n6_bonus_nora',
    title: 'L’appel oublié',
    night: 6,
    from: 'Nora Vasseur — LIGNE 0, 14/03/2011',
    text: 'Appel bonus de la Nouvelle partie +. La ligne 2 n’existe pas sur le standard ; elle sonne pourtant une seule fois, avec le grésillement doux des bandes de 2011. Au bout du fil, Nora Vasseur parle enfin pour elle-même.',
  },
  {
    id: 'n7_c01',
    title: 'Le standard se réveille',
    night: 7,
    from: 'Standard 1974 — 00 00',
    text: 'La nuit blanche s’ouvre sur un appel du standard manuel de 1974. Personne n’a composé ce numéro : la vieille plaque s’allume seule et une voix de standardiste demande si l’on veut « reprendre la ligne ».',
  },
  {
    id: 'n7_c02',
    title: 'L’enfant qui compte',
    night: 7,
    from: 'Cage d’escalier — 04 11',
    text: 'Depuis la cage d’escalier, un enfant compte les marches : treize, puis treize encore. Il demande à l’opérateur de ne pas raccrocher avant que le compte soit juste.',
  },
  {
    id: 'n7_c03',
    title: 'La standardiste de 1974',
    night: 7,
    from: 'Mme Arnaud — standardiste',
    text: 'Mme Arnaud tenait le standard manuel en 1974. Elle explique comment rallumer la ligne 0 sans brûler le bâtiment, et ce qu’il en coûte de laisser le standard s’éteindre.',
  },
  {
    id: 'n7_c04',
    title: 'L’appel sortant',
    night: 7,
    from: 'Ligne sortante — 9',
    text: 'Pour la première fois, la ligne 0 permet un appel sortant. Au bout du fil, le standard de secours de Bellgrave, en 2011, décroche enfin.',
  },
  {
    id: 'n7_c05',
    title: 'Minuit blanc',
    night: 7,
    from: 'Nora Vasseur — 04',
    text: 'Nora appelle à minuit pile, depuis le poste 04 de 2011. Elle ne demande rien : elle vérifie seulement que quelqu’un répond encore, et que son fils n’a pas pris la ligne.',
  },
  {
    id: 'n7_c06',
    title: 'Le dernier standard',
    night: 7,
    from: 'Le standard',
    text: 'Le standard parle avec toutes les voix qu’il a gardées. Il propose un dernier choix : tourner la clé et rallumer, ou redescendre et laisser la nuit blanche se refermer.',
  },
  // ── v6.0 — appels marquants de la nuit 11 « La dernière nuit » ────────────
  {
    id: 'n11_c01',
    title: 'Le dossier de clôture',
    night: 11,
    from: 'Claire Delcourt — archives municipales',
    text: "Claire Delcourt découvre une chemise SUTURE « Bellgrave — clôture de site, nuit du 22 au 23 novembre 2026 ». Elle annonce dix appels et une voix à rendre.",
  },
  {
    id: 'n11_c03',
    title: 'Décision : l’émetteur',
    night: 11,
    from: 'L’émetteur — dernière porteuse',
    text: "La dernière porteuse attend une décision : rendre la voix de Nora à Maëlle pour refermer la boucle, ou la garder pour soi. Rendre la voix est le choix juste.",
  },
  {
    id: 'n11_c06',
    title: 'Décision : le Fil',
    night: 11,
    from: 'Salle du fil — registre rouge',
    text: "Le registre rouge est ouvert sur sa dernière page. Relier les sept fils justes transforme le Fil rouge en preuve ; couper le registre efface les noms sans refermer la dette.",
  },
  {
    id: 'n11_c09',
    title: 'Décision : votre nom',
    night: 11,
    from: 'Nora Vasseur — dernière ligne',
    text: "Nora demande à Léo qui il est, pas le numéro du poste mais lui. Dire son nom et celui de Nora ouvre la dernière page ; rester anonyme ferme l’aube.",
  },
  {
    id: 'n11_c10',
    title: 'La dernière page',
    night: 11,
    from: 'Le standard — dernière ligne',
    text: "Dernière ligne de la saison 1. Tourner la page clôt la nuit ; tenir l’aube, choix visible seulement avec la nuit 10 parfaite et le Fil rouge complet, referme la saison sans dette.",
  },
  // ── v6.4 — appels marquants de la nuit 13 « La relève » ────────────────────
  {
    id: 'n13_c02',
    title: 'Le souffle sous la relève',
    night: 13,
    from: 'Berthe Lemoine — ligne 0',
    text: "Berthe Lemoine demande d’écouter avant de répondre : quelqu’un respire avant elle. Avec les trois indices cachés de la Deuxième écoute, le souffle, l’hésitation sur le prénom et le mot à l’envers révèlent que la relève réécoute au lieu de remplacer.",
  },
  {
    id: 'n13_c06',
    title: 'La relève',
    night: 13,
    from: 'Le poste 15 — dernière ligne',
    text: "À 05 h 57, le poste 15 demande de rendre le combiné à voix haute. Prendre la relève ouvre la 23e fin ; reprendre le fil corrigé n’est possible que si une déduction fausse a été reconnue et corrigée pendant la nuit, pour la 24e fin « Le fil réparé ».",
  },
];
