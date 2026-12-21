export interface ClueDef {
  id: string;
  title: string;
  text: string;
  secret?: boolean;
  /** Optional clues are needed for the secret ending. */
  optional?: boolean;
  /** v4.5 — echo clue granted in the New Game + run of this ending. */
  replay?: string;
}

export const CLUES: Record<string, ClueDef> = {
  mme_fontaine_dcd: {
    id: 'mme_fontaine_dcd',
    title: 'Une appelante décédée',
    text: 'Adèle Fontaine est décédée le 4 août 2026. Elle a pourtant appelé le centre pendant la nuit du 14 au 15 novembre. Sa voix est identique à celle des enregistrements de 2024.',
  },
  ligne_0: {
    id: 'ligne_0',
    title: 'La ligne 0',
    text: 'La ligne 0 n’apparaît sur aucun plan de câblage. Elle n’est pas reliée au réseau public. Elle sonne pourtant à l’intérieur du bâtiment.',
  },
  voss_disparu: {
    id: 'voss_disparu',
    title: 'Ilya Voss',
    text: 'Ilya Voss, opérateur 911 de nuit, a quitté son poste le 3 septembre 2026 sans préavis. Aucun collègue ne l’a vu partir. Sa fiche n’a jamais été clôturée.',
  },
  lissage: {
    id: 'lissage',
    title: '« Lissage »',
    text: 'Terme interne de SUTURE : les appels interrompus sont complétés par le système avec des extraits de voix archivées, afin que les rapports restent conformes. Le volume réel de ces fabrications n’est pas connu.',
  },
  enregistrement_2011: {
    id: 'enregistrement_2011',
    title: 'L’appel de 2011',
    text: 'Le 14 mars 2011, un enfant a appelé depuis la résidence des Tilleuls pendant l’explosion. L’appel a été placé en file par le RVA-6 et n’a jamais été traité. Quatorze minutes manquent au registre.',
  },
  enfant_2011: {
    id: 'enfant_2011',
    title: 'L’enfant au téléphone',
    text: 'La voix de l’enfant de 2011 ressemble à celle de Léo. Le même souffle, la même façon de dire « allô » deux fois. Ce n’est pas une preuve. C’est une gêne.',
    optional: true,
  },
  nora_vasseur: {
    id: 'nora_vasseur',
    title: 'Nora Vasseur',
    text: 'Nora Vasseur, 34 ans, habitait au 3e étage de la résidence des Tilleuls. Elle est morte dans l’explosion du 14 mars 2011. Elle avait un fils de six ans. Le dossier indique qu’il a été placé chez sa tante.',
    optional: true,
  },
  photo_mere: {
    id: 'photo_mere',
    title: 'La photographie',
    text: 'Au dos de la photo posée dans la salle de repos : « Nora, 2009 ». Léo a la même photo dans un carton, chez lui. Il ne l’a jamais montrée à personne ici.',
    optional: true,
  },
  lettre_ilya: {
    id: 'lettre_ilya',
    title: 'La lettre de Voss',
    text: 'Ilya Voss a écrit qu’il refusait de « fermer la boucle ». Il dit avoir entendu sa propre voix dans un appel qu’il n’avait pas passé. Il demande qu’on ne laisse personne reprendre son poste.',
    optional: true,
  },
  techniques: {
    id: 'techniques',
    title: 'Les fiches techniques',
    text: 'Le RVA-6 conserve une « session ouverte » par appel interrompu. Une session ne peut être fermée que par la voix du demandeur initial. SUTURE a appris à les contourner, pas à les fermer.',
  },
  anchor: {
    id: 'anchor',
    title: 'Le mot « ancre »',
    text: 'Dans le carnet de Voss : « La machine ne copie pas les voix. Elle se cale sur quelque chose qui n’a pas été dit. Plus la perte est proche, plus le calage est stable. C’est pour ça qu’ils nous choisissent. »',
  },
  reves: {
    id: 'reves',
    title: 'Le même rêve',
    text: 'Inès rêve d’un couloir blanc et d’un téléphone qui sonne. Léo aussi. Elle n’en a jamais parlé à personne au centre.',
  },
  kessler_sait: {
    id: 'kessler_sait',
    title: 'Kessler savait',
    text: 'Le superviseur connaît le mot « session ouverte ». Il connaît la ligne 0. Il a demandé à Léo de ne pas répondre aux appels internes. Il a dit « vous n’êtes pas concerné » avant de se reprendre.',
  },
  sonia_carnet: {
    id: 'sonia_carnet',
    title: 'Le carnet de Sonia',
    text: 'Sonia a recopié des extraits du carnet de Voss. Elle a souligné une phrase : « Le nouvel opérateur est l’appel. » Elle prétend ne pas savoir ce que ça veut dire.',
  },
  voix_leo: {
    id: 'voix_leo',
    title: 'Sa propre voix',
    text: 'Un appel a été passé avec la voix de Léo, depuis le poste 04, à une heure où il dormait. Le rapport automatique porte sa signature.',
  },
  double_appel: {
    id: 'double_appel',
    title: 'Le double appel',
    text: 'Deux enregistrements de la même nuit contiennent le même appel avec deux fins différentes. L’un dit « je raccroche ». L’autre dit « ne raccroche pas ».',
  },
  mme_fontaine_chat: {
    id: 'mme_fontaine_chat',
    title: 'Le chat de Mme Fontaine',
    text: 'Elle appelait chaque nuit pour son chat. Le chat est mort en 2019. Elle le savait. Elle disait « je fais semblant, ça rassure la ligne ».',
    optional: true,
  },
  souterrain: {
    id: 'souterrain',
    title: 'L’ancien central',
    text: 'Le sous-sol du centre est l’ancien central téléphonique de Bellgrave, en service de 1974 à 1998. La bâtie de raccordement n’a jamais été démontée. La ligne 0 y aboutit.',
  },
  preuve_suture: {
    id: 'preuve_suture',
    title: 'Le rapport enterré',
    text: 'Un rapport interne de SUTURE de 2012 reconnaît que le RVA-6 a « différé » l’appel de 2011 pendant quatorze minutes. Il recommande la fermeture du dossier « pour continuité d’exploitation ».',
    secret: true,
  },
  mot_de_passe: {
    id: 'mot_de_passe',
    title: 'Le mot de passe d’archives',
    text: 'Le terminal d’archives accepte encore un code de 2011 : TILLEULS. Voss l’avait laissé dans une fiche de maintenance.',
  },
  derniere_parole: {
    id: 'derniere_parole',
    title: 'Ce qu’il n’a pas dit',
    text: 'La session de 2011 attend une phrase précise. Pas une explication, pas un rapport. Une phrase d’enfant, simple : « Je suis là. Tu peux raccrocher. »',
    optional: true,
  },
  ilya_voix: {
    id: 'ilya_voix',
    title: 'La voix de Voss sur la ligne 0',
    text: 'L’enregistrement du 2 septembre 2026 contient un appel sortant de Voss vers la ligne 0. Une voix d’enfant lui répond avec ses propres mots. La bande s’arrête sur « je ne parlerai plus ». Aucun rapport ne mentionne cet appel.',
  },
  ines_depart: {
    id: 'ines_depart',
    title: 'Le départ d’Inès',
    text: 'Inès a préparé une lettre de démission qu’elle n’a jamais déposée. Elle y écrit : « Ici, on n’entend pas les gens. On les répète. »',
  },
  mains_nora: {
    id: 'mains_nora',
    title: 'La main de Nora',
    text: 'Nora Vasseur a été retrouvée au palier, la main droite soudée au combiné d’un téléphone. Les pompiers ont dû couper le câble. Le combiné n’a jamais été placé dans les scellés. Il émettait encore un souffle.',
    optional: true,
  },
  corps_ilya: {
    id: 'corps_ilya',
    title: 'Le corps d’Ilya',
    text: 'Ilya Voss n’est pas mort. Il est maintenu au niveau −1, assis contre la ligne 0. Ses doigts sont usés jusqu’à l’os. Sa peau est froide. Il respire encore. La procédure appelle cela « maintien en attente ».',
    optional: true,
  },
  sang_ligne: {
    id: 'sang_ligne',
    title: 'Le sang de la ligne',
    text: 'Une traînée de sang séché relie la salle des opérateurs au local technique. Elle s’arrête sous la porte de la ligne 0. Le sang est ancien, mais son centre est encore humide. Il sent le cuivre chaud.',
  },
  visage_static: {
    id: 'visage_static',
    title: 'Le visage dans les écrans',
    text: 'Une silhouette pâle apparaît sur les moniteurs du centre. Son visage est trop large. Ses yeux sont deux trous noirs. Elle ne bouge que lorsque personne ne la regarde. Les caméras n’enregistrent rien.',
    optional: true,
    secret: true,
  },
  delcourt_2341: {
    id: 'delcourt_2341',
    title: 'L’appel de 23 h 41',
    text: 'Suzanne Delcourt, 86 ans, ancienne standardiste du central manuel de Bellgrave, reçoit chaque soir un appel muet à 23 h 41. Le 14 mars 2011, à la même minute, elle a entendu un enfant compter et la machine répondre « Veuillez patienter ». Sa ligne n’a jamais fini l’appel.',
  },
  voiture_suture: {
    id: 'voiture_suture',
    title: 'La camionnette sans plaque',
    text: 'Yanis Kaddour a été forcé dans le fossé, route de Mireval, par une camionnette de service SUTURE. Le conducteur a retiré la plaque avant avec un tournevis. Un siège d’enfant vide était installé à l’arrière.',
  },
  milo_comptage: {
    id: 'milo_comptage',
    title: 'Le comptage dans le mur',
    text: 'Milo Dufresne, 8 ans, habite le bâtiment D des Tilleuls, reconstruit après l’incendie. Derrière le radiateur de la cuisine, une voix compte jusqu’à quatorze, s’interrompt, puis recommence. Le 14 mars 2011, l’enfant de la bobine 6 comptait aussi jusqu’à quatorze.',
  },
  bande_sonia: {
    id: 'bande_sonia',
    title: 'La caméra 3',
    text: 'Sonia Varga a vu sur la caméra 3 le poste 04 occupé, avec Léo assis devant. L’image porte la date du 14 mars 2011, 23 h 41. Elle en a gardé une copie dans la gaine des sanitaires.',
  },
  canular_cabine: {
    id: 'canular_cabine',
    title: 'La cabine du parking',
    text: 'Des adolescents ont appelé le 911 depuis la cabine 2 du parking des Tilleuls, débranchée depuis 2004. Ils ont composé le 0 et ont entendu une voix d’enfant répondre « allô madame ». La ligne 0 avait décroché.',
  },
  ferrand_temoin: {
    id: 'ferrand_temoin',
    title: 'Le témoin de 2011',
    text: 'Hélène Ferrand, la voisine qui gardait Léo le 14 mars 2011, affirme qu’un homme de SUTURE est venu le lendemain avec un carton d’archives. Il lui a fait signer une décharge de « préjudice moral » de 3 000 euros et a emporté le téléphone de cuisine.',
  },
  suture_2011: {
    id: 'suture_2011',
    title: 'La cellule de continuité',
    text: 'Une feuille de service de SUTURE, datée du 14 mars 2011, montre qu’une « cellule de continuité » était sur site. J. Ruel l’a dirigée ; R. Kessler, agent de continuité, a scellé l’intervalle à 00 h 20.',
  },
  badge_continuite: {
    id: 'badge_continuite',
    title: 'L’homme de la cage d’escalier',
    text: 'Léo se souvient d’un homme en veste SUTURE, dans l’escalier des Tilleuls, le soir de l’incendie. Un badge rond, un stylo tiède, un carton sous le bras. Il a pris le combiné des mains de l’enfant et dit : « L’appel est en file. On gère. »',
  },
  // ── v4.3 — LE MONDE VIVANT : cinq nouveaux indices ────────────────────────
  vestiaire_voss: {
    id: 'vestiaire_voss',
    title: 'Le casier de Voss',
    text: 'Le casier 04 du vestiaire a été vidé avant que Voss ne parte. Derrière la porte, sa lettre de démission n’est pas signée et une note RH ordonne de ne pas clôturer son dossier tant que le poste 04 n’est pas pourvu. Voss n’a jamais démissionné : on l’a remplacé.',
    optional: true,
  },
  ascenseur_boucle: {
    id: 'ascenseur_boucle',
    title: 'L’ascenseur bouclé',
    text: 'L’ascenseur du palier affiche le niveau −2, condamné depuis 2011. Son bouton d’appel s’allume seul et l’afficheur alterne entre −2 et 14. La cabine descend sans jamais s’arrêter à un étage, comme si elle cherchait une session à fermer.',
    optional: true,
  },
  magneto_2011: {
    id: 'magneto_2011',
    title: 'La bande du magnétoscope',
    text: 'Dans la réserve du sous-sol, un magnétoscope tourne sans alimentation. Le compteur est bloqué sur 14:03 et la cassette 11-44-08 contient l’appel de l’enfant de 2011, relié à la ligne 0 par un câble blindé.',
    optional: true,
  },
  lettre_interne: {
    id: 'lettre_interne',
    title: 'La lettre interne',
    text: 'Dans la boîte aux lettres interne, une enveloppe sans timbre attend l’occupant du poste 04. Voss y écrit qu’il n’a pas démissionné, que sa voix sert encore à répondre aux appelants, et qu’il faut débrancher la ligne 0 avant la sixième nuit.',
    optional: true,
  },
  postit_manquant: {
    id: 'postit_manquant',
    title: 'Le post-it qui n’était pas là',
    text: 'Un post-it jaune est apparu sur le poste 04 sans que personne n’entre dans la salle. Il porte : « Ne pas laisser la ligne 0 sans réponse. — I. » et, au verso : « Elle était là avant vous. Elle attend qu’on lui réponde. »',
    optional: true,
  },

  // ── v4.4 — LA PRÉSENCE : deux indices de compréhension ─────────────────────
  ronde_silhouette: {
    id: 'ronde_silhouette',
    title: 'La ronde de la silhouette',
    text: 'La silhouette ne dérive pas au hasard : chaque nuit, elle refait la ronde des opérateurs, de pièce en pièce. Elle laisse derrière elle un froid de cave, une lampe éteinte, des traces mouillées ou des pas qui s’éloignent. Ce n’est pas une erreur du bâtiment. C’est un passage.',
    optional: true,
  },
  veilleuse_nom: {
    id: 'veilleuse_nom',
    title: 'La veilleuse',
    text: 'Sur la trace froide du couloir, une main s’est posée dans la buée. En dessous, un prénom a été écrit du bout du doigt : « Nora ». La silhouette n’est pas venue prendre le poste 04 : elle vérifie chaque nuit que quelqu’un répond encore. Elle veille sur les appels que le centre a laissés sans voix.',
    optional: true,
  },

  // ── v4.5 — REJOUER : sept indices d’écho, un par fin (Nouvelle partie +) ──
  echo_raccroche: {
    id: 'echo_raccroche',
    title: 'L’écho du raccrochage',
    text: 'Quand Léo est parti, la ligne 0 n’a pas cessé d’appeler son ancien poste. Elle n’a pas besoin de lui : elle a besoin d’une voix. Chaque fois qu’on raccroche, un autre téléphone se met à sonner ailleurs.',
    optional: true,
    replay: 'disconnect',
  },
  echo_poste_bleu: {
    id: 'echo_poste_bleu',
    title: 'L’écho du badge bleu',
    text: 'Kessler recrute toujours l’opérateur qui a tenu jusqu’au matin. Le poste 04 n’est pas maudit : c’est un entretien d’embauche qui dure six nuits. Celui qui reste devient superviseur.',
    optional: true,
    replay: 'wrongline',
  },
  echo_maelle: {
    id: 'echo_maelle',
    title: 'L’écho de Maëlle',
    text: 'Ilya n’est sorti du local que lorsqu’il a entendu sa fille. Ce n’était pas la machine qui le retenait : c’était le silence. Une voix connue peut rouvrir une porte que quinze ans de peur avaient condamnée.',
    optional: true,
    replay: 'lastmessage',
  },
  echo_standard: {
    id: 'echo_standard',
    title: 'L’écho du standard',
    text: 'Quand un opérateur s’assoit dans la chaise technique, sa voix ne meurt pas. Elle devient la tonalité du centre. Le relais ne supprime personne : il ajoute une voix à la file d’attente.',
    optional: true,
    replay: 'relay',
  },
  echo_je_suis_la: {
    id: 'echo_je_suis_la',
    title: 'L’écho du premier mot',
    text: 'La ligne 0 n’attendait ni un nom ni une explication. Elle attendait qu’un enfant dise « je suis là » et qu’un adulte l’entende. La phrase n’était pas un mot de passe : c’était une promesse.',
    optional: true,
    replay: 'firstword',
  },
  echo_ronde: {
    id: 'echo_ronde',
    title: 'L’écho de la ronde',
    text: 'Si la silhouette prend le poste, elle continue sa ronde. Ce n’est pas elle qui gagne : c’est le bâtiment qui n’a plus personne à vérifier. Le froid ne s’arrête que lorsqu’une voix répond.',
    optional: true,
    replay: 'taken',
  },
  echo_ronde_faite: {
    id: 'echo_ronde_faite',
    title: 'L’écho de la ronde faite',
    text: 'Nora ne cherchait pas un coupable. Chaque nuit, elle vérifiait que le centre tenait encore debout. Quand la ronde est faite avec elle, elle n’a plus besoin de revenir : quelqu’un a compté les pièces à sa place.',
    optional: true,
    replay: 'vigil',
  },

  // ── v5.1 — cinq indices des appels optionnels (ligne 2, nuits 2 à 6) ───────
  opt_cafe_minuit: {
    id: 'opt_cafe_minuit',
    title: 'La tasse de 03 h 12',
    text: 'La machine à café de la salle de repos verse seule un gobelet chaque nuit à 03 h 12. La mousse porte les initiales N. V. Le café reste chaud jusqu’à l’aube, même quand la salle est vide et que la machine est débranchée.',
    optional: true,
    secret: true,
  },
  opt_neige_comptait: {
    id: 'opt_neige_comptait',
    title: 'La neige qui comptait',
    text: 'Les nuits de neige, un enfant compte les flocons sur la ligne 2 jusqu’à quatorze. Il dit que tant qu’il neige, la ligne 0 se tait, et qu’une main se pose sur la vitre pour effacer les pas de quelqu’un qui ne peut plus partir.',
    optional: true,
    secret: true,
  },
  opt_orage_2011: {
    id: 'opt_orage_2011',
    title: 'L’éclair de 2011',
    text: 'Chaque éclair de l’orage rouvre le couloir tel qu’il était le 14 mars 2011 : murs jaunes, aucune caméra, affiches datées. Une femme au téléphone noir s’y tient, poste quatre, et chaque éclair la rapproche d’une pièce.',
    optional: true,
    secret: true,
  },
  opt_bande_zero: {
    id: 'opt_bande_zero',
    title: 'La bande sans fin',
    text: 'La cassette 11-44-08 tourne sans alimentation et son compteur reste bloqué sur 14:03. Elle ne passe à 14:04 que lorsqu’un opérateur reste en ligne jusqu’au bout. La voix d’enfant demande « Veuillez patienter » ; une femme compte pour que la ligne reste ouverte.',
    optional: true,
    secret: true,
  },
  opt_derniere_sonnerie: {
    id: 'opt_derniere_sonnerie',
    title: 'La dernière sonnerie',
    text: 'Sur la ligne 2, une voix qui ressemble à une bande à vide annonce la dernière sonnerie de la ligne 0. Elle demande de répondre « Ici le poste quatre » avec ses propres mots, et non ceux de la machine, pour que la ligne puisse enfin se taire.',
    optional: true,
    secret: true,
  },
  // ── v5.2 — quatre indices de la nuit 7 « LA NUIT BLANCHE » ───────────────
  n7_comptine: {
    id: 'n7_comptine',
    title: 'La comptine des treize marches',
    text: 'Dans la cage d’escalier, un enfant compte les marches : « Treize marches, minuit blanc, le standard compte en montant. » Il y en avait douze avant la nuit blanche. La treizième mène au palier du standard, puis au toit.',
  },
  n7_registre_standard: {
    id: 'n7_registre_standard',
    title: 'Le registre de Mme Arnaud',
    text: 'Mme Arnaud a tenu le standard de Bellgrave de 1974 à 2011. Quatre fiches reviennent chaque nuit blanche : 04 (vous), 11 (l’enfant de la cage), 13 (le toit) et 00 (le standard). On ne rallume pas le standard pour les morts, mais pour que les vivants répondent.',
  },
  n7_ligne_sortante: {
    id: 'n7_ligne_sortante',
    title: 'La ligne sortante 9',
    text: 'Le poste 04 possède une ligne sortante unique, numéro 9. Elle n’appelle que vous-même, ou le toit si l’on bascule l’appel vers la fiche 13. Le standard enregistre chaque voix qui accepte d’aller au bout.',
  },
  n7_voix_nora: {
    id: 'n7_voix_nora',
    title: 'La voix de Nora à 02:14',
    text: 'Nora Vasseur a appelé le poste 04 à 02:14 pendant la nuit blanche. Elle dit que le standard s’allume avec quelqu’un qui reste, pas avec du courant. Elle a laissé une clé dans le bureau : elle ne sert à ouvrir aucune porte, mais à rallumer les lignes.',
  },
  // ── v5.4 — six indices des appels manqués (récupérables dans le Dossier) ──
  mf_ferrand_appel: {
    id: 'mf_ferrand_appel',
    title: 'Le premier rappel de Mme Ferrand',
    text: 'Hélène Ferrand a rappelé le centre la nuit du 12 novembre pour prévenir le nouvel opérateur : la porte de la cuisine n’était pas verrouillée le 14 mars 2011, et quelqu’un est monté par l’escalier de service avant l’incendie. SUTURE lui a fait signer une décharge contre le silence.',
  },
  mf_milo_coupe: {
    id: 'mf_milo_coupe',
    title: 'L’appel coupé de Milo',
    text: 'Milo Dufresne a appelé le 911 depuis les Tilleuls, mais l’appel a été coupé avant le décroché. Derrière le mur, la voix qui compte s’est arrêtée à treize avant de dire « quatorze » et « tu peux raccrocher », avec la voix d’un homme qui essaie de se souvenir.',
  },
  mf_delcourt_14: {
    id: 'mf_delcourt_14',
    title: 'La quatorzième minute',
    text: 'Suzanne Delcourt a rappelé à 23 h 41 : sur la bobine 6, à la quatorzième minute, quelqu’un respire derrière la voix de l’enfant. Ce n’est pas l’enfant. L’ancienne standardiste avait entendu la même chose en 2011.',
  },
  mf_technicien_04: {
    id: 'mf_technicien_04',
    title: 'La camionnette transportait la bobine',
    text: 'Un compte rendu interne de SUTURE laissé sur le répondeur du poste 04 explique que la session 04 a été rouverte seule quand la camionnette sans plaque est passée route de Mireval. La camionnette ne servait pas à faire taire les témoins : elle transportait la bobine 6 d’un centre à l’autre.',
  },
  mf_ilya_attente: {
    id: 'mf_ilya_attente',
    title: 'Ilya au bout du fil',
    text: 'Ilya Voss a réussi à joindre le poste 04 depuis le niveau −1, le temps de quelques secondes. Il ne peut pas partir tant que la boucle n’est pas fermée, et il n’a pas pu dire les mots de l’enfant : c’est sa propre voix qui sortait.',
  },
  mf_nora_0214: {
    id: 'mf_nora_0214',
    title: 'Nora à 02:14',
    text: 'Nora Vasseur a appelé à 02 h 14, l’heure exacte où le standard s’est arrêté en 2011. Elle n’avait pas raccroché pendant l’incendie : elle est restée en ligne tout du long. Elle demande qu’on ne laisse pas Léo seul devant le combiné.',
  },
  // ── v5.7 — deux indices obtenus par les appels sortants ──────────────────
  out_ines_pause: {
    id: 'out_ines_pause',
    title: 'La règle de la pause',
    text: 'Inès Ferrand ne décroche plus le poste 02 la nuit. Elle a confié à Léo la règle de la pause : après 02 h 00, sur la ligne 0, le silence est un signal. Si le standard se tait, il faut raccrocher et noter l’heure.',
  },
  out_helene_depot: {
    id: 'out_helene_depot',
    title: 'La plainte étouffée',
    text: 'Hélène Ferrand avait signalé une lampe dans l’escalier de service des Tilleuls le 14 mars 2011. SUTURE lui a fait signer une décharge contre le silence et versé 3 000 euros. Sa plainte n’a jamais été enregistrée.',
  },
  // ── v6.0 — huit indices de la nuit 11 « La dernière nuit » ─────────────────
  n11_dossier_final: {
    id: 'n11_dossier_final',
    title: 'Le dossier de la dernière nuit',
    text: 'Claire Delcourt a retrouvé une chemise SUTURE jamais archivée : « Bellgrave — clôture de site, nuit du 22 au 23 novembre 2026 ». Elle prévoit dix appels et une voix à rendre.',
    secret: true,
  },
  n11_maelle_verite: {
    id: 'n11_maelle_verite',
    title: 'Ce que Maëlle demande',
    text: 'Maëlle Voss ne veut pas entendre la voix de Nora : elle veut savoir ce que SUTURE a fait de la sienne, et pourquoi personne n’a répondu à Ilya pendant trois mois.',
    secret: true,
  },
  n11_voix_rendue: {
    id: 'n11_voix_rendue',
    title: 'La voix rendue',
    text: 'La porteuse ne garde une voix que si quelqu’un la rend. Rendre la voix de Nora à Maëlle coupe la boucle mieux que n’importe quel interrupteur.',
    secret: true,
  },
  n11_ilya_passe: {
    id: 'n11_ilya_passe',
    title: 'Le passé d’Ilya',
    text: 'Ilya Voss a connu Nora Vasseur au standard en 2011. C’est lui qui a confié Léo, six ans, à Hélène Ferrand la nuit de l’incendie. Il n’a jamais cessé de payer cette dette.',
    secret: true,
  },
  n11_fil_relie: {
    id: 'n11_fil_relie',
    title: 'Sept fils, un registre',
    text: 'Relier les sept hypothèses justes ne referme pas le Fil rouge : cela le transforme en preuve. Couper le registre efface les noms, pas la dette.',
    secret: true,
  },
  n11_nuit_incendie: {
    id: 'n11_nuit_incendie',
    title: 'La nuit de l’incendie',
    text: 'Le 14 mars 2011, Nora a appelé le 911 depuis les Tilleuls. Ilya a répondu, puis SUTURE a coupé la ligne. Nora est morte en tenant la porte de la cage d’escalier pour laisser sortir Léo.',
    secret: true,
  },
  n11_nom_dit: {
    id: 'n11_nom_dit',
    title: 'Le nom du joueur',
    text: 'Léo Vasseur a passé sa vie à répondre aux appels des autres. Dire son nom et celui de sa mère sur la dernière ligne, c’est accepter d’être quelqu’un, pas seulement un opérateur.',
    secret: true,
  },
  n11_derniere_page: {
    id: 'n11_derniere_page',
    title: 'La dernière page',
    text: 'La dernière page du registre rouge n’est pas écrite. Elle se remplit au choix : tourner la page pour clore la nuit, ou tenir l’aube pour refermer la saison sans dette.',
    secret: true,
  },
  // ── v6.3 — trois indices cachés révélés à la deuxième écoute ───────────────
  sl_souffle: {
    id: 'sl_souffle',
    title: 'Le souffle avant la réponse',
    text: 'Sur l’appel de Berthe Lemoine, un souffle court et trop régulier précède sa première phrase. Il ne vient pas de son combiné : la ligne 0 était déjà ouverte, et quelqu’un écoutait avant le décroché.',
    secret: true,
  },
  sl_hesitation: {
    id: 'sl_hesitation',
    title: 'L’hésitation sur le nom',
    text: 'La voix de femme du numéro résilié commence un nom, s’interrompt, puis dit « personne ». Deux syllabes retenues affleurent dans le souffle : « No… ra ». La ligne a effacé un prénom sans pouvoir l’oublier.',
    secret: true,
  },
  sl_mot_inverse: {
    id: 'sl_mot_inverse',
    title: 'Le mot à l’envers',
    text: 'À la fin de l’appel de Claire Delcourt, le grésillement joue un mot à l’envers : « SLEULLIT ». Remis à l’endroit, c’est « TILLEULS » — et sous la buée du registre, deux lettres se lisent : « LIEZ ».',
    secret: true,
  },
  // ── v6.4 — six indices de la nuit 13 « La relève » (dont deux indices faux) ──
  n13_relais_ordre: {
    id: 'n13_relais_ordre',
    title: 'L’ordre de relève',
    text: 'Le nouveau standard de Bellgrave a été livré avec une fiche de relève : « Poste 15 — prendre la ligne 0 sans la rallumer, dix minutes par appel, rendre le combiné à la fin de la garde. ».',
  },
  n13_souffle_relais: {
    id: 'n13_souffle_relais',
    title: 'Le souffle de la relève',
    text: 'Sous la voix de la première appelante, un souffle régulier précède chaque phrase. C’est le même souffle que celui de Berthe Lemoine à la deuxième écoute : la ligne 0 écoute avant de répondre.',
    secret: true,
  },
  n13_faux_relais: {
    id: 'n13_faux_relais',
    title: 'La rumeur du relais',
    text: 'Un technicien affirme que la relève passe par le relais de Mireval, resté allumé depuis 2011, et qu’il suffit d’y couper le courant pour libérer le poste 15. Aucune fiche technique ne confirme cette version.',
  },
  n13_voix_poste15: {
    id: 'n13_voix_poste15',
    title: 'La voix du poste 15',
    text: 'Toutes les cinq minutes, le poste 15 décroche seul et une voix de femme annonce : « Relève en attente, ne pas quitter le poste. » La voix vient d’une ligne branchée en dérivation, pas du standard neuf.',
  },
  n13_tilleuls_relais: {
    id: 'n13_tilleuls_relais',
    title: 'Les Tilleuls répondent',
    text: 'Un appel depuis les Tilleuls se présente comme « le quai de la relève ». Derrière la voix, le mot TILLEULS est prononcé à l’endroit : quelqu’un a remis le mot à l’envers de la Deuxième écoute dans le bon sens.',
  },
  n13_heure_relève: {
    id: 'n13_heure_relève',
    title: '05 h 58, l’heure de la relève',
    text: 'Toutes les fiches de garde du centre 911 indiquent 05 h 58, l’heure où le standard de 1974 rendait le combiné. La relève n’est pas un nouveau poste : c’est une place qu’on rend à voix haute.',
  },
};

export const CLUE_ORDER = Object.keys(CLUES);

export function optionalClueCount(clues: string[]): number {
  return CLUE_ORDER.filter((id) => CLUES[id]?.optional && clues.includes(id)).length;
}

export const SECRET_REQUIRED = ['enfant_2011', 'nora_vasseur', 'photo_mere', 'lettre_ilya', 'derniere_parole'];
