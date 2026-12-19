/**
 * v5.1 — SIX INTERLUDES DE NUIT.
 * De courtes scènes de ~30 secondes entre deux appels, non jouables mais
 * lisibles au clavier et sautables. Chacune a ses textes, ses sons et son lieu.
 */
export interface InterludeLine {
  text: string;
  /** Nom de son Audio.sfx joué à l'apparition de la ligne. */
  sfx?: string;
  /** Ambiance visuelle de la ligne. */
  fx?: 'cold' | 'flash' | 'snow' | 'rain' | 'static' | 'dark';
}

export interface InterludeDef {
  id: string;
  night: number;
  title: string;
  place: string;
  /** Une phrase d'accroche affichée sous le titre. */
  tagline: string;
  lines: InterludeLine[];
  /** Durée d'affichage d'une ligne avant la suivante (ms). */
  stepMs: number;
  sfxOpen?: string;
  sfxClose?: string;
}

export const INTERLUDES: Record<string, InterludeDef> = {
  il_couloir: {
    id: 'il_couloir',
    night: 1,
    title: 'Le couloir',
    place: 'Niveau 1 — entre la salle et le bureau',
    tagline: 'Trente secondes de silence entre deux appels.',
    stepMs: 5800,
    sfxOpen: 'door',
    sfxClose: 'switch',
    lines: [
      { text: 'La porte de la salle se referme derrière vous. Le couloir sent le plastique chaud et la poussière des néons.', sfx: 'door' },
      { text: 'Au plafond, un tube grésille, hésite, puis se stabilise. Quelque part au bout, la machine à café s’ébroue.', sfx: 'switch' },
      { text: 'Vous comptez les portes. Six. Vous les avez comptées en arrivant : il y en avait six aussi. La septième est là pourtant, entre les archives et le local technique.', fx: 'static', sfx: 'static' },
      { text: 'Sur le sol, une trace humide traverse le couloir et s’arrête net devant vous. Les empreintes sont trop étroites pour un adulte.', sfx: 'step_concrete' },
      { text: 'Le tube au plafond se tait. Personne n’a éteint la lumière. Vous respirez une fois, lentement, puis vous retournez au poste 04.', sfx: 'breath' },
    ],
  },

  il_cafe: {
    id: 'il_cafe',
    night: 2,
    title: 'La machine à café',
    place: 'Niveau 1 — salle de repos',
    tagline: 'Un gobelet, trois boutons, et personne pour le boire.',
    stepMs: 5800,
    sfxOpen: 'drip',
    sfxClose: 'drip',
    lines: [
      { text: 'La salle de repos est vide. Le frigo ronfle. La machine à café clignote 03:12, comme si elle avait décidé de l’heure.', sfx: 'drip' },
      { text: 'Un gobelet en carton est déjà posé sous la buse. Il est à moitié plein. La mousse dessine deux initiales : N. V.', fx: 'cold' },
      { text: 'Vous n’avez pas appuyé sur le bouton. Pourtant un filet de café coule, s’interrompt, reprend. Le compteur ne bouge pas.', sfx: 'drip' },
      { text: 'Vous touchez le gobelet : il est chaud, presque brûlant. Sur le rebord de l’évier, une buée fine dessine une main posée à plat.', fx: 'cold', sfx: 'breath' },
      { text: 'La machine s’arrête seule. Le gobelet est maintenant plein à ras bord. Vous le laissez là. En sortant, vous évitez de regarder le couloir.', sfx: 'door' },
    ],
  },

  il_vitre: {
    id: 'il_vitre',
    night: 3,
    title: 'Une main sur la vitre',
    place: 'Niveau 1 — fenêtre de la salle des opérateurs',
    tagline: 'Il neige sur Bellgrave. Quelque chose compte les flocons.',
    stepMs: 5800,
    sfxOpen: 'static',
    sfxClose: 'whisper',
    lines: [
      { text: 'La neige descend derrière la vitre, mince, régulière. Le froid du carreau vous monte aux doigts avant même que vous le touchiez.', fx: 'snow' },
      { text: 'Une main apparaît dans la buée, de l’autre côté du verre. Cinq doigts fins, écartés, paume tournée vers vous. Elle ne gratte pas, elle attend.', fx: 'snow', sfx: 'whisper' },
      { text: 'Vous posez votre paume contre la sienne. Le verre est glacé. Derrière lui, la neige ralentit, comme si elle retenait son souffle.', fx: 'snow', sfx: 'breath' },
      { text: 'La main se retire. Les traces restent un instant, puis la buée les efface de l’intérieur, alors que la fenêtre est fermée depuis toujours.', fx: 'snow', sfx: 'static' },
      { text: 'Au loin, une voix d’enfant compte : « douze, treize, quatorze ». La neige cesse. Le carreau redevient noir.', sfx: 'chime' },
    ],
  },

  il_orage: {
    id: 'il_orage',
    night: 4,
    title: 'L’orage de 2011',
    place: 'Niveau 1 — couloir, près des fenêtres hautes',
    tagline: 'Chaque éclair rouvre un couloir qui n’existe plus.',
    stepMs: 5600,
    sfxOpen: 'thunder',
    sfxClose: 'thunder',
    lines: [
      { text: 'L’orage éclate au-dessus de Bellgrave. La pluie frappe les vitres hautes et ruisselle en traits épais sur le verre.', fx: 'rain', sfx: 'thunder' },
      { text: 'Un éclair. Pendant une seconde, le couloir est jaune, plus court, sans caméras. Les affiches portent une date : 14 mars 2011.', fx: 'flash', sfx: 'static' },
      { text: 'Un deuxième éclair. Une femme se tient au bout du couloir, un téléphone noir collé à l’oreille. Elle regarde la porte de la salle des opérateurs.', fx: 'flash', sfx: 'whisper' },
      { text: 'La pluie redouble. Sur le carrelage, des flaques se forment en quelques secondes. Dans leur reflet, la femme n’a pas bougé.', fx: 'rain', sfx: 'drip' },
      { text: 'Troisième éclair. Le couloir reprend sa couleur grise. Il n’y a plus personne. Seulement une odeur d’orage et de brûlé.', fx: 'flash', sfx: 'thunder' },
    ],
  },

  il_magneto: {
    id: 'il_magneto',
    night: 5,
    title: 'La bande sans fin',
    place: 'Niveau −1 — réserve du sous-sol',
    tagline: 'Le compteur est bloqué sur 14:03.',
    stepMs: 5800,
    sfxOpen: 'static',
    sfxClose: 'hangup',
    lines: [
      { text: 'Dans la réserve, le magnétoscope tourne tout seul. Ses voyants clignotent dans le noir, au rythme lent d’une bande qui se déroule.', sfx: 'static' },
      { text: 'Le compteur affiche 14:03. Il ne bouge pas. La cassette 11-44-08 tourne pourtant, et le ruban s’accumule sur le sol.', fx: 'static' },
      { text: 'Une voix d’enfant sort du haut-parleur : « Veuillez patienter ». Puis une femme compte : « Un, deux, trois… ». Le ruban continue de tomber.', sfx: 'whisper' },
      { text: 'Vous approchez la lampe. Sur la bande déroulée, une écriture fine a été ajoutée au stylo : « poste quatre — ne pas raccrocher ».', fx: 'static' },
      { text: 'Le magnétoscope s’arrête net. Le ruban cesse de tomber. Dans le silence, une seule seconde s’écoule au compteur : 14:04.', sfx: 'hangup' },
    ],
  },

  il_chaise: {
    id: 'il_chaise',
    night: 6,
    title: 'La chaise vide',
    place: 'Niveau 1 — salle des opérateurs, poste 04',
    tagline: 'À l’aube de la dernière nuit, le poste se souvient de vous.',
    stepMs: 5700,
    sfxOpen: 'switch',
    sfxClose: 'chime',
    lines: [
      { text: 'La salle des opérateurs est vide. Tous les écrans sont éteints, sauf un : celui du poste 04, qui affiche l’heure 03:41 en grosses lettres vertes.', fx: 'dark' },
      { text: 'La chaise est légèrement reculée. L’assise porte encore la forme de quelqu’un qui vient de se lever. Vous n’avez pourtant pas quitté le poste.', sfx: 'switch' },
      { text: 'Sur le bureau, le téléphone noir vibre une fois. Pas de sonnerie. Juste un souffle dans l’écouteur, comme une salle vide où quelqu’un attend.', fx: 'static', sfx: 'breath' },
      { text: 'Vous posez la main sur le dossier de la chaise. Il est tiède. Le cadran du poste 04 saute de 03:41 à 03:42, puis revient à 03:41.', fx: 'static', sfx: 'static' },
      { text: 'Derrière vous, le couloir s’éclaire faiblement. Quelqu’un refait sa ronde. Dans quelques minutes, la ligne 0 sonnera pour la dernière fois.', fx: 'dark', sfx: 'step_concrete' },
    ],
  },
  // ── v5.2 — deux interludes propres à la nuit 7 « LA NUIT BLANCHE » ───────
  il_n7_minuit: {
    id: 'il_n7_minuit',
    night: 7,
    title: 'Minuit blanc',
    place: 'Niveau 1 — salle des opérateurs, 02:14',
    tagline: 'La neige tombe à l’intérieur. Le temps ne passe plus.',
    stepMs: 5750,
    sfxOpen: 'static',
    sfxClose: 'chime',
    lines: [
      { text: 'La salle des opérateurs est blanche. La neige descend sans bruit entre les bureaux, s’accumule sur les claviers, recouvre les écrans éteints d’une poudre fine.', fx: 'static', sfx: 'breath' },
      { text: 'Sur votre montre, il est 02:14. Sur l’horloge murale, 02:14. Sur tous les cadrans du centre, 02:14. Le temps s’est arrêté quelque part entre la première et la deuxième sonnerie.', fx: 'flash' },
      { text: 'Le standard de bakélite du poste 04 luit faiblement dans la pénombre. Six petites lampes attendent, alignées comme des fenêtres. Aucune n’est encore allumée.', sfx: 'switch' },
      { text: 'Dans le couloir, quelqu’un compte : « Un, deux, trois… » La voix vient de la cage d’escalier. Elle monte. Chaque marche grince sous un pied qui n’a rien de lourd.', fx: 'cold', sfx: 'step_concrete' },
      { text: 'Vous prenez une grande inspiration. L’air sent le café froid, le papier ancien et la neige. Le standard attend votre prochaine décision. Il n’y aura pas de seconde nuit blanche.', sfx: 'chime' },
    ],
  },

  il_n7_toit: {
    id: 'il_n7_toit',
    night: 7,
    title: 'Le toit avant la clé',
    place: 'Niveau 3 — cage d’escalier, palier du toit',
    tagline: 'Treize marches plus haut, la fiche dépasse de la neige.',
    stepMs: 5750,
    sfxOpen: 'step_concrete',
    sfxClose: 'hangup',
    lines: [
      { text: 'Le palier du toit est étroit. La peinture verte s’écaille sur les murs. Sur la porte blindée, une plaque de tôle vissée à la main indique : « TOIT — STANDARD 13 — ACCÈS RÉSERVÉ ».', fx: 'dark', sfx: 'step_concrete' },
      { text: 'Par la lucarne, vous voyez la neige tomber dans un ciel sans lune. Elle est éclairée de l’intérieur, comme si le bâtiment lui-même tenait une lampe au-dessus de la ville.', fx: 'flash' },
      { text: 'Un câble noir longe la rampe depuis le sous-sol. Il vibre à peine. À chaque vibration, une petite lampe s’allume puis s’éteint sur le palier, tout en bas.', fx: 'static', sfx: 'static' },
      { text: 'Derrière la porte, on entend le vent. Mais le vent prononce un prénom : « Léo… » Puis une voix d’enfant compte : « Onze… douze… treize. »', fx: 'cold', sfx: 'whisper' },
      { text: 'La poignée est froide. La clé dans votre poche est chaude. Il ne reste plus qu’à pousser la porte et à décider si le standard de Bellgrave mérite une nouvelle voix.', sfx: 'chime' },
    ],
  },
};

export const INTERLUDE_ORDER: string[] = Object.keys(INTERLUDES);
