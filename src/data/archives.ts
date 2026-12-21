import type { DocDef, MailDef, MonitorLineDef, RecordingDef } from '../core/types';

export const RECORDINGS: Record<string, RecordingDef> = {
  rec_fontaine_2024: {
    id: 'rec_fontaine_2024',
    title: 'Adèle Fontaine — 03/11/2024',
    date: '03/11/2024',
    time: '02:14',
    duration: '4 min 12',
    source: 'Archives poste 04',
    night: 1,
    lines: [
      { t: '00:03', who: 'Opérateur', text: 'Centre 911 de Bellgrave, bonsoir.' },
      { t: '00:09', who: 'Mme Fontaine', text: 'Bonsoir monsieur. C’est encore moi. Le chat ne mange pas.' },
      { t: '00:22', who: 'Opérateur', text: 'Encore Joseph ? Il boude ?' },
      { t: '00:31', who: 'Mme Fontaine', text: 'Il boude. Vous vous souvenez de son nom. C’est gentil.' },
      { t: '00:47', who: 'Opérateur', text: 'Je note tout, madame Fontaine. C’est mon travail.' },
      { t: '01:08', who: 'Mme Fontaine', text: 'L’autre monsieur notait aussi. Celui du poste quatre. Il est parti ?' },
      { t: '01:21', who: 'Opérateur', text: 'Je ne peux pas vous parler de mes collègues.' },
      { t: '01:36', who: 'Mme Fontaine', text: 'Bien sûr. Vous lui direz que Joseph va mieux. Il a mangé un peu de thon.' },
      { t: '02:02', who: 'Opérateur', text: 'Je lui dirai.' },
      { t: '02:18', who: 'Mme Fontaine', text: 'Vous êtes gentil. Bonne nuit.' },
    ],
    clue: 'mme_fontaine_chat',
    note: 'Bande conservée à la demande de la hiérarchie. Motif : « vérification de qualité ».',
  },

  rec_ilya_consigne: {
    id: 'rec_ilya_consigne',
    title: 'Consigne interne — I. Voss',
    date: '12/02/2026',
    time: '23:58',
    duration: '1 min 44',
    source: 'Dictaphone de service / non référencé',
    night: 1,
    lines: [
      { t: '00:02', who: 'I. Voss', text: 'Test, test. Pour la personne qui reprendra le poste. Ce n’est pas une consigne officielle.' },
      { t: '00:18', who: 'I. Voss', text: 'Si la ligne 0 sonne, laissez-la sonner. Si elle sonne trois fois, décrochez et ne dites rien.' },
      { t: '00:36', who: 'I. Voss', text: 'Ne répétez pas ce que vous entendez. Même pour vérifier. Surtout pour vérifier.' },
      { t: '00:58', who: 'I. Voss', text: 'Et si vous reconnaissez une voix, dites-vous que ce n’est pas une preuve. Les voix sont des fichiers, maintenant.' },
      { t: '01:22', who: 'I. Voss', text: 'Moi, j’ai reconnu la mienne. C’est pour ça que je ne suis plus là.' },
      { t: '01:35', who: '(bruit)', text: 'La bande s’arrête. On entend une porte se fermer.' },
    ],
    note: 'Bande non indexée. Retrouvée dans le tiroir du poste 04.',
    requires: 'found_consigne',
  },

  rec_n2_echo: {
    id: 'rec_n2_echo',
    title: 'Appel 02:19 — numéro masqué',
    date: '14/11/2026',
    time: '02:19',
    duration: '2 min 06',
    source: 'Ligne 3 — surveillance',
    night: 2,
    lines: [
      { t: '00:03', who: 'Voix A', text: 'Allô ?' },
      { t: '00:07', who: 'Voix B', text: 'Allô ?' },
      { t: '00:11', who: 'Voix A', text: 'Qui est à l’appareil ?' },
      { t: '00:15', who: 'Voix B', text: 'Qui est à l’appareil ?' },
      { t: '00:22', who: 'Voix A', text: 'Arrêtez de répéter.' },
      { t: '00:26', who: 'Voix B', text: 'Arrêtez de répéter.' },
      { t: '00:41', who: 'Voix A', text: 'Je vais raccrocher.' },
      { t: '00:46', who: 'Voix B', text: 'Ne raccrochez pas.' },
      { t: '01:03', who: 'Opérateur', text: 'Vous êtes sur une ligne de service. Identifiez-vous.' },
      { t: '01:19', who: 'Voix A', text: 'Elle a ma voix. Vous entendez ? Elle a ma voix.' },
      { t: '01:44', who: 'Opérateur', text: 'Qui, elle ?' },
      { t: '01:58', who: 'Voix B', text: 'Elle a ma voix.' },
    ],
    clue: 'double_appel',
    note: 'Deux sources détectées sur une ligne unique. Le système signale une « erreur de bouclage ».',
  },

  rec_n2_double: {
    id: 'rec_n2_double',
    title: 'Appel 02:19 — copie miroir',
    date: '14/11/2026',
    time: '02:19',
    duration: '2 min 06',
    source: 'Ligne 3 — copie automatique',
    night: 2,
    lines: [
      { t: '00:03', who: 'Voix A', text: 'Allô ?' },
      { t: '00:07', who: 'Voix B', text: 'Allô ?' },
      { t: '00:11', who: 'Voix A', text: 'Qui est à l’appareil ?' },
      { t: '00:15', who: 'Voix B', text: 'Qui est à l’appareil ?' },
      { t: '00:22', who: 'Voix A', text: 'Arrêtez de répéter.' },
      { t: '00:26', who: 'Voix B', text: 'Arrêtez de répéter.' },
      { t: '00:41', who: 'Voix A', text: 'Je vais raccrocher.' },
      { t: '00:46', who: 'Voix B', text: 'Ne raccrochez pas.' },
      { t: '01:03', who: 'Opérateur', text: 'Vous êtes sur une ligne de service. Identifiez-vous.' },
      { t: '01:19', who: 'Voix A', text: 'Elle a ma voix. Vous entendez ? Elle a ma voix.' },
      { t: '01:44', who: 'Opérateur', text: 'Qui, elle ?' },
      { t: '01:58', who: 'Voix B', text: 'Je suis là. Vous pouvez raccrocher.' },
    ],
    note: 'La seconde copie ne devrait pas exister. L’horodatage est identique à la milliseconde.',
    requires: 'heard_rec:rec_n2_echo',
  },

  rec_2011_extrait: {
    id: 'rec_2011_extrait',
    title: 'Bande 11-44-08 — extrait',
    date: '14/03/2011',
    time: '23:41',
    duration: '0 min 37',
    source: 'Central historique — bobine 6',
    night: 3,
    requires: 'visit:archives',
    lines: [
      { t: '00:00', who: 'Système', text: '(respiration)' },
      { t: '00:04', who: 'Enfant', text: 'Allô ?' },
      { t: '00:07', who: 'Enfant', text: 'Allô ? Madame ?' },
      { t: '00:12', who: 'Système', text: 'Votre appel est enregistré. Un opérateur va prendre votre communication.' },
      { t: '00:21', who: 'Enfant', text: 'Il y a du feu. Ma mère est en haut. Elle a dit de sortir.' },
      { t: '00:24', who: 'Enfant', text: 'Ça sent la viande. Pourquoi ça sent la viande ?' },
      { t: '00:29', who: 'Système', text: 'Veuillez patienter.' },
      { t: '00:31', who: 'Enfant', text: 'J’ai du noir sur les mains. Ça ne part pas.' },
      { t: '00:33', who: 'Enfant', text: 'Elle a dit de ne pas raccrocher.' },
      { t: '00:36', who: 'Système', text: '(silence)' },
    ],
    clue: 'enfant_2011',
    secret: true,
    note: 'La bande s’arrête à 23:41:37. Le registre reprend quatorze minutes plus tard.',
  },

  rec_ilya_appel: {
    id: 'rec_ilya_appel',
    title: 'Appel sortant non autorisé — I. Voss',
    date: '02/09/2026',
    time: '04:07',
    duration: '3 min 18',
    source: 'Poste 04 — ligne 0',
    night: 3,
    lines: [
      { t: '00:02', who: 'Système', text: 'Ligne 0. Numérotation interne.' },
      { t: '00:09', who: 'I. Voss', text: 'C’est moi. Je sais que tu enregistres.' },
      { t: '00:18', who: 'I. Voss', text: 'Je ne fermerai pas la boucle. Tu m’entends ? Je ne dirai pas les mots.' },
      { t: '00:31', who: 'Voix', text: 'Ilya. Pourquoi tu ne réponds pas ?' },
      { t: '00:37', who: 'I. Voss', text: 'Ce n’est pas elle. Ce n’est pas sa voix.' },
      { t: '00:49', who: 'Voix', text: 'Papa, il fait noir. Tu viens me chercher ?' },
      { t: '01:02', who: 'I. Voss', text: 'Arrête. Arrête ça.' },
      { t: '01:10', who: 'I. Voss', text: 'J’ai les doigts en sang. Je n’arrête pas de composer ton numéro.' },
      { t: '01:16', who: '(bruit)', text: 'Un ongle racle le combiné. Le bruit continue après la voix.' },
      { t: '01:20', who: 'Système', text: 'Session incomplète. Reprise programmée.' },
      { t: '01:38', who: 'I. Voss', text: 'Je démonterai la bâtie. Je couperai le câble.' },
      { t: '02:04', who: 'Voix', text: 'Tu ne peux pas. Tu es dans le câble.' },
      { t: '02:46', who: 'I. Voss', text: 'Alors je reste. Mais je ne parlerai plus.' },
      { t: '03:12', who: 'Système', text: 'Enregistrement terminé.' },
    ],
    clue: 'ilya_voix',
    note: 'Aucune trace de cet appel dans le journal. La ligne 0 n’existe pas dans les rapports.',
  },

  rec_ilya_fille: {
    id: 'rec_ilya_fille',
    title: 'I. Voss — appel personnel inachevé',
    date: '17/01/2019',
    time: '21:12',
    duration: '2 min 41',
    source: 'Téléphone personnel — sauvegarde locale',
    night: 5,
    requires: 'ilya_found',
    lines: [
      { t: '00:02', who: 'I. Voss', text: 'Maëlle. C’est papa. Je sais que tu ne peux pas répondre.' },
      { t: '00:14', who: 'I. Voss', text: 'L’hôpital dit que tu as dormi toute la journée. Ils disent que c’est normal.' },
      { t: '00:33', who: 'I. Voss', text: 'Je n’ai pas su quoi te dire, hier. Je suis désolé.' },
      { t: '00:52', who: 'I. Voss', text: 'Ta chambre est pleine de dessins. Il y en a un avec un téléphone géant. Tu as écrit « papa » dessous.' },
      { t: '01:21', who: 'I. Voss', text: 'Si tu te réveilles, je prends le poste de nuit. Comme ça, je peux répondre quand tu appelles.' },
      { t: '01:47', who: 'I. Voss', text: 'Je te promets. Je répondrai.' },
      { t: '02:09', who: 'I. Voss', text: 'Je… je ne sais pas comment on termine ce genre de message.' },
      { t: '02:25', who: 'I. Voss', text: 'Je t’aime. Voilà.' },
      { t: '02:33', who: 'I. Voss', text: '…' },
      { t: '02:38', who: 'I. Voss', text: 'Je n’ai pas raccroché. Je ne peux pas.' },
    ],
    clue: 'lettre_ilya',
    optional: true,
  },

  rec_2011_appel: {
    id: 'rec_2011_appel',
    title: 'Bande 11-44-08 — session complète',
    date: '14/03/2011',
    time: '23:40:58',
    duration: '14 min 03',
    source: 'Central historique — bobine 6, face B',
    night: 5,
    requires: 'archive_code',
    lines: [
      { t: '00:00', who: 'Système', text: 'Appel entrant. Ligne d’urgence. File d’attente 3.' },
      { t: '00:06', who: 'Enfant', text: 'Allô ?' },
      { t: '00:09', who: 'Système', text: 'Votre appel est important. Veuillez patienter.' },
      { t: '00:18', who: 'Enfant', text: 'Ma mère est en haut. Elle a dit de sortir. Il y a du feu partout.' },
      { t: '00:31', who: 'Système', text: 'Ne quittez pas. Un opérateur va prendre votre communication.' },
      { t: '00:44', who: 'Enfant', text: 'Allô ? Vous êtes là ?' },
      { t: '01:02', who: 'Système', text: '…' },
      { t: '02:18', who: 'Enfant', text: 'Je ne veux pas raccrocher. Maman a dit de ne pas raccrocher.' },
      { t: '04:37', who: 'Enfant', text: '(respiration)' },
      { t: '05:40', who: 'Enfant', text: 'J’ai touché la porte. Ma main est rouge. Ça colle.' },
      { t: '07:12', who: 'Enfant', text: 'Il y a des camions. Je les entends.' },
      { t: '08:20', who: 'Enfant', text: 'Il y a quelqu’un qui respire derrière moi. Ce n’est pas moi.' },
      { t: '09:51', who: 'Enfant', text: 'Madame ?' },
      { t: '11:06', who: 'Enfant', text: 'Maman ?' },
      { t: '12:40', who: 'Enfant', text: 'Maman, ta main. Je tiens ta main. Pourquoi elle est froide ?' },
      { t: '13:18', who: 'Enfant', text: 'Je suis là.' },
      { t: '14:01', who: 'Système', text: 'Session ouverte. Le demandeur n’a pas raccroché.' },
    ],
    clue: 'derniere_parole',
    secret: true,
    note: 'La bande n’a jamais été indexée. Elle attend une clôture.',
  },

  rec_n5_leo: {
    id: 'rec_n5_leo',
    title: 'Appel sortant — 03:22',
    date: '16/11/2026',
    time: '03:22',
    duration: '0 min 58',
    source: 'Poste 04 — identifiant du joueur',
    night: 5,
    lines: [
      { t: '00:01', who: 'Système', text: 'Appel sortant. Ligne 0.' },
      { t: '00:05', who: 'Léo ?', text: 'Allô. C’est moi. Je crois que j’ai besoin d’aide.' },
      { t: '00:14', who: 'Opérateur', text: 'Ici le centre. Vous êtes en danger ?' },
      { t: '00:22', who: 'Léo ?', text: 'Je ne sais pas où je suis. Il y a un couloir blanc. Un téléphone.' },
      { t: '00:33', who: 'Opérateur', text: 'Restez en ligne. Votre nom ?' },
      { t: '00:41', who: 'Léo ?', text: 'Léo Vasseur. J’ai vingt et un ans. Je travaille de nuit.' },
      { t: '00:49', who: 'Opérateur', text: 'Monsieur, vous êtes en train de vous appeler vous-même.' },
      { t: '00:55', who: 'Léo ?', text: 'Je sais.' },
    ],
    clue: 'voix_leo',
    note: 'L’appel sortant est daté de 03:22. Le rapport de présence indique que l’opérateur était en pause.',
  },

  rec_mere: {
    id: 'rec_mere',
    title: 'Nora Vasseur — appel personnel',
    date: '14/03/2011',
    time: '22:55',
    duration: '1 min 12',
    source: 'Poste 04 — central historique',
    night: 6,
    requires: 'rh_nora_read',
    lines: [
      { t: '00:02', who: 'Nora', text: 'C’est moi. Je rentre tard, il y a encore du monde. Ne m’attends pas pour manger.' },
      { t: '00:16', who: 'Enfant', text: 'Tu prends le bus ?' },
      { t: '00:20', who: 'Nora', text: 'Le 12. Écoute, il y a du bruit dans la cage d’escalier. Tu sens quelque chose ?' },
      { t: '00:31', who: 'Enfant', text: 'Ça sent le gaz. Ça pique la gorge.' },
      { t: '00:35', who: 'Nora', text: 'D’accord. Tu prends tes clés et tu descends chez Mme Ferrand. Tout de suite. Tu ne raccroches pas, tu redescends.' },
      { t: '00:44', who: 'Nora', text: 'N’allume rien. Tu m’entends ? N’allume rien dans l’appartement.' },
      { t: '00:51', who: 'Enfant', text: 'Et toi ?' },
      { t: '00:55', who: 'Nora', text: 'Je monte, je prends mes affaires et je descends. Deux minutes.' },
      { t: '01:05', who: 'Enfant', text: 'Maman ?' },
      { t: '01:09', who: 'Nora', text: 'Je t’aime. Descends.' },
    ],
    clue: 'nora_vasseur',
    optional: true,
    secret: true,
  },

  rec_fontaine_2026: {
    id: 'rec_fontaine_2026',
    title: 'Adèle Fontaine — 14/11/2026',
    date: '14/11/2026',
    time: '02:31',
    duration: '3 min 07',
    source: 'Ligne 2 — appel entrant',
    night: 3,
    lines: [
      { t: '00:03', who: 'Opératrice', text: 'Centre 911 de Bellgrave, bonsoir.' },
      { t: '00:08', who: 'Mme Fontaine', text: 'Bonsoir. C’est madame Fontaine. Le chat ne mange pas.' },
      { t: '00:19', who: 'Opératrice', text: 'Madame Fontaine… Le fichier indique que vous êtes décédée le 4 août.' },
      { t: '00:27', who: 'Mme Fontaine', text: 'Ah. C’est vrai. On m’a dit.' },
      { t: '00:35', who: 'Opératrice', text: 'Qui vous a dit ?' },
      { t: '00:40', who: 'Mme Fontaine', text: 'Le monsieur du poste quatre. Il est gentil. Il dit que je peux encore appeler, si ça me rassure.' },
      { t: '01:02', who: 'Opératrice', text: 'Je vais devoir signaler cet appel.' },
      { t: '01:08', who: 'Mme Fontaine', text: 'Faites. Moi, je ne peux plus rien signaler.' },
      { t: '01:27', who: 'Mme Fontaine', text: 'Dites à Joseph que je suis là.' },
      { t: '01:44', who: 'Opératrice', text: 'Joseph est mort, madame.' },
      { t: '01:51', who: 'Mme Fontaine', text: 'Oui. Moi aussi.' },
      { t: '02:12', who: 'Mme Fontaine', text: 'Bonne nuit, mademoiselle.' },
    ],
    clue: 'mme_fontaine_dcd',
    note: 'Appel impossible. Origine téléphonique : ligne fixe de l’appartement, résiliée en août 2026.',
  },

  rec_mere_2011_bis: {
    id: 'rec_mere_2011_bis',
    title: 'Bande 44-08 — 23:41:10',
    date: '14/03/2011',
    time: '23:41',
    duration: '0 min 51',
    source: 'Central historique — bobine 6, face A',
    night: 6,
    requires: 'archive_code',
    lines: [
      { t: '00:00', who: 'Voix', text: 'Centre 911 de Bellgrave.' },
      { t: '00:04', who: 'Enfant', text: 'Maman ?' },
      { t: '00:07', who: 'Voix', text: 'Ne quittez pas.' },
      { t: '00:12', who: 'Enfant', text: 'Je suis là. Je suis descendu. Il y a les voisins.' },
      { t: '00:16', who: 'Enfant', text: 'J’ai les mains noires. Le monsieur me dit de lâcher le téléphone.' },
      { t: '00:22', who: 'Voix', text: 'Veuillez patienter.' },
      { t: '00:27', who: 'Enfant', text: 'Maman, ta main est froide.' },
      { t: '00:31', who: 'Enfant', text: 'Tu peux raccrocher maintenant.' },
      { t: '00:38', who: 'Enfant', text: 'Maman ?' },
      { t: '00:44', who: 'Système', text: 'Appel interrompu du côté du demandeur.' },
      { t: '00:49', who: 'Système', text: 'Session ouverte.' },
    ],
    clue: 'derniere_parole',
    optional: true,
    secret: true,
  },

  rec_n5_autopsie: {
    id: 'rec_n5_autopsie',
    title: 'Dictaphone — levée de corps',
    date: '15/03/2011',
    time: '04:20',
    duration: '2 min 38',
    source: 'Archives médicales — copie non officielle',
    night: 5,
    requires: 'archive_code',
    lines: [
      { t: '00:02', who: 'Médecin', text: 'Levée de corps, résidence des Tilleuls, bâtiment C. Victime : Vasseur, Nora, trente-quatre ans.' },
      { t: '00:16', who: 'Médecin', text: 'Corps retrouvé au troisième étage, sur le palier. Brûlures profondes, face et thorax. La main droite est soudée au combiné d’un téléphone de palier.' },
      { t: '00:39', who: 'Médecin', text: 'Il a fallu sectionner le câble. Je répète : la main ne lâche pas le combiné.' },
      { t: '01:02', who: 'Médecin', text: 'Suie dans les voies respiratoires. Elle a respiré la fumée. Elle est morte avant l’arrivée des secours.' },
      { t: '01:24', who: 'Médecin', text: 'Sur le combiné, des empreintes plus petites. Un enfant. Elles sont dans la suie, pas dans le sang.' },
      { t: '01:49', who: 'Médecin', text: 'Dernière chose. Le combiné émet encore un souffle. Le centre 911 est hors service. Le souffle continue.' },
      { t: '02:12', who: 'Médecin', text: 'Je coupe l’enregistrement. On ne met pas ça dans le rapport.' },
    ],
    clue: 'mains_nora',
    secret: true,
    optional: true,
    note: 'Copie conservée par le médecin légiste. Le combiné n’a jamais été retrouvé dans les scellés.',
  },

  rec_magneto_2011: {
    id: 'rec_magneto_2011',
    title: 'Cassette 11-44-08 — lecture seule',
    date: '14/03/2011',
    time: '23:41',
    duration: '14 min 03',
    source: 'Magnétoscope — réserve du sous-sol',
    night: 2,
    requires: 'visit:sous_sol',
    lines: [
      { t: '00:00', who: 'Système', text: '(bruit de bande, compteur bloqué sur 14:03)' },
      { t: '00:04', who: 'I. Voss', text: 'Ceci n’est pas une consigne. C’est ce que j’ai entendu dans la réserve.' },
      { t: '00:12', who: 'I. Voss', text: 'Le magnétoscope n’est pas branché. La bande tourne quand même. Elle a quatorze minutes et trois secondes.' },
      { t: '00:24', who: 'Enfant', text: 'Allô ? Madame ?' },
      { t: '00:31', who: 'Système', text: 'Veuillez patienter.' },
      { t: '00:39', who: 'I. Voss', text: 'Ils ont coupé la ligne, mais la bande se réarme toute seule. Chaque nuit, à la même minute.' },
      { t: '00:52', who: 'Enfant', text: 'J’ai du noir sur les mains. Ça ne part pas.' },
      { t: '01:04', who: 'I. Voss', text: 'Quand vous lirez ça, ne rembobinez pas. Il ne faut pas qu’il recommence.' },
      { t: '01:18', who: '(bruit)', text: 'Le compteur revient à 00:00. La bande se rembobine seule.' },
    ],
    clue: 'magneto_2011',
    note: 'Cassette VHS 11-44-08, rangée dans la réserve du sous-sol. La bande est encore chaude.',
  },

  rec_n6_fond: {
    id: 'rec_n6_fond',
    title: 'Bande 44-08 — piste de fond',
    date: '14/03/2011',
    time: '23:41:37',
    duration: '3 min 12',
    source: 'Central historique — piste non mixée',
    night: 6,
    requires: 'rh_nora_read',
    lines: [
      { t: '00:00', who: 'Souffle', text: '(respiration rapide, proche du micro)' },
      { t: '00:11', who: 'Voix de femme', text: 'Léo. Ne regarde pas en haut.' },
      { t: '00:19', who: 'Enfant', text: 'Maman ? Où tu es ?' },
      { t: '00:28', who: '(bruit)', text: 'Quelque chose de lourd glisse sur le carrelage. Le bruit s’arrête contre le combiné.' },
      { t: '00:47', who: 'Voix de femme', text: 'Je suis là. Je ne raccroche pas.' },
      { t: '01:12', who: '(bruit)', text: 'Des doigts tapent sur le plastique. Un ongle se casse. Le tapotement continue.' },
      { t: '01:44', who: 'Enfant', text: 'Ça coule sous la porte. C’est chaud.' },
      { t: '02:03', who: 'Système', text: 'Session ouverte. Le demandeur n’a pas raccroché.' },
      { t: '02:31', who: 'Voix de femme', text: 'Léo, je suis là. Je ne raccroche pas.' },
      { t: '02:38', who: '(bruit)', text: 'Le combiné tombe. La bande continue sur le silence, puis sur un souffle.' },
      { t: '03:01', who: 'Système', text: 'Session non clôturée. Reprise programmée.' },
    ],
    clue: 'mains_nora',
    secret: true,
    optional: true,
    note: 'Piste isolée sous l’appel de l’enfant. Aucune voix de femme n’a été enregistrée ce soir-là sur cette ligne.',
  },
  // ── v6.0 — deux bandes de la nuit 11 « La dernière nuit » ──────────────────
  rec_n11_voix_rendue: {
    id: 'rec_n11_voix_rendue',
    title: 'Bande de service — la voix rendue',
    date: '23 novembre 2026',
    time: '02:40',
    duration: '1 min 48',
    source: 'Studio de secours — sortie de la porteuse 04,4 MHz',
    night: 11,
    lines: [
      { t: '00:00', who: 'Système', text: 'Porteuse 04,4 MHz. Dernière boucle en cours.' },
      { t: '00:14', who: 'Voix de Nora', text: 'Ici Nora, je suis au standard, quelqu’un m’entend ?' },
      { t: '00:31', who: 'Standard', text: 'La voix se détache de la porteuse. Elle ne répète pas : elle dit merci, et se tait.' },
      { t: '01:02', who: 'Léo', text: 'Léo Vasseur. Mon fils. Alors la dernière ligne ne sera pas une boucle : ce sera une réponse.' },
      { t: '01:35', who: 'Système', text: 'Porteuse close. Le relais de Mireval est froid.' },
    ],
    clue: 'n11_voix_rendue',
    secret: true,
  },
  rec_n11_cloture_suture: {
    id: 'rec_n11_cloture_suture',
    title: 'Bande SUTURE — clôture de site',
    date: '22 novembre 2026',
    time: '23:02',
    duration: '1 min 12',
    source: 'Archives municipales — chemise « Bellgrave, clôture de site »',
    night: 11,
    lines: [
      { t: '00:00', who: 'Claire Delcourt', text: 'Chemise SUTURE jamais archivée. « Bellgrave — clôture de site, nuit du 22 au 23 novembre 2026 ».' },
      { t: '00:22', who: 'Voix SUTURE', text: 'Dix appels à traiter. Trois décisions. Une voix à rendre.' },
      { t: '00:47', who: 'Claire Delcourt', text: 'La dernière page du registre rouge n’est pas écrite. Elle se remplit au choix.' },
      { t: '01:05', who: 'Système', text: 'Fin de la bande. Dossier classé sans mention SUTURE.' },
    ],
    clue: 'n11_dossier_final',
    secret: true,
  },

};

export const DOCS: Record<string, DocDef> = {
  consignes: {
    id: 'consignes',
    folder: 'dossiers',
    title: 'Consignes de nuit — poste 04',
    night: 1,
    date: 'Révision 11/2026',
    body: `## Unité de nuit

Bienvenue au centre 911 de Bellgrave. Votre poste traite les appels 911 du secteur nord, la nuit, de 22:00 à 06:00.

**Règles de conduite**
- Répondre avant la quatrième sonnerie. Se présenter : « Centre 911 de Bellgrave, bonsoir. »
- Qualifier l’urgence : nature, adresse, victimes. Transmettre à la répartition : pompiers, police ou ambulance.
- Ne jamais révéler votre nom de famille à un appelant.
- Ne jamais rappeler un numéro interne depuis la ligne 0.
- Les appels de la ligne 0 ne sont pas transférables.
- Consigner toute anomalie dans un rapport. Le rapport est un document officiel.

**Procédure d’écoute**
1. Annoncer la ligne concernée.
2. Écouter sans intervenir pendant au moins trente secondes.
3. Noter les éléments factuels : heure, propos, numéro, durée.
4. Ne pas comparer vos notes avec celles des autres opérateurs.

**Rappel de la direction**
Le centre assure une continuité de service. Les écarts de transcription constatés sur les bandes ne constituent pas des incidents techniques.

_N’oubliez pas de badger en entrant et en sortant. Le bâtiment conserve une partie des communications pendant trente jours._

— R. Kessler`,
  },
  note_interne: {
    id: 'note_interne',
    folder: 'dossiers',
    title: 'Note interne — remplacement poste 04',
    night: 1,
    date: '04/09/2026',
    body: `De : R. Kessler
À : Direction des opérations — SUTURE

**Objet : vacance du poste 04**

M. Voss a quitté ses fonctions le 3 septembre sans préavis. Conformément à la procédure de continuité, son accès a été suspendu et son casier vidé.

Le poste 04 doit être pourvu avant la prochaine période de nuit. Le profil recherché reste le même : jeune, célibataire, disponible, sans attache professionnelle récente. Le service RH a transmis trois candidatures issues du dispositif de résonance.

Merci de ne pas évoquer le départ de M. Voss avec les équipes. Les rumeurs nuisent à la qualité d’écoute.

_Rien n’indique que M. Voss ait rencontré un problème. Il n’a pas laissé de lettre._`,
    clue: 'voss_disparu',
  },
  dossier_voss: {
    id: 'dossier_voss',
    folder: 'rh',
    title: 'Dossier du personnel — VOSS, Ilya',
    night: 1,
    body: `## VOSS Ilya
Né le 12/04/1985 à Bellgrave.
Embauche : 03/10/2023 — opérateur 911 de nuit, poste 04.

**Évaluation 2024** : excellente qualité d’écoute. Capacité à « tenir la ligne » au-delà de la moyenne. A demandé à consulter le central historique. Demande refusée (motif : zone non accessible).

**Évaluation 2025** : fatigue signalée. Deux absences non justifiées en février. A été vu au niveau −1 sans badge. Rappel à l’ordre.

**03/09/2026** : démission pour raisons personnelles. Départ immédiat.
Solde de tout compte réglé. Aucun préavis.

**Note du superviseur** : ne pas laisser d’accès au local technique. Le poste 04 est prioritaire pour la continuité de la ligne 0.

_Pièce jointe manquante : lettre de démission._`,
    clue: 'voss_disparu',
    requires: 'visit:bureau',
  },
  rapport_incident_2011: {
    id: 'rapport_incident_2011',
    folder: 'archives',
    title: 'Rapport municipal — Tilleuls, 2011',
    night: 1,
    date: '18/03/2011',
    body: `**Explosion — Résidence des Tilleuls, 44 rue des Tilleuls.**
Nuit du 14 mars 2011, 23:41.

Trois victimes : Nora Vasseur (34 ans), Marc Delorme (61 ans), Lucie Delorme (58 ans). Origine retenue : fuite de gaz sur la colonne montante du bâtiment C.

**Délai d’intervention**
Le premier appel est enregistré à 23:41. Les secours sont engagés à 23:57. Le rapport de la compagnie de dispatching mentionne un « défaut de prise en charge » dans la file d’attente.

Une version ultérieure du rapport indique que l’appel n’a pas été transféré à la répartition des secours et qu’aucun opérateur ne l’a traité. Le paragraphe a été retiré de la version publique à la demande du prestataire technique, la société SUTURE, alors en phase d’essai sur le site.

Les secours décrivent Mme Vasseur retrouvée au palier du troisième étage, la main droite soudée au combiné d’un téléphone de palier. Le câble a été sectionné pour dégager le corps. Le combiné n’a pas été conservé dans les scellés.

Le fils de Mme Vasseur, âgé de six ans, a été retrouvé chez une voisine. Il avait les mains couvertes de suie et répétait qu’il ne fallait pas raccrocher. Il a été placé chez sa tante à la fin du mois.

_Le dossier a été classé sans suite administrative en 2012._`,
    clue: 'enregistrement_2011',
    requires: 'visit:archives',
  },
  schema_lignes: {
    id: 'schema_lignes',
    folder: 'technique',
    title: 'Schéma de brassage — ligne 0',
    night: 2,
    date: 'Plan révisé 2019',
    body: `**Bâtie principale — niveau −1**

Lignes 1 à 24 : réseau public, répartiteur SUTURE.
Lignes internes 101–108 : postes opérateurs 911.
**Ligne 0** : raccordement direct au central historique de Bellgrave (1974–1998). Non raccordée au réseau public. Alimentation indépendante.

Le câble 0 est repéré en rouge sur le plan. Il traverse la dalle du local technique et aboutit à une bâtie manuelle à fiches, encore alimentée.

_Note manuscrite au crayon_ : « ne pas débrancher sous tension — la ligne se réarme seule ».
_Autre note, autre écriture_ : « elle sonne même quand le courant est coupé ».`,
    clue: 'ligne_0',
    requires: 'visit:technique',
  },
  journal_technique: {
    id: 'journal_technique',
    folder: 'technique',
    title: 'Journal technique — baie de brassage',
    night: 2,
    date: 'Août–septembre 2026',
    body: `Journal des interventions — niveau 1.

**12/02/2026** — Remplacement du ventilateur du rack B. Ligne 3 : interférences intermittentes. Aucune action.
**03/08/2026** — Ligne 0 : sonnerie constatée sans alimentation secteur. Le câble 0 n’entre pas dans le tableau. Mesure impossible.
**28/08/2026** — Demande d’accès de I. Voss au local technique. Refusée par la supervision.
**02/09/2026 — 04:07** — Surtension sur la ligne 0. Le compteur mécanique a tourné quatorze minutes. Aucun défaut relevé.

Le bac de récupération contenait une pellicule rouge, épaisse, à l’odeur de cuivre. Le technicien n’a pas consigné la découverte. Il a essuyé ses mains sur sa combinaison et il est remonté.

Le câble 0 descend dans l’ancien central téléphonique de Bellgrave, en service de 1974 à 1998, condamné mais jamais démonté.

**RVA-6** — le registre conserve une « session ouverte » par appel interrompu. Une session ne peut être fermée que par la voix du demandeur initial. Aucune procédure de clôture n’est documentée.

_Note du chef d’équipe : ne plus consigner la ligne 0. Les écarts sont des artéfacts de mesure._`,
    effect: { clue: ['souterrain', 'techniques'] },
  },
  registre_2011: {
    id: 'registre_2011',
    folder: 'archives',
    title: 'Registre des appels — 14/03/2011',
    night: 3,
    date: '14/03/2011',
    body: `Extrait du registre automatique RVA-6.

22:58 — entrant — 01 44 08 00 12 — clôturé.
23:06 — entrant — 01 44 08 00 12 — clôturé.
23:40 — entrant — 01 44 08 00 12 — clôturé.
**23:41 — entrant — 01 44 08 00 12 — file d’attente 3 — NON TRAITÉ.**
23:41 — sortant — 101 — opérateur 04 — inconnu.
23:42 — entrant — 01 44 08 22 71 — clôturé.
23:43 — entrant — 01 44 08 93 06 — clôturé.
…
**23:55 — entrant — 01 44 08 31 10 — file d’attente 1 — TRANSFÉRÉ.**
23:57 — sortant — répartition incendie — opérateur 04 — 14 sec.

Le registre présente une rupture de séquence entre 23:41 et 23:55. Les enregistrements de la ligne 0 pour cette période sont sur la bobine 6, non numérisée.

_Vérifier : pourquoi l’appelant de 23:41 n’apparaît-il qu’une fois ?_`,
    clue: 'enregistrement_2011',
    requires: 'visit:archives',
  },
  lettre_voss: {
    id: 'lettre_voss',
    folder: 'archives',
    title: 'Lettre non envoyée — I. Voss',
    night: 3,
    date: '01/09/2026',
    body: `À qui lira ça,

Je ne suis pas parti. Je n’ai pas démissionné. J’ai demandé à voir le central, on m’a dit non. J’ai demandé pourquoi la ligne 0 apparaissait dans mes écoutes, on m’a dit que je confondais.

J’ai écouté la bobine 6. Il y a un enfant. Il dit « allô » deux fois, puis il attend. Le système lui répond « veuillez patienter ». Personne ne vient. Quatorze minutes.

Ils appellent ça une session ouverte. Ils disent qu’il faut la fermer avec la voix du demandeur. Ils disent que c’est impossible, que le demandeur est trop jeune, qu’il ne se souvient pas. Alors ils la laissent ouverte et ils compensent.

J’ai refusé. Depuis, ma voix passe dans les appels. J’ai entendu ma propre voix répondre à une femme que je n’ai jamais eue au téléphone. Elle disait « je suis là ».

Ne prenez pas le poste 04. Si vous l’avez déjà pris, ne restez pas après 03:00. Et si la ligne 0 sonne, ne dites pas les mots qu’elle attend.

I VOSS`,
    clue: 'lettre_ilya',
    optional: true,
    requires: 'visit:archives',
  },
  carnet_ilya: {
    id: 'carnet_ilya',
    folder: 'archives',
    title: 'Carnet de Voss — pages déchirées',
    night: 5,
    date: '2026',
    body: `**Page 3**
La machine ne copie pas les voix. Elle se cale sur quelque chose qui n’a pas été dit. Plus la perte est proche, plus le calage est stable. C’est pour ça qu’ils nous choisissent. C’est pour ça qu’ils m’ont choisi.

**Page 7**
Trois opérateurs cette année. Trois qui ont perdu quelqu’un. Je ne crois pas aux coïncidences. Le service RH appelle ça « résonance ». Kessler appelle ça « disponibilité émotionnelle ».

**Page 11**
L’enfant de 2011 n’a jamais raccroché. Sa voix est dans la bobine. Le système attend qu’il soit assez grand pour finir la phrase. Mais il ne sait pas qu’il attend, lui.

**Page 14**
J’ai essayé de dire les mots à la place de l’enfant. Ça n’a pas marché. La machine a reconnu la différence. Elle a dit « locuteur non conforme ». Après ça, elle a utilisé ma voix pour la femme du 22. Je ne peux plus répondre sans entendre ma propre phrase revenir.

**Page 19**
Si quelqu’un lit ça : la fermeture ne se fait pas par la peur. Elle se fait par la voix du demandeur, avec la phrase que l’enfant n’a pas pu dire. Cherchez la mère. Cherchez le poste quatre.

_Le reste du carnet est arraché._`,
    clue: 'anchor',
    secret: true,
    requires: 'doc_read:sonia_note',
  },
  sonia_note: {
    id: 'sonia_note',
    folder: 'rh',
    title: 'Note de Sonia Varga',
    night: 5,
    date: '15/09/2026',
    body: `J’ai trouvé un carnet dans la gaine technique, derrière la bâtie. Je n’ai pas tout lu. Je n’ai pas envie de finir comme lui.

Ce que j’ai compris : le central est plus vieux que le bâtiment. La ligne 0 n’est pas une ligne téléphonique. C’est le central qui parle tout seul, et nous, on lui donne de la matière.

Kessler sait. Il a dit « laissez le poste quatre tranquille ». Il n’a pas dit pourquoi.

Si vous lisez ça et que vous êtes le nouveau : ne prenez pas la ligne 0. Ne cherchez pas l’enfant. Partez avant la sixième nuit.

S. V.`,
    clue: 'sonia_carnet',
    optional: true,
  },
  rapport_suture: {
    id: 'rapport_suture',
    folder: 'archives',
    title: 'Rapport interne SUTURE — 2012',
    night: 5,
    date: '02/02/2012',
    body: `**Objet : retour d’exploitation RVA-6 — site de Bellgrave**

L’incident du 14 mars 2011 a mis en évidence un comportement non documenté du module de complétion : lorsqu’un appel n’est pas clôturé par le demandeur, le système conserve la session active et tente de la compléter par génération vocale.

Le module a produit 14 minutes de dialogue synthétique avant l’arrêt du système. Les quatre dernières minutes ne contiennent aucun mot : un souffle d’enfant, un bruit de succion, et un choc répété contre une porte. Le contenu généré n’a pas été diffusé.

**Recommandation** : ne pas corriger le module. La fonctionnalité de complétion est utilisée par trois autres sites et améliore les indicateurs de continuité. Le dossier de l’incident sera clos pour continuité d’exploitation. Le prestataire indemnisera les familles à l’amiable.

_L’opérateur du poste 04 de l’époque, Mme N. Vasseur, figure parmi les victimes. Aucun lien n’a été établi entre son décès et la session ouverte._

**Signé** : Direction des systèmes vocaux, SUTURE.`,
    clue: 'preuve_suture',
    secret: true,
    requires: 'archive_code',
  },
  rh_nora: {
    id: 'rh_nora',
    folder: 'rh',
    title: 'Dossier du personnel — VASSEUR, Nora',
    night: 5,
    date: '1999–2011',
    body: `## VASSEUR Nora
Née le 18/07/1976.
Embauche : 04/01/1999 — opératrice de nuit, central de Bellgrave, poste 04.

**2010** : passage au centre 911, poste 04. Charge de nuit. Fils unique, Léo, né en 2005.

**14/03/2011** : décès. Brûlures profondes, main droite soudée au combiné du palier. Le dossier est clôturé. Le poste 04 est remis en service le 02/05/2011.

**Note RH** : le fils de Mme Vasseur a appelé le 911 le soir de l’incident. L’appel n’a pas été traité. La direction a demandé que cet élément ne figure pas dans le rapport public.

**Pièce jointe** : photographie d’identité, 2010. Au dos : « Nora, 2009 ».

_Le poste 04 a été occupé successivement par cinq opérateurs depuis 2011. Aucun n’est resté plus de deux ans._`,
    clue: 'nora_vasseur',
    secret: true,
    requires: 'archive_code',
  },
  lettre_leo: {
    id: 'lettre_leo',
    folder: 'rh',
    title: 'Dossier de placement — L. Vasseur',
    night: 6,
    date: '2011',
    body: `**Service de l’aide sociale à l’enfance — Bellgrave**

Enfant : Léo Vasseur, 6 ans.
Événement : décès de la mère, 14/03/2011. Père inconnu. Aucune famille proche dans le département, hormis une tante à Lyon.

Observation de la voisine : « L’enfant est resté dans le couloir avec le téléphone. Il avait les mains noires de suie, et du sang séché sous les ongles. Il répétait qu’il ne fallait pas raccrocher. Il a fallu le lui retirer des mains. »

L’enfant n’a pas assisté à l’enterrement. Il a été suivi pendant deux ans. Aucun souvenir précis de la nuit. Le psychologue note une « onde de deuil sans représentation ».

À sa majorité, Léo Vasseur a demandé le dossier de sa mère. Il n’a pas obtenu les pièces médicales.

**Note manuscrite** (ajoutée en 2026) : « Il a demandé le poste de nuit. Il a été embauché. »`,
    clue: 'enfant_2011',
    secret: true,
    optional: true,
    requires: 'finale_open',
  },
  memo_suture: {
    id: 'memo_suture',
    folder: 'dossiers',
    title: 'Mémo continuité — unité de nuit',
    night: 4,
    date: '16/11/2026',
    body: `À l’attention du superviseur de site.

À la suite des « écarts de transcription » signalés au poste 04, la direction rappelle que les rapports sont des documents de continuité. Ils ne doivent pas contenir d’interprétation personnelle.

Les opérateurs sont invités à ne pas comparer les bandes entre elles. Toute comparaison doit faire l’objet d’une autorisation écrite.

La ligne 0 est un équipement historique. Elle ne fait pas partie du réseau. Les appels provenant de la ligne 0 ne doivent pas être traités comme des appels 911.

**Après 03:00, le superviseur de site prend la responsabilité des écoutes.**`,
    requires: 'visit:bureau',
  },
  // ── v4.3 — LE MONDE VIVANT : documents des nouvelles pièces ───────────────
  lettre_demission_voss: {
    id: 'lettre_demission_voss',
    folder: 'rh',
    title: 'Lettre de démission non signée — I. Voss',
    night: 1,
    date: '03/09/2026',
    requires: 'visit:vestiaire',
    clue: 'vestiaire_voss',
    body: `**Déclaration de démission**

Je soussigné, Ilya Voss, opérateur de nuit au centre 911 de Bellgrave, déclare quitter mon poste à compter de ce jour.

_Non. Je ne peux pas signer ça._

On m’a demandé de partir avant la fin de la nuit. On a vidé mon casier pendant que j’étais à la bâtie. Ils ont gardé ma clé, mon badge et mon manteau. Ils ont dit que ce serait plus simple pour tout le monde.

Je n’ai pas démissionné.

**Note RH agrafée** : « Dossier suspendu. Ne pas clôturer avant que le poste 04 soit pourvu. La lettre sera signée par l’occupant suivant si nécessaire. »

— R. Kessler, superviseur de site`,
  },
  maintenance_ascenseur: {
    id: 'maintenance_ascenseur',
    folder: 'technique',
    title: 'Carnet d’entretien — ascenseur du palier',
    night: 2,
    date: '2011–2026',
    requires: 'visit:palier',
    clue: 'ascenseur_boucle',
    body: `**Ascenseur n° 2 — palier niveau 1**

14/03/2011 — Consigne reçue : condamner le niveau −2. Le câble de sécurité est sectionné à la demande de SUTURE. La cabine ne doit plus desservir la réserve.

02/04/2011 — L’afficheur marque « −2 » sans que le bouton soit pressé. Remise à zéro. Défaut récurrent.

03/09/2026 — I. Voss a demandé l’arrêt de l’ascenseur. Refusé. Il a dit : « Elle descend toute seule pour aller chercher quelqu’un. »

17/09/2026 — La cabine s’est arrêtée seule au niveau −2 pendant quatorze minutes. Personne n’est monté ni descendu. Le journal de bord de la cabine indique : « session ouverte ».

_Note du technicien : le carillon retentit parfois à 23:41. Je ne monte plus dans cette cabine._`,
  },
  lettre_interne: {
    id: 'lettre_interne',
    folder: 'dossiers',
    title: 'Lettre interne — I. Voss à l’occupant du poste 04',
    night: 1,
    date: '01/09/2026',
    requires: 'visit:vestiaire',
    clue: 'lettre_interne',
    body: `À l’occupant du poste 04,

Si vous lisez cette lettre, c’est qu’on vous a donné mon casier, ou qu’on vous a dit de le vider. Dans les deux cas, je suis désolé.

Je n’ai pas quitté le centre. Ils ont coupé mon badge et ils ont dit que j’étais parti. Je suis descendu jusqu’à la réserve. Le magnétoscope tourne encore. J’ai vu la bande de 2011 : l’enfant n’a jamais raccroché, et le système attend qu’il finisse sa phrase.

Ne répondez pas à la ligne 0. Ne dites pas les mots qu’elle attend. Si vous trouvez ma veste, ne cherchez pas ma clé : elle ouvre une porte qui n’existe pas sur les plans.

Et surtout : ne prenez pas la sixième nuit. Partez avant 03:00.

Ilya Voss`,
  },
  procedure_ilya: {
    id: 'procedure_ilya',
    folder: 'technique',
    title: 'Procédure de mise en attente — local technique',
    night: 5,
    date: '04/09/2026',
    body: `**Objet : maintien en attente d’un opérateur non conforme**

1. Ne pas couper l’alimentation des bâtis.
2. Ne pas retirer la fiche de la ligne 0.
3. Maintenir le sujet en zone technique, température stable. Ne pas soigner les lésions des doigts : le sujet les rouvre en composant un numéro sur le béton.
4. Éviter les conversations longues. Le sujet peut restituer des phrases empruntées sans intention. Il lui arrive de parler avec la voix d’un enfant.
5. Ne pas laisser le sujet remonter au niveau 1.

Le maintien en attente prend fin lorsque la session est fermée par le demandeur initial.

**Note manuscrite** : « Vous appelez ça une procédure. C’est une tombe. » — S.`,
    clue: 'anchor',
    requires: 'visit:technique',
  },
  // ── v4.5 — REJOUER : document caché, change le sens de la présence d’Inès ──
  lettre_nora_ines: {
    id: 'lettre_nora_ines',
    folder: 'rh',
    title: 'Lettre de Nora à Inès — 2011',
    night: 5,
    date: '14/03/2011',
    requires: 'secret_lettre_ines',
    secret: true,
    optional: true,
    effect: {
      flags: { lettre_ines_lue: true, ines_verite: true },
      relation: { ines: 1 },
      note: 'Lettre de Nora à Inès : Nora lui a demandé de veiller sur Léo. Inès est revenue au centre pour tenir cette promesse.',
    },
    body: `**Lettre non envoyée — retrouvée dans le casier 04 du personnel**

Inès,

Tu as onze ans et tu lis déjà mieux que moi. Si cette lettre te parvient un jour, c’est que je n’ai pas pu sortir du central.

Ce soir, Léo est chez ta mère. Moi, je suis au poste 04. Un appel est arrivé à 23 h 41 : le nôtre. Je n’ai pas réussi à le passer. Je ne sais pas ce qui bloque la ligne. Je sais seulement que le petit va appeler, et que quelqu’un doit rester pour lui répondre.

Tu ne peux pas répondre à ma place. Tu es trop petite. Mais plus tard, quand tu seras grande, si tu entends parler d’un poste 04 ou d’une ligne qu’on n’a jamais fermée, va voir. Ne laisse pas le centre oublier qu’il a laissé un enfant sans voix.

Je ne te demande pas de me pardonner. Je te demande de ne pas croire que le silence était vide.

— Nora Vasseur

_P.-S. : Léo a peur du noir. Laisse-lui la veilleuse._

**Note RH ajoutée en 2011** : lettre saisie dans le casier de Mme Vasseur. Non remise à la destinataire. Dossier scellé jusqu’à la majorité de l’enfant.`,
  },
  // ── v5.2 — document inédit de la nuit 7 ───────────────────────────────────
  n7_manuel_standard: {
    id: 'n7_manuel_standard',
    folder: 'archives',
    title: 'Manuel du standard — procédure de nuit blanche',
    titleEn: 'Switchboard manual — white-night procedure',
    night: 7,
    date: '1974 — révisé le 14/03/2011',
    dateEn: '1974 — revised 14/03/2011',
    effect: {
      flags: { n7_manuel_lu: true },
      standard: 1,
      note: 'Manuel du standard : la nuit blanche s’ouvre quand la ligne 0 se tait. Trois gestes : écouter les six appels, monter au toit, tourner la clé. Le standard ne se rallume pas pour les morts, mais pour que les vivants répondent.',
    },
    body: `**STANDARD TÉLÉPHONIQUE — CENTRE 911 DE BELLGRAVE**
**PROCÉDURE DE NUIT BLANCHE — DOCUMENT INTERNE**

**1. Définition.** On appelle « nuit blanche » l’intervalle qui suit la fermeture d’une ligne laissée trop longtemps en attente. La neige qui tombe à l’intérieur du bâtiment signale que le standard historique (1974) s’est réveillé.

**2. Appels.** Six appels sont émis par le standard. Ils n’ont pas de durée imposée. Chaque appel accepté ajoute un rang au standard (fiche, clé, écho). Les fiches 04, 11, 13 et 00 sont prioritaires.

**3. Lieux.** La cage d’escalier relie le couloir du niveau 1 au toit. La fiche du standard dépasse de la neige sous l’antenne. Ne pas couper la ligne 00.

**4. Décision.** Au terme des six appels, l’opérateur monte au toit. S’il tourne la clé, toutes les lignes se rallument et le centre répond à nouveau. S’il repose la clé, la nuit blanche se referme sans réponse. Les deux gestes sont valides. Un seul rallume le standard.

**5. Règle morale (soulignée deux fois).** Le standard ne se rallume pas pour les morts. Il se rallume pour que les vivants arrêtent de faire semblant de ne pas entendre.

_Note manuscrite en marge : « Léo — la clé est dans le tiroir du bureau. Ne la perds pas. — N. V. »_`,
    bodyEn: `**TELEPHONE SWITCHBOARD — BELLGRAVE 911 CENTRE**
**WHITE-NIGHT PROCEDURE — INTERNAL DOCUMENT**

**1. Definition.** The interval that follows the closure of a line left on hold for too long is called a “white night”. The snow falling inside the building signals that the historic switchboard (1974) has woken up.

**2. Calls.** Six calls are sent out by the switchboard. They have no set duration. Each accepted call adds a rank to the switchboard (card, key, echo). Cards 04, 11, 13 and 00 have priority.

**3. Locations.** The stairwell links the level 1 corridor to the roof. The switchboard card sticks out of the snow beneath the antenna. Do not cut line 00.

**4. Decision.** After the six calls, the operator climbs to the roof. If they turn the key, every line lights up again and the centre answers once more. If they put the key back down, the white night closes without an answer. Both actions are valid. Only one relights the switchboard.

**5. Moral rule (underlined twice).** The switchboard does not relight for the dead. It relights so that the living stop pretending not to hear.

_Handwritten note in the margin: “Léo — the key is in the office drawer. Don’t lose it. — N. V.”_`,
  },
};

export const MAILS: Record<string, MailDef> = {
  mail_bienvenue: {
    id: 'mail_bienvenue',
    from: 'R. Kessler',
    to: 'Poste 04',
    subject: 'Votre première nuit',
    date: '12/11/2026 21:40',
    night: 1,
    body: `Léo,

Bienvenue. Votre badge est à l’accueil. Le poste 04 est celui que vous occupez, il est configuré pour votre voix.

Trois choses. Un : vous êtes seul sur les appels externes jusqu’à 02:00. Deux : vous notez tout, même ce qui vous paraît banal. Trois : ne répondez pas aux appels internes qui ne viennent pas de moi.

Le reste s’apprend sur le tas. Vous verrez, la nuit est longue mais calme.

R. Kessler
Superviseur de site`,
  },
  mail_rh_voss: {
    id: 'mail_rh_voss',
    from: 'Service RH',
    to: 'R. Kessler',
    subject: 'RE: clôture dossier Voss',
    date: '08/09/2026 09:12',
    night: 1,
    requires: 'visit:bureau',
    body: `M. Kessler,

Le dossier est clôturé. Nous n’avons pas retrouvé la lettre de démission ni la signature.

Le service informatique a confirmé que le compte a bien été fermé à 04:12 le 3 septembre. Aucun badge n’a été utilisé pour sortir après cette heure.

Merci de ne pas relancer le sujet. La direction considère le dossier comme sensible.

Cordialement,
Service RH — SUTURE`,
    clue: 'voss_disparu',
  },
  mail_conformite: {
    id: 'mail_conformite',
    from: 'Cellule conformité — SUTURE',
    to: 'Unité de nuit Bellgrave',
    subject: 'Écarts de transcription — ne pas escalader',
    date: '14/11/2026 05:02',
    night: 2,
    requires: 'line0_reported',
    body: `Bonjour,

Nous avons reçu un signalement relatif à la ligne 0. Cette ligne est un vestige du central historique. Elle n’est pas exploitée et ne génère pas d’appels réels.

Les écarts constatés sur vos bandes sont dus au module de complétion RVA-6. Ils sont normaux et ne constituent pas une anomalie au sens de la procédure.

Merci de ne plus signaler ces écarts. La continuité de service est notre priorité commune.

Cellule conformité`,
    clue: 'lissage',
  },
  mail_ines_pause: {
    id: 'mail_ines_pause',
    from: 'Inès Ferrand',
    to: 'Poste 04',
    subject: 'Tu as vu la ligne 3 ?',
    date: '13/11/2026 01:55',
    night: 2,
    body: `Léo,

Tu as écouté la ligne 3 ? Le type répète tout ce qu’il dit. J’ai mis deux minutes à comprendre que c’était deux voix, pas une.

Je vais prendre un café. Tu viens ? Il faut qu’on parle d’autre chose, sinon je vais commencer à croire que le central me parle.

Inès

P.S. Ne le dis pas à Kessler. Il est bizarre depuis une semaine.`,
  },
  mail_sonia: {
    id: 'mail_sonia',
    from: 'S. Varga',
    to: 'Poste 04',
    subject: 'Ne comparez pas les bandes',
    date: '15/11/2026 03:19',
    night: 3,
    body: `Léo.

Kessler sait que vous avez passé la nuit dans les archives. Il n’a rien dit, mais il a demandé la liste des bandes consultées.

Ne comparez plus rien sans moi. Et si vous trouvez un carnet relié au fil de fer, ne le lisez pas au poste. Lisez-le dans les sanitaires, avec de l’eau froide sur les mains. Je sais que c’est ridicule. Faites-le quand même.

J’ai déjà vu quelqu’un se perdre ici.

S.`,
    requires: 'talked_sonia',
  },
  mail_kessler_apres: {
    id: 'mail_kessler_apres',
    from: 'R. Kessler',
    to: 'Unité de nuit',
    subject: 'Consignes après incident — 16/11',
    date: '16/11/2026 03:14',
    night: 4,
    body: `Tout le monde,

L’incident de 03:03 est un défaut d’alimentation. Les lignes sont rétablies. Les services techniques interviendront demain.

Ne répondez pas aux appels de la ligne 0. Ne quittez pas le niveau 1. Le sous-sol est condamné jusqu’à nouvel ordre.

Si vous ne vous sentez pas bien, rendez-vous à l’infirmerie. Ne restez pas seul dans le couloir.

R. Kessler`,
    requires: 'after_incident',
  },
  mail_suture_n5: {
    id: 'mail_suture_n5',
    from: 'Cellule conformité — SUTURE',
    to: 'Poste 04',
    subject: 'Continuité de service — sujet : L. Vasseur',
    date: '16/11/2026 23:40',
    night: 5,
    requires: 'staff_gone',
    body: `Votre candidature a été retenue pour la période de nuit du 16 au 17 novembre.

L’unité fonctionne en autonomie. Aucun superviseur ne sera présent. Vous êtes prié de maintenir le poste actif jusqu’à 06:00.

Le local technique est accessible avec votre badge. La zone est sécurisée.

En cas de sonnerie de la ligne 0, vous pouvez répondez. L’appel vous concerne.

_Ce message n’a pas de destinataire secondaire._`,
    clue: 'kessler_sait',
  },
  mail_ilya_draft: {
    id: 'mail_ilya_draft',
    from: 'I. Voss',
    to: 'brouillon',
    subject: '(sans objet)',
    date: '01/09/2026 04:44',
    night: 5,
    requires: 'visit:archives',
    body: `Maëlle,

Le centre m’a proposé de rester. J’ai refusé. Maintenant je crois qu’ils ne me demandent plus.

Si tu reçois ce message un jour, sache que je n’ai pas choisi de partir. J’ai choisi de ne pas parler. Ce n’est pas la même chose.

La machine utilise ma voix pour rassurer les gens. Elle dit des phrases que je n’ai jamais dites. Elle a même dit ton nom.

Je t’aime. Je n’ai pas raccroché.

Papa`,
    clue: 'lettre_ilya',
    optional: true,
  },
  mail_mere: {
    id: 'mail_mere',
    from: 'N. Vasseur',
    to: 'Léo Vasseur',
    subject: 'Ce soir',
    date: '14/03/2011 18:02',
    night: 6,
    requires: 'rh_nora_read',
    body: `Mon cœur,

Je prends la nuit. Je rentrerai vers six heures. Il y a des lasagnes dans le frigo, tu les mets au four si tu as faim, pas plus de vingt minutes.

Si jamais tu appelles le centre et que je ne réponds pas tout de suite, ne raccroche pas. Je suis sur une autre ligne. Je te rappelle.

Je t’aime plus que tout.

Maman`,
    clue: 'nora_vasseur',
    optional: true,
    secret: true,
  },
  mail_kessler_convo: {
    id: 'mail_kessler_convo',
    from: 'R. Kessler',
    to: 'Poste 04',
    subject: 'Votre rapport de 02:31',
    date: '15/11/2026 04:10',
    night: 3,
    requires: 'reported:n3_c01',
    body: `Léo,

Votre rapport mentionne une appelante décédée. Je comprends ce que vous avez cru entendre. Le système utilise des voix de démonstration pour les tests de ligne.

Je vous demande de retirer le terme « anomalie ». Remplacer par « vérification technique ». C’est la formulation que la direction attend.

Nous parlerons demain, si vous êtes encore là.

R. Kessler`,
    clue: 'kessler_sait',
  },
  // ── v4.1 — messages des personnages ────────────────────────────────────────
  mail_ines_mere: {
    id: 'mail_ines_mere',
    from: 'Inès Ferrand',
    to: 'Poste 04',
    subject: 'Ma mère et les Tilleuls',
    date: '14/11/2026 03:42',
    night: 3,
    requires: 'convo:ines_mere',
    body: `Léo,

Je n’ai pas tout dit tout à l’heure. Ma mère garde le téléphone de cuisine dans son placard, débranché. Elle dit que jeter un téléphone, c’est jeter la personne qui aurait pu appeler.

SUTURE lui a fait signer une décharge de trois mille euros. Elle ne l’a jamais encaissée. Moi, j’ai pris ce poste pour retrouver la feuille de service qu’ils ont cachée. Je n’ai trouvé que des noms barrés.

Si tu descends au local technique, ne leur donne pas ta voix. Donne-leur juste ce qu’ils attendent, et referme la porte derrière toi.

Inès`,
  },
  mail_sonia_cam: {
    id: 'mail_sonia_cam',
    from: 'S. Varga',
    to: 'Poste 04',
    subject: 'La clé de la gaine',
    date: '15/11/2026 03:25',
    night: 4,
    requires: 'sonia_cam_copy',
    body: `Léo.

La copie est faite. Clé bleue, gaine des sanitaires, derrière le troisième lavabo. Ne l’ouvrez pas au poste 04 : la caméra 3 voit le poste 04.

Mon père réparait les lignes du vieux central. Il est mort devant en 1997. Le rapport a dit « négligence ». Le central, lui, n’a jamais arrêté de bourdonner.

Si je ne suis pas à l’arrêt de bus à 05 h 10, prenez la clé et montrez la bande à quelqu’un de l’extérieur. Quelqu’un qui n’a pas de badge SUTURE.

Sonia`,
  },
  mail_kessler_2011: {
    id: 'mail_kessler_2011',
    from: 'R. Kessler',
    to: 'Poste 04',
    subject: 'Feuille de service 11-44-08',
    date: '16/11/2026 04:20',
    night: 4,
    requires: 'kessler_2011',
    body: `Léo,

J’ai signé la feuille de service le 15 mars 2011, à 00 h 20. J. Ruel m’a dit que c’était une formalité pour la continuité de l’exploitation.

Je n’ai pas oublié Nora Vasseur. Je l’ai croisée tous les matins pendant douze ans. Je n’ai pas non plus oublié le petit garçon dans l’escalier.

Si vous lisez ce message, c’est que je n’ai pas eu le courage de vous le dire en face. Demain, l’un de nous deux devra porter le dossier. Faites-le mieux que moi.

R. Kessler`,
  },
  mail_ilya_maelle: {
    id: 'mail_ilya_maelle',
    from: 'I. Voss',
    to: 'Maëlle',
    subject: 'Ne jamais raccrocher',
    date: '16/11/2026 04:31',
    night: 5,
    requires: 'visit:technique',
    body: `Maëlle,

J’ai pris le poste de nuit pour que tu puisses m’appeler de l’hôpital, si jamais tu avais besoin de moi. Tu n’as jamais appelé ici. Tu appelais le répondeur. C’était mieux ainsi.

Je n’ai pas arrêté de parler. C’est la machine qui a menti avec ma voix. Un jour, quelqu’un descendra dans ce local et te dira que je n’étais pas d’accord.

Ce quelqu’un s’appelle Léo. Il tient le combiné de la main gauche, avec le petit doigt levé. Sa mère faisait pareil.

Papa`,
  },
};

export const MONITOR_LINES: MonitorLineDef[] = [
  {
    id: 'line_n1_collegues',
    label: 'LIGNE 02 — Inès / Sonia',
    note: 'Conversation entre opératrices 911. Ligne d’ambiance.',
    night: 1,
    transcript: [
      { who: 'ines', text: 'Il a dit quoi, Kessler, pour le nouveau ?' },
      { who: 'sonia', text: 'Rien. Il a dit « il est compatible ».' },
      { who: 'ines', text: 'Compatible avec quoi ?' },
      { who: 'sonia', text: 'Avec la nuit, je suppose.' },
      { who: 'ines', text: 'Tu es toujours aussi rassurante. Tu sais que l’autre, Voss, il a arrêté d’un coup ? Même pas un mot.' },
      { who: 'sonia', text: 'Les gens partent. C’est un centre 911.' },
      { who: 'ines', text: 'Il a laissé son manteau. Il l’aimait, ce manteau.' },
      { who: 'sonia', text: 'Arrête de regarder les manteaux des gens.' },
    ],
    clue: 'voss_disparu',
  },
  {
    id: 'line_n1_kessler',
    label: 'LIGNE 04 — Bureau',
    note: 'Ligne interne du superviseur. Signal faible.',
    night: 1,
    requires: 'line0_reported',
    transcript: [
      { who: 'kessler', text: 'Oui. C’est fait. Il a pris le poste hier soir.' },
      { who: 'voix', text: 'Il a la voix ?' },
      { who: 'kessler', text: 'Pas encore. Il faut du temps. Il est jeune.' },
      { who: 'voix', text: 'La dernière fois, on a perdu trois semaines. Ne le laissez pas aller au niveau moins un.' },
      { who: 'kessler', text: 'Je sais. J’ai bouché la porte.' },
      { who: 'voix', text: 'Et la ligne 0 ?' },
      { who: 'kessler', text: 'Elle sonne. Comme toujours.' },
      { who: 'voix', text: 'Alors laissez-la sonner.' },
    ],
    clue: 'kessler_sait',
  },
  {
    id: 'line_n2_echo',
    label: 'LIGNE 03 — bouclage',
    note: 'Ligne sans correspondant. Deux flux audio détectés.',
    night: 2,
    transcript: [
      { who: 'voix', text: 'Allô ?' },
      { who: 'voix', text: 'Allô ?' },
      { who: 'voix', text: 'Je suis là.' },
      { who: 'voix', text: 'Je suis là.' },
      { who: 'voix', text: 'Qui parle ?' },
      { who: 'voix', text: 'Qui parle ?' },
      { who: 'systeme', text: 'Bouclage détecté. Atténuation active.' },
      { who: 'voix', text: '(souffle)' },
    ],
    clue: 'double_appel',
  },
  {
    id: 'line_n2_suture',
    label: 'LIGNE 04 — appel sortant',
    note: 'Communication sortante depuis le bureau. Non journalisée.',
    night: 2,
    requires: 'talked_kessler',
    transcript: [
      { who: 'kessler', text: 'Oui, c’est Kessler. Il faut accélérer.' },
      { who: 'voix', text: 'Le sujet est réceptif ?' },
      { who: 'kessler', text: 'Il écoute. Il a trouvé la note de Voss, je crois. Il pose des questions.' },
      { who: 'voix', text: 'Alors laissez-le écouter. La résonance doit se faire seule.' },
      { who: 'kessler', text: 'Et s’il veut partir ?' },
      { who: 'voix', text: 'Personne ne part. Vous le savez. Voss n’est pas parti.' },
      { who: 'kessler', text: 'Il est en bas.' },
      { who: 'voix', text: 'Il est dans la ligne.' },
    ],
    clue: 'kessler_sait',
  },
  {
    id: 'line_n3_temoignage',
    label: 'LIGNE 07 — témoignage',
    note: 'Appel entrant non traité, routé automatiquement.',
    night: 3,
    transcript: [
      { who: 'appelant', text: 'Mademoiselle ? Je vous appelle pour l’immeuble. Il y a eu une explosion, en 2011. On m’a dit de témoigner aujourd’hui.' },
      { who: 'systeme', text: 'Veuillez patienter.' },
      { who: 'appelant', text: 'J’étais là. J’ai vu l’enfant. Il tenait le téléphone de la voisine. Ses mains étaient noires.' },
      { who: 'appelant', text: 'Sa mère était en haut de l’escalier. Elle ne bougeait plus. Sa main pendait au-dessus du vide.' },
      { who: 'appelant', text: 'Il répétait « elle a dit de ne pas raccrocher ». Il avait six ans.' },
      { who: 'systeme', text: 'Un opérateur va prendre votre communication.' },
      { who: 'appelant', text: 'Il n’a jamais eu personne. Le centre 911 n’a pas répondu.' },
      { who: 'appelant', text: 'À qui je parle, là ?' },
      { who: 'systeme', text: 'Session ouverte.' },
    ],
    clue: 'enregistrement_2011',
  },
  {
    id: 'line_n3_ilya',
    label: 'LIGNE 0 — signal résiduel',
    note: 'Signal détecté hors plan de raccordement. Origine interne.',
    night: 3,
    requires: 'visit:archives',
    transcript: [
      { who: 'voix', text: '… poste quatre…' },
      { who: 'voix', text: '… ne répondez pas…' },
      { who: 'voix', text: '… j’ai essayé…' },
      { who: 'vous', text: 'Allô ? Il y a quelqu’un ?' },
      { who: 'voix', text: '… vous êtes le nouveau…' },
      { who: 'vous', text: 'Qui êtes-vous ?' },
      { who: 'voix', text: '… je suis la voix du quatre…' },
      { who: 'systeme', text: 'Signal perdu.' },
    ],
    clue: 'ligne_0',
  },
  {
    id: 'line_n4_panique',
    label: 'LIGNE 05 — absence',
    note: 'Ligne du bureau. Aucun correspondant, mais la ligne est occupée.',
    night: 4,
    transcript: [
      { who: 'ines', text: 'Kessler ? Kessler, vous êtes là ?' },
      { who: 'sonia', text: 'Il est parti. Ils sont tous partis.' },
      { who: 'ines', text: 'Sonia ? Qu’est-ce que... où vous êtes ?' },
      { who: 'sonia', text: 'Ne reste pas dans la salle. Va au poste. Regarde la ligne 0.' },
      { who: 'ines', text: 'Il y a un bruit dans le couloir. Comme un souffle. Et une traînée sombre sous la porte.' },
      { who: 'sonia', text: 'Ne touche pas la poignée. C’est du sang.' },
      { who: 'ines', text: 'Sonia, il y a une main. Une main d’enfant sur la vitre.' },
      { who: 'sonia', text: 'C’est le bâtiment. Il attend qu’on parle.' },
      { who: 'ines', text: 'Je raccroche. Je vais chercher Léo.' },
      { who: 'systeme', text: 'Ligne occupée. Ligne occupée. Ligne occupée.' },
    ],
    clue: 'ines_depart',
  },
  {
    id: 'line_n5_leo',
    label: 'LIGNE 04 — voix de l’opérateur',
    note: 'Ligne interne du poste 04. Aucune communication sortante enregistrée.',
    night: 5,
    transcript: [
      { who: 'voix', text: 'Centre 911 de Bellgrave, bonsoir.' },
      { who: 'voix', text: 'Je vous écoute.' },
      { who: 'voix', text: 'Je vous écoute.' },
      { who: 'voix', text: 'Je vous écoute.' },
      { who: 'vous', text: '…' },
      { who: 'voix', text: 'Il ne répond pas. Il écrit. Je vais patienter.' },
      { who: 'systeme', text: 'Auto-écoute active. La ligne est libre.' },
    ],
    clue: 'voix_leo',
  },
  {
    id: 'line_n6_mere',
    label: 'LIGNE 0 — appel entrant',
    note: 'Signal stable. Origine : central historique. Durée : ouverte.',
    night: 6,
    requires: 'ilya_found',
    transcript: [
      { who: 'voix', text: 'Léo ?' },
      { who: 'vous', text: 'Maman ?' },
      { who: 'voix', text: 'Ne raccroche pas.' },
      { who: 'vous', text: 'Je ne raccrocherai pas.' },
      { who: 'voix', text: 'Tu es assez grand, maintenant.' },
      { who: 'vous', text: 'Assez grand pour quoi ?' },
      { who: 'voix', text: 'Pour finir la phrase.' },
      { who: 'systeme', text: 'Session ouverte. En attente du demandeur initial.' },
    ],
    clue: 'derniere_parole',
  },
];

export interface ComparePair {
  a: string;
  b: string;
  clue?: string;
  note: string;
}

export const COMPARE_PAIRS: ComparePair[] = [
  {
    a: 'rec_n2_echo',
    b: 'rec_n2_double',
    clue: 'double_appel',
    note: 'Deux copies du même appel. La seconde finit par une phrase qui n’a jamais été prononcée.',
  },
  {
    a: 'rec_fontaine_2024',
    b: 'rec_fontaine_2026',
    clue: 'mme_fontaine_dcd',
    note: 'La même voix, à deux ans d’écart. Même rythme, même respiration. Le timbre ne vieillit pas.',
  },
  {
    a: 'rec_ilya_consigne',
    b: 'rec_ilya_appel',
    clue: 'lissage',
    note: 'Entre les deux bandes, Voss cesse de donner des consignes et commence à parler à quelqu’un qui n’est plus là.',
  },
  {
    a: 'rec_2011_appel',
    b: 'rec_mere_2011_bis',
    clue: 'derniere_parole',
    note: 'Les deux bandes se complètent. L’enfant a dit « tu peux raccrocher maintenant ». Le système n’a pas enregistré la clôture.',
  },
  {
    a: 'rec_2011_appel',
    b: 'rec_n5_leo',
    clue: 'enfant_2011',
    note: 'Même souffle, même attaque sur « allô ». L’adulte et l’enfant sont la même personne.',
  },
];
