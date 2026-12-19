import type { GameState, NightDef } from '../core/types';
import { unlockedRooms } from '../core/state';

function enterNight(s: GameState, night: number): void {
  s.rooms = [...unlockedRooms(night)];
  if (!s.rooms.includes((s.flags.__room as string) ?? '')) s.flags.__room = night >= 2 ? 'salle' : 'accueil';
}

export const NIGHTS: NightDef[] = [
  {
    night: 1,
    title: 'FIRST SHIFT',
    subtitle: 'La nuit est calme. C’est ce qu’on vous a dit.',
    date: '12–13 novembre 2026',
    goal: 'Prendre le poste pour la première fois.',
    ambient: ['n1_c03', 'n1_c05', 'n1_c08', 'n1_c09'],
    briefing: [
      'Bienvenue à Bellgrave.',
      'Votre badge est à l’accueil. Le poste 04 est au premier étage.',
      'Répondez, écoutez, notez. Rien de plus.',
    ],
    setup: (s) => enterNight(s, 1),
    beats: [
      { kind: 'cine', id: 'n1_intro' },
      {
        kind: 'explore',
        goal: { type: 'visit', value: 'salle', hint: 'Rejoindre le poste 04', where: 'Salle des opérateurs — niveau 1' },
      },
      {
        kind: 'explore',
        goal: {
          type: 'doc',
          value: 'consignes',
          hint: 'Lire le tableau des consignes',
          where: 'Salle des opérateurs — mur est',
          room: 'salle',
          spot: 'doc:consignes',
        },
      },
      { kind: 'call', id: 'n1_c01' },
      {
        kind: 'explore',
        goal: {
          type: 'convo',
          value: 'ines',
          hint: 'Parler à Inès pendant la pause',
          where: 'Salle des opérateurs ou salle de repos',
          room: 'salle',
          spot: 'talk:ines',
        },
      },
      { kind: 'call', id: 'n1_c02' },
      { kind: 'interlude', id: 'il_couloir' },
      { kind: 'call', id: 'n1_c04' },
      { kind: 'call', id: 'n1_c10' },
      {
        kind: 'explore',
        goal: {
          type: 'doc',
          value: 'dossier_voss',
          hint: 'Consulter le dossier de votre prédécesseur',
          where: 'Bureau du superviseur — niveau 1',
          room: 'bureau',
          spot: 'doc:dossier_voss',
        },
      },
      { kind: 'call', id: 'n1_c06' },
      { kind: 'call', id: 'n1_c07' },
      { kind: 'cine', id: 'n1_badge' },
      { kind: 'cine', id: 'n1_outro' },
    ],
  },

  {
    night: 2,
    title: 'UNKNOWN CALLER',
    subtitle: 'Certains numéros ne devraient pas exister.',
    date: '13–14 novembre 2026',
    goal: 'Tenir la ligne. Ne pas poser de questions.',
    ambient: ['n2_opt_machine', 'n2_c03', 'n2_c05', 'n2_c07', 'n2_c09'],
    briefing: [
      'Deuxième nuit.',
      'Le superviseur vous demande de rester sur les appels externes.',
      'La salle de surveillance est accessible. Les lignes 1 à 8 sont actives.',
    ],
    setup: (s) => {
      enterNight(s, 2);
      s.flags.bureau_open = true;
    },
    beats: [
      { kind: 'cine', id: 'n2_intro' },
      {
        kind: 'explore',
        goal: {
          type: 'line',
          value: 'line_n2_echo',
          hint: 'Écouter la ligne 3, signalée comme instable',
          where: 'Salle de surveillance — banc d’écoute',
          room: 'surveillance',
          spot: 'banc',
        },
      },
      { kind: 'call', id: 'n2_c01' },
      { kind: 'call', id: 'n2_c02' },
      { kind: 'interlude', id: 'il_cafe' },
      {
        kind: 'explore',
        goal: {
          type: 'recording',
          value: 'rec_n2_echo',
          hint: 'Retrouver la bande de l’appel en boucle',
          where: 'Poste 04 — onglet Archives',
          room: 'salle',
          spot: 'poste',
        },
      },
      { kind: 'cine', id: 'n2_loop' },
      { kind: 'call', id: 'n2_c04' },
      {
        kind: 'explore',
        goal: {
          type: 'convo',
          value: 'sonia',
          hint: 'Demander à Sonia ce qu’elle sait',
          where: 'Salle de surveillance — niveau 1',
          room: 'surveillance',
          spot: 'talk:sonia',
        },
      },
      { kind: 'call', id: 'n2_c06' },
      { kind: 'call', id: 'n2_c10' },
      { kind: 'call', id: 'n2_c07' },
      { kind: 'cine', id: 'n2_outro' },
    ],
  },

  {
    night: 3,
    title: 'THE RECORDING',
    subtitle: 'La bande dit autre chose que le rapport.',
    date: '14–15 novembre 2026',
    goal: 'Comprendre ce qui cloche dans les archives.',
    ambient: ['n3_opt_neige', 'n3_c02', 'n3_c05', 'n3_c09'],
    briefing: [
      'Troisième nuit.',
      'Un opérateur a demandé les archives. Le superviseur a refusé.',
      'Votre badge donne accès au niveau −1. Personne ne vous y attendra.',
    ],
    setup: (s) => {
      enterNight(s, 3);
      s.flags.archives_open = true;
    },
    beats: [
      { kind: 'cine', id: 'n3_intro' },
      { kind: 'call', id: 'n3_c01' },
      {
        kind: 'explore',
        goal: {
          type: 'doc',
          value: 'registre_2011',
          hint: 'Consulter le registre des appels de 2011',
          where: 'Archives — niveau −1',
          room: 'archives',
          spot: 'doc:registre_2011',
        },
      },
      { kind: 'call', id: 'n3_c03' },
      { kind: 'interlude', id: 'il_vitre' },
      {
        kind: 'explore',
        goal: {
          type: 'recording',
          value: 'rec_2011_extrait',
          hint: 'Écouter la bobine 6',
          where: 'Archives — terminal de consultation',
          room: 'archives',
          spot: 'terminal',
        },
      },
      { kind: 'cine', id: 'n3_tape' },
      { kind: 'cine', id: 'n3_suture' },
      { kind: 'call', id: 'n3_c10' },
      { kind: 'call', id: 'n3_c04' },
      {
        kind: 'explore',
        goal: {
          type: 'convo',
          value: 'kessler',
          hint: 'Interroger le superviseur',
          where: 'Bureau du superviseur — niveau 1',
          room: 'bureau',
          spot: 'talk:kessler',
        },
      },
      { kind: 'call', id: 'n3_c06' },
      { kind: 'call', id: 'n3_line0' },
      { kind: 'cine', id: 'n3_outro' },
    ],
  },

  {
    night: 4,
    title: 'THE INCIDENT',
    subtitle: '03:03 — toutes les lignes sonnent.',
    date: '15–16 novembre 2026',
    goal: 'Survivre à la nuit.',
    ambient: ['n4_opt_eclair', 'n4_c03', 'n4_c09'],
    briefing: [
      'Quatrième nuit.',
      'Ne pas répondre à la ligne 0.',
      'Le superviseur est injoignable.',
    ],
    setup: (s) => {
      enterNight(s, 4);
      s.flags.pre_incident = true;
    },
    beats: [
      { kind: 'cine', id: 'n4_intro' },
      { kind: 'call', id: 'n4_c01' },
      {
        kind: 'explore',
        goal: {
          type: 'line',
          value: 'line_n4_panique',
          hint: 'Écouter la ligne du bureau',
          where: 'Salle de surveillance',
          room: 'surveillance',
          spot: 'banc',
        },
      },
      { kind: 'call', id: 'n4_c10' },
      { kind: 'interlude', id: 'il_orage' },
      { kind: 'call', id: 'n4_c02' },
      { kind: 'cine', id: 'n4_rings' },
      { kind: 'cine', id: 'n4_blood' },
      { kind: 'call', id: 'n4_all_phones' },
      {
        kind: 'explore',
        goal: {
          type: 'visit',
          value: 'couloir',
          hint: 'Sortir de la salle et chercher les autres',
          where: 'Couloir — niveau 1',
          room: 'couloir',
          spot: 'door:couloir',
        },
      },
      { kind: 'call', id: 'n4_line0' },
      { kind: 'cine', id: 'n4_outro' },
    ],
  },

  {
    night: 5,
    title: 'NOBODY IS HERE',
    subtitle: 'Le bâtiment est vide. Le centre 911, non.',
    date: '16–17 novembre 2026',
    goal: 'Trouver Ilya. Comprendre la ligne 0.',
    ambient: ['n5_c09', 'n5_c03', 'n5_opt_bande'],
    briefing: [
      'Cinquième nuit.',
      'Aucun superviseur. Aucun opérateur.',
      'Le local technique est accessible.',
    ],
    setup: (s) => {
      enterNight(s, 5);
      s.flags.staff_gone = true;
      s.flags.after_incident = true;
      s.flags.archive_code = true;
      s.flags['unlock:technique'] = true;
      s.flags.__room = 'salle';
    },
    beats: [
      { kind: 'cine', id: 'n5_intro' },
      {
        kind: 'explore',
        goal: {
          type: 'doc',
          value: 'sonia_note',
          hint: 'Lire la note laissée par Sonia',
          where: 'Poste 04 — dossier Personnel',
          room: 'salle',
          spot: 'poste',
        },
      },
      {
        kind: 'explore',
        goal: {
          type: 'doc',
          value: 'carnet_ilya',
          hint: 'Retrouver le carnet de Voss dans les archives',
          where: 'Archives — niveau −1',
          room: 'archives',
          spot: 'terminal',
        },
      },
      {
        kind: 'explore',
        goal: {
          type: 'flag',
          value: 'mirror_seen',
          hint: 'Regarder le miroir des sanitaires',
          where: 'Sanitaires — aile ouest',
          room: 'sanitaires',
          spot: 'miroir',
        },
      },
      {
        kind: 'explore',
        goal: {
          type: 'recording',
          value: 'rec_2011_appel',
          hint: 'Écouter la bobine 6, face B',
          where: 'Archives — terminal de consultation',
          room: 'archives',
          spot: 'terminal',
        },
      },
      { kind: 'call', id: 'n5_c01' },
      { kind: 'call', id: 'n5_c02' },
      { kind: 'interlude', id: 'il_magneto' },
      { kind: 'call', id: 'n5_c10' },
      { kind: 'cine', id: 'n5_corridor' },
      {
        kind: 'explore',
        goal: {
          type: 'visit',
          value: 'technique',
          hint: 'Descendre au local technique',
          where: 'Niveau −1 — porte est du couloir',
          room: 'couloir',
          spot: 'technique',
        },
      },
      {
        kind: 'explore',
        goal: {
          type: 'convo',
          value: 'ilya',
          hint: 'Parler à Ilya',
          where: 'Local technique — ligne 0',
          room: 'technique',
          spot: 'talk:ilya',
        },
      },
      { kind: 'cine', id: 'n5_leo' },
      { kind: 'cine', id: 'n5_outro' },
    ],
  },

  {
    night: 6,
    title: 'THE LAST CALL',
    subtitle: 'Il ne reste qu’une ligne à fermer.',
    date: '17–18 novembre 2026',
    goal: 'Prendre une décision.',
    ambient: ['n6_opt_sonnerie', 'n6_c04', 'n6_c09'],
    briefing: [
      'Dernière nuit.',
      'Le centre 911 est ouvert.',
      'La ligne 0 vous attend.',
    ],
    setup: (s) => {
      enterNight(s, 6);
      s.flags.finale_open = true;
      s.flags.staff_gone = true;
      s.flags.archive_code = true;
      s.flags['unlock:repos'] = true;
      s.flags['unlock:technique'] = true;
      s.flags.__room = 'salle';
    },
    beats: [
      { kind: 'cine', id: 'n6_intro' },
      { kind: 'call', id: 'n6_c01' },
      {
        kind: 'explore',
        goal: {
          type: 'doc',
          value: 'rh_nora',
          hint: 'Ouvrir le dossier de Nora Vasseur',
          where: 'Poste 04 — dossier Personnel',
          room: 'salle',
          spot: 'poste',
        },
      },
      {
        kind: 'explore',
        goal: {
          type: 'flag',
          value: 'photo_seen',
          hint: 'Regarder la photographie de la salle de repos',
          where: 'Salle de repos — niveau 1',
          room: 'repos',
          spot: 'photo_repos',
        },
      },
      { kind: 'call', id: 'n6_c02' },
      { kind: 'interlude', id: 'il_chaise' },
      { kind: 'call', id: 'n6_c03' },
      { kind: 'call', id: 'n6_c10' },
      { kind: 'cine', id: 'n6_batie' },
      { kind: 'cine', id: 'n6_corpse' },
      { kind: 'cine', id: 'n6_final' },
      { kind: 'ending' },
    ],
  },
  // ── v5.2 — nuit 7 « LA NUIT BLANCHE » (bonus débloqué après echo_zero) ────
  {
    night: 7,
    title: 'LA NUIT BLANCHE',
    subtitle: 'La neige tombe à l’intérieur. Le standard attend.',
    date: '18–19 novembre 2026 — nuit blanche',
    goal: 'Écouter les six appels du standard et décider de son sort.',
    ambient: [],
    briefing: [
      'Nuit blanche. Le centre est vide, sauf le standard.',
      'Six appels inédits. Quatre indices, un manuel, deux nouvelles pièces : la cage d’escalier et le toit.',
      'La neige tombe à l’intérieur. Montez jusqu’au toit avant l’aube.',
    ],
    setup: (s) => {
      enterNight(s, 7);
      s.flags.staff_gone = true;
      s.flags.archive_code = true;
      for (const r of ['repos', 'technique', 'toit', 'cage']) s.flags[`unlock:${r}`] = true;
      s.flags.__room = 'salle';
    },
    beats: [
      { kind: 'cine', id: 'n7_scene_reveil' },
      { kind: 'call', id: 'n7_c01' },
      { kind: 'interlude', id: 'il_n7_minuit' },
      { kind: 'cine', id: 'n7_scene_couloir' },
      {
        kind: 'explore',
        goal: {
          type: 'visit',
          value: 'cage',
          hint: 'Descendre par la cage d’escalier',
          where: 'Couloir — porte de la cage',
          room: 'couloir',
          spot: 'cage',
        },
      },
      {
        kind: 'explore',
        goal: {
          type: 'flag',
          value: 'n7_cage_marches_seen',
          hint: 'Compter les marches de la cage',
          where: 'Cage d’escalier — palier',
          room: 'cage',
          spot: 'n7_cage_marches',
        },
      },
      { kind: 'call', id: 'n7_c02' },
      { kind: 'cine', id: 'n7_scene_bureau' },
      {
        kind: 'explore',
        goal: {
          type: 'doc',
          value: 'n7_manuel_standard',
          hint: 'Lire le manuel du standard',
          where: 'Bureau du superviseur — tiroir',
          room: 'bureau',
          spot: 'n7_manuel_standard',
        },
      },
      { kind: 'call', id: 'n7_c03' },
      { kind: 'cine', id: 'n7_scene_surveillance' },
      { kind: 'call', id: 'n7_c04' },
      { kind: 'cine', id: 'n7_scene_archives' },
      { kind: 'cine', id: 'n7_scene_sanitaires' },
      { kind: 'call', id: 'n7_c05' },
      { kind: 'cine', id: 'n7_scene_repos' },
      { kind: 'interlude', id: 'il_n7_toit' },
      { kind: 'cine', id: 'n7_scene_technique' },
      {
        kind: 'explore',
        goal: {
          type: 'visit',
          value: 'toit',
          hint: 'Monter sur le toit par la cage',
          where: 'Cage d’escalier — porte du toit',
          room: 'cage',
          spot: 'toit',
        },
      },
      {
        kind: 'explore',
        goal: {
          type: 'flag',
          value: 'n7_toit_antenne',
          hint: 'Examiner la fiche du standard sous la neige',
          where: 'Le toit — antenne',
          room: 'toit',
          spot: 'n7_toit_antenne',
        },
      },
      { kind: 'call', id: 'n7_c06' },
      { kind: 'ending' },
    ],
  },
];

export function nightDef(night: number): NightDef | undefined {
  return NIGHTS.find((n) => n.night === night);
}
