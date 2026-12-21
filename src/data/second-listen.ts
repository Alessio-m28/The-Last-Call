/**
 * v6.3 — « LA DEUXIÈME ÉCOUTE » : les 105 couches cachées (FR/EN).
 *
 * Chaque appel des 12 nuits possède une couche que la première écoute ne
 * laisse pas entendre : un souffle, une hésitation, un mot à l'envers, un
 * silence ou un écho. Elle n'apparaît qu'à partir de la 2e écoute du même
 * appel dans l'Écoute libre. Module chargé à la demande (hors premier écran).
 */
export type SecondLayerKind = 'souffle' | 'hesitation' | 'mot_inverse' | 'silence' | 'echo' | 'bruit';

export interface SecondLayer {
  callId: string;
  night: number;
  kind: SecondLayerKind;
  fr: string;
  en: string;
  clueId?: string;
  notable?: boolean;
}

export const SECOND_LAYER_KIND_LABELS: Record<SecondLayerKind, { fr: string; en: string }> = {
  souffle: { fr: 'Souffle', en: 'Breath' },
  hesitation: { fr: 'Hésitation', en: 'Hesitation' },
  mot_inverse: { fr: 'Mot à l’envers', en: 'Backward word' },
  silence: { fr: 'Silence', en: 'Silence' },
  echo: { fr: 'Écho', en: 'Echo' },
  bruit: { fr: 'Bruit de ligne', en: 'Line noise' },
};

type Row = [callId: string, night: number, kind: SecondLayerKind, fr: string, en: string, clueId?: string, notable?: boolean];

const ROWS: Row[] = [
  // ── Nuit 0 ────────────────────────────────────────────────────────────────
  ['n0_amb', 0, 'bruit', 'Sous la pluie de 22 h 49, la ligne respire au rythme de quelqu’un qui n’est pas encore assis devant le standard.', 'Under the 22:49 rain, the line breathes at the pace of someone not yet sitting at the switchboard.'],
  ['n0_c01', 0, 'souffle', 'Quand Berthe dit « poste 04 », un souffle plus jeune qu’elle se superpose au sien : c’est déjà vous, quinze ans plus tard.', 'When Berthe says “desk 04”, a breath younger than hers overlaps hers: it is already you, fifteen years later.', undefined, true],
  ['n0_c02', 0, 'hesitation', 'Le standard interne hésite avant de composer le zéro final, comme s’il attendait qu’on l’en empêche.', 'The internal switchboard hesitates before dialling the final zero, as if waiting for someone to stop it.'],
  ['n0_c03', 0, 'echo', 'Derrière la voix de l’enfant, la cage d’escalier répète « madame » avec une demi-seconde de retard.', 'Behind the child’s voice, the stairwell repeats “madam” half a second late.'],
  ['n0_c04', 0, 'bruit', 'Sur la cire chaude, un grésillement régulier dessine treize temps : l’escalier des Tilleuls compte déjà ses marches.', 'On the warm wax, a steady crackle marks thirteen beats: the Tilleuls stairwell is already counting its steps.'],
  ['n0_c05', 0, 'mot_inverse', 'Le dernier mot de l’appel est prononcé à l’envers : « reimerp » pour « premier ». La boucle bégaye son propre titre.', 'The call’s last word is spoken backwards: “tsrif” for “first”. The loop stumbles over its own title.'],
  // ── Nuit 1 ────────────────────────────────────────────────────────────────
  ['mf_n1_ferrand', 1, 'silence', 'Hélène Ferrand se tait deux secondes après « Tilleuls » : le silence a la longueur exacte d’un nom qu’elle n’ose pas dire.', 'Hélène Ferrand goes silent for two seconds after “Tilleuls”: the silence is exactly as long as a name she dares not say.'],
  ['n1_c01', 1, 'souffle', 'Avant le premier « Allô ? » de Berthe, un souffle court et trop régulier précède sa voix. Il ne vient pas de son combiné : la ligne 0 écoutait déjà.', 'Before Berthe’s first “Hello?”, a short, too-steady breath precedes her voice. It does not come from her handset: line 0 was already listening.', 'sl_souffle', true],
  ['n1_c02', 1, 'hesitation', 'Le pizzaiolo commence « Da… » puis se reprend : pendant un souffle, la ligne a dit « Da Roma » avec la voix de quelqu’un d’autre.', 'The pizzeria owner starts “Da…” then catches himself: for a breath, the line said “Da Roma” in someone else’s voice.'],
  ['n1_c03', 1, 'echo', 'L’enfant répète sa phrase avec un retard d’un mot, comme si la ligne lui soufflait ce qu’il vient de dire.', 'The child repeats his sentence one word late, as if the line were prompting what he just said.'],
  ['n1_c04', 1, 'bruit', 'Sous la voix de Nadia, un clignotant de voiture bat au rythme exact du cadran du standard.', 'Under Nadia’s voice, a car indicator ticks at the exact rhythm of the switchboard dial.'],
  ['n1_c05', 1, 'silence', 'Bastien demande une correspondance ; avant la tonalité, on entend une chaise se reculer dans une pièce vide.', 'Bastien asks for a transfer; before the tone, a chair scrapes back in an empty room.'],
  ['n1_c06', 1, 'souffle', 'La résidence des Tilleuls parle d’une seule voix, puis tous les souffles s’alignent sur le vôtre.', 'The Tilleuls residence speaks with one voice, then every breath lines up with yours.'],
  ['n1_c07', 1, 'silence', 'L’appel silencieux contient une respiration toutes les quatre secondes : elle attend que vous décrochiez pour continuer.', 'The silent call holds one breath every four seconds: it waits for you to pick up before going on.'],
  ['n1_c08', 1, 'bruit', 'L’atelier imite le bruit d’un combiné qu’on raccroche, mais le choc arrive avant que le mot « fin » soit prononcé.', 'The workshop mimics a handset being hung up, but the clack lands before the word “done” is spoken.'],
  ['n1_c09', 1, 'mot_inverse', 'La voix de femme laisse un mot à l’envers dans le grésillement : « enruob » — « bonne » nuit, retournée.', 'The woman’s voice leaves a backward word in the static: “thgin” — “night”, turned around.'],
  ['n1_c10', 1, 'hesitation', 'Suzanne Delcourt hésite sur son âge, puis rit : la ligne vient de souffler « 86 » avant elle.', 'Suzanne Delcourt hesitates over her age, then laughs: the line just whispered “86” before her.'],
  // ── Nuit 2 ────────────────────────────────────────────────────────────────
  ['mf_n2_milo', 2, 'souffle', 'Milo reprend son souffle au milieu de « radiateur » ; derrière, une femme compte jusqu’à quatorze sans se tromper.', 'Milo catches his breath in the middle of “radiator”; behind him, a woman counts to fourteen without a mistake.'],
  ['n2_c01', 2, 'hesitation', 'Camille Roux hésite avant de donner son adresse : la ligne propose « Tilleuls » puis se tait.', 'Camille Roux hesitates before giving her address: the line offers “Tilleuls”, then falls silent.'],
  ['n2_c02', 2, 'echo', 'M. Ferrand entend sa propre phrase revenir deux fois, la seconde avec le timbre de son père.', 'M. Ferrand hears his own sentence come back twice, the second time with his father’s timbre.'],
  ['n2_c03', 2, 'bruit', 'Le bouclage porte un second cadran : sous le vôtre, un cadran plus ancien tourne à contretemps.', 'The loop carries a second dial: under yours, an older dial turns off the beat.'],
  ['n2_c04', 2, 'souffle', 'André Palomer parle de ses 74 ans ; la ligne répète « 74 » avec un souffle de magnétophone.', 'André Palomer talks about being 74; the line repeats “74” with the breath of a tape recorder.'],
  ['n2_c05', 2, 'mot_inverse', 'L’enfant dit « néige » au lieu de « neige » : le mot existe à l’envers depuis 2011.', 'The child says “won-s” instead of “snow”: the word has existed backwards since 2011.'],
  ['n2_c06', 2, 'silence', 'Le poste 104 ne répond pas, mais sa ligne reste ouverte et laisse passer un courant d’air chaud.', 'Desk 104 does not answer, but its line stays open and lets a warm draught through.'],
  ['n2_c07', 2, 'bruit', 'La Pizzeria « Da Roma » a deux fours : dans le second, personne n’a jamais mis de pizza.', 'Pizzeria “Da Roma” has two ovens: nobody has ever put a pizza in the second one.'],
  ['n2_c09', 2, 'echo', 'Le poste 04 s’appelle lui-même ; sa voix de retour a une demi-seconde d’avance sur la vôtre.', 'Desk 04 calls itself; its returning voice is half a second ahead of yours.'],
  ['n2_c10', 2, 'hesitation', 'Yanis Kaddour hésite sur le nom de la route : la ligne dit « Mireval » avant qu’il ne se souvienne.', 'Yanis Kaddour hesitates over the road’s name: the line says “Mireval” before he remembers it.'],
  ['n2_opt_machine', 2, 'bruit', 'La machine à café moud un grain qui n’existe pas ; le bruit dure exactement quatorze secondes.', 'The coffee machine grinds a bean that does not exist; the noise lasts exactly fourteen seconds.'],
  // ── Nuit 3 ────────────────────────────────────────────────────────────────
  ['mf_n3_delcourt', 3, 'silence', 'Suzanne s’interrompt après « registre » : le silence porte le bruit d’une page qu’on tourne dans une autre pièce.', 'Suzanne stops after “register”: the silence carries the sound of a page turning in another room.'],
  ['n3_c01', 3, 'bruit', 'La fiche d’Adèle Fontaine grésille comme une bande magnétique usée, avec un souffle de 2024 dans celui de 2026.', 'Adèle Fontaine’s file crackles like worn tape, a 2024 breath caught inside the 2026 one.'],
  ['n3_c02', 3, 'echo', 'René Droz signale un bruit ; la ligne le lui renvoie avec le même retard qu’un écho de cage d’escalier.', 'René Droz reports a noise; the line sends it back with the same delay as a stairwell echo.'],
  ['n3_c03', 3, 'hesitation', 'Votre propre poste hésite avant de sonner, comme s’il vérifiait que vous êtes bien seul.', 'Your own desk hesitates before ringing, as if checking that you really are alone.'],
  ['n3_c04', 3, 'souffle', 'Louise Delorme reprend son souffle trois fois sans avoir parlé : quelqu’un l’a coupée avant sa première phrase.', 'Louise Delorme catches her breath three times without speaking: someone cut her off before her first sentence.'],
  ['n3_c05', 3, 'bruit', 'Le cabinet Bréval décrit une serrure ; on entend une clé tourner deux fois, puis une porte qui ne s’ouvre pas.', 'Cabinet Bréval describes a lock; a key turns twice, then a door that does not open.'],
  ['n3_c06', 3, 'mot_inverse', 'L’enfant dit « elbisrever » puis se tait : « revérifie » à l’envers, comme un ordre resté coincé dans la ligne.', 'The child says “yticolev” then goes quiet: “reverify” backwards, an order stuck inside the line.'],
  ['n3_c09', 3, 'silence', 'La salle de repos renvoie le tic-tac d’une horloge arrêtée à 02 h 14.', 'The break room returns the ticking of a clock stopped at 02:14.'],
  ['n3_c10', 3, 'echo', 'Milo appelle « madame » ; la ligne répond « maman » avec la voix d’une femme qui tousse.', 'Milo calls “madam”; the line answers “mum” in the voice of a woman coughing.'],
  ['n3_line0', 3, 'souffle', 'La ligne 0 ne respire pas : elle recopie votre souffle avec un mot de retard.', 'Line 0 does not breathe: it copies your breath one word behind.', undefined, true],
  ['n3_opt_neige', 3, 'hesitation', 'L’enfant dans la neige hésite entre deux prénoms ; la ligne les souffle tous les deux, puis efface le second.', 'The child in the snow hesitates between two first names; the line whispers both, then erases the second.'],
  // ── Nuit 4 ────────────────────────────────────────────────────────────────
  ['mf_n4_technicien', 4, 'bruit', 'Le technicien SUTURE tape un code ; chaque touche résonne deux fois, la seconde dans un local vide.', 'The SUTURE technician types a code; every key rings twice, the second time in an empty room.'],
  ['n4_all_phones', 4, 'echo', 'Vingt-quatre lignes décrochent ensemble, puis répètent « poste 04 » à l’unisson avec un retard de plus en plus long.', 'Twenty-four lines pick up together, then repeat “desk 04” in unison with a longer and longer delay.'],
  ['n4_c01', 4, 'hesitation', 'La femme commence un nom, s’arrête, puis dit « personne ». Dans le souffle, deux syllabes retenues se devinent : « No… ra ».', 'The woman starts a name, stops, then says “nobody”. In the breath, two held-back syllables show through: “No… ra”.', 'sl_hesitation', true],
  ['n4_c02', 4, 'silence', 'L’infirmerie de nuit laisse passer le bruit d’un rideau qu’on tire autour d’un lit vide.', 'The night infirmary lets through the sound of a curtain pulled around an empty bed.'],
  ['n4_c03', 4, 'souffle', 'La rue Bellgrave souffle dans le combiné comme si l’appel venait de l’intérieur de la cabine.', 'Rue Bellgrave breathes into the handset as if the call came from inside the booth.'],
  ['n4_c09', 4, 'bruit', 'M. Ferrand entend des pas au-dessus de chez lui ; le plafond de la ligne répond en cadence, un étage trop haut.', 'M. Ferrand hears steps above him; the line’s ceiling answers in time, one floor too high.'],
  ['n4_c10', 4, 'echo', 'Sonia parle de la caméra 3 ; l’image de la ligne se répète avec votre propre reflet dans le coin.', 'Sonia talks about camera 3; the line’s picture repeats with your own reflection in the corner.'],
  ['n4_line0', 4, 'mot_inverse', 'La ligne 0 lâche un mot à l’envers avant de se couper : « eriaf » — « faire », ou « failli » sans le « ll ».', 'Line 0 drops a backward word before cutting off: “edam” — “made”, or “damned” missing its end.'],
  ['n4_opt_eclair', 4, 'bruit', 'Sous l’éclair, la ligne compte trois secondes entre l’éclair et le tonnerre, puis les recompte à l’envers.', 'Under the lightning, the line counts three seconds between flash and thunder, then counts them backwards.'],
  // ── Nuit 5 ────────────────────────────────────────────────────────────────
  ['mf_n5_ilya', 5, 'souffle', 'Ilya respire comme s’il tenait le combiné à deux mains ; entre deux phrases, on entend le mur frotter contre son épaule.', 'Ilya breathes as if holding the handset with both hands; between sentences, the wall scrapes his shoulder.'],
  ['n5_c01', 5, 'silence', 'Votre poste sonne dans le vide ; au bout de six sonneries, une voix très basse dit « je suis là » sans décrocher.', 'Your desk rings into emptiness; after six rings, a very low voice says “I am here” without picking up.'],
  ['n5_c02', 5, 'echo', 'La ligne 2 répète la voix identifiée avec un timbre plus jeune, puis plus vieux, puis le vôtre.', 'Line 2 repeats the identified voice in a younger timbre, then an older one, then yours.'],
  ['n5_c03', 5, 'hesitation', 'Le silence masqué commence par une inspiration, hésite, et repose le combiné sans jamais avoir parlé.', 'The masked silence starts with an inhale, hesitates, and puts the handset down without ever speaking.'],
  ['n5_c09', 5, 'mot_inverse', 'La femme du 22 laisse un mot à l’envers : « edam » — « madame » sans le « ma » du début, ou « dame » deux fois.', 'The woman of the 22nd leaves a backward word: “emad” — “madam” without its first “ma”, or “dame” twice.'],
  ['n5_c10', 5, 'bruit', 'La cabine 2 du parking des Tilleuls n’a pas de monnayeur ; pourtant trois pièces tombent pendant l’appel.', 'Booth 2 in the Tilleuls car park has no coin slot; yet three coins drop during the call.'],
  ['n5_opt_bande', 5, 'souffle', 'La bande sans fin respire entre deux boucles : ce souffle n’a pas été enregistré en 2011, il est plus récent que la bande.', 'The endless tape breathes between two loops: that breath was not recorded in 2011, it is newer than the tape.'],
  // ── Nuit 6 ────────────────────────────────────────────────────────────────
  ['mf_n6_nora', 6, 'echo', 'Nora dit « 02 h 14 » ; la ligne le répète à 02 h 14 exactement, comme si elle attendait ce rendez-vous.', 'Nora says “02:14”; the line repeats it at exactly 02:14, as if it had been waiting for that appointment.'],
  ['n6_bonus_nora', 6, 'souffle', 'La ligne 0 retient son souffle avant que Nora prononce le prénom de son fils ; le souffle a la voix d’un enfant de six ans.', 'Line 0 holds its breath before Nora says her son’s name; the breath has the voice of a six-year-old child.'],
  ['n6_c01', 6, 'hesitation', 'Kessler hésite avant de dire « procédure » : la ligne souffle le mot avant lui, avec l’intonation d’un supérieur.', 'Kessler hesitates before saying “procedure”: the line whispers the word before him, with a superior’s intonation.'],
  ['n6_c02', 6, 'silence', 'Inès se tait après « badge » ; le silence contient le clic d’une porte de vestiaire qui se referme.', 'Inès falls silent after “badge”; the silence holds the click of a locker-room door closing.'],
  ['n6_c03', 6, 'mot_inverse', 'L’enfant de la session 2011 dit « elle » à l’envers : « elle » se lit « 3110 » dans le registre.', 'The child of the 2011 session says “elle” backwards: reversed, the name reads “3110” in the register.'],
  ['n6_c04', 6, 'bruit', 'L’appel ordinaire d’Henri Dumas contient un chien qui aboie deux fois, puis plus jamais pendant le reste de la nuit.', 'Henri Dumas’s ordinary call holds a dog barking twice, then never again for the rest of the night.'],
  ['n6_c09', 6, 'echo', 'Le décompte de la console répète chaque chiffre avec la voix de quelqu’un qui l’a déjà compté pour vous.', 'The console’s countdown repeats every number in the voice of someone who already counted it for you.'],
  ['n6_c10', 6, 'souffle', 'Hélène reprend son souffle après « décharge » : derrière, la ligne 0 respire comme une pièce sans fenêtre.', 'Hélène catches her breath after “discharge”: behind her, line 0 breathes like a room without windows.'],
  ['n6_opt_sonnerie', 6, 'hesitation', 'La dernière sonnerie hésite entre deux tonalités, puis choisit celle du poste 04 d’avant votre arrivée.', 'The last ring hesitates between two tones, then chooses the one desk 04 had before you arrived.'],
  // ── Nuit 7 ────────────────────────────────────────────────────────────────
  ['n7_c01', 7, 'bruit', 'Le standard de 1974 s’allume avec le bourdonnement d’une machine qui n’a jamais été débranchée.', 'The 1974 switchboard wakes with the hum of a machine that was never unplugged.'],
  ['n7_c02', 7, 'mot_inverse', 'L’enfant compte « un, deux, trois » ; au treize, le mot bascule : « zert » — « treize » à l’envers.', 'The child counts “one, two, three”; at thirteen, the word flips: “neetriht” — “thirteen” backwards.'],
  ['n7_c03', 7, 'hesitation', 'Mme Arnaud hésite sur son année, puis soupire : la ligne lui souffle « 1974 » avec la voix d’une collègue.', 'Mme Arnaud hesitates over her year, then sighs: the line whispers “1974” in a colleague’s voice.'],
  ['n7_c04', 7, 'echo', 'L’appel sortant revient avec un retard d’une seconde, puis se superpose à votre propre voix.', 'The outgoing call returns one second late, then overlaps your own voice.'],
  ['n7_c05', 7, 'souffle', 'Nora prononce « minuit blanc » ; le souffle qui suit est celui de la cage d’escalier, chaud et plein de fumée.', 'Nora says “white midnight”; the breath that follows belongs to the stairwell, warm and full of smoke.', undefined, true],
  ['n7_c06', 7, 'silence', 'Le dernier standard se tait trois secondes entre chaque nom, comme s’il attendait que vous ajoutiez le vôtre.', 'The last switchboard pauses three seconds between each name, as if waiting for you to add yours.'],
  // ── Nuit 8 ────────────────────────────────────────────────────────────────
  ['n8_c01', 8, 'hesitation', 'Kessler commence « ferme… » puis se reprend ; la ligne a déjà dit « fermeture » avant lui.', 'Kessler starts “clo…” then catches himself; the line already said “closure” before him.'],
  ['n8_c02', 8, 'souffle', 'Inès respire fort avant de poser son badge ; le souffle qui suit vient du vestiaire, pas de la salle.', 'Inès breathes hard before putting down her badge; the breath that follows comes from the locker room, not the ops room.'],
  ['n8_c03', 8, 'echo', 'Ilya appelle du local technique ; sa voix revient par la ligne 0 avec quinze ans de retard.', 'Ilya calls from the technical room; his voice comes back through line 0 fifteen years late.'],
  ['n8_c04', 8, 'mot_inverse', 'Nora laisse un mot à l’envers dans la ligne 0 : « suellit » — « Tilleuls » remis à l’endroit.', 'Nora leaves a backward word on line 0: “slueillit” — “Tilleuls” put back the right way round.'],
  ['n8_c05', 8, 'souffle', 'Le chœur des lignes respire d’un seul poumon ; quand vous retenez votre souffle, il continue sans vous.', 'The choir of lines breathes with one lung; when you hold your breath, it carries on without you.'],
  ['n8_c06', 8, 'bruit', 'La fiche seize tombe sur le sol du débarras ; le bruit arrive deux fois, comme si la pièce était plus grande.', 'Fiche sixteen drops on the storeroom floor; the sound arrives twice, as if the room were larger.'],
  ['n8_c07', 8, 'silence', 'La caméra 3 coupe le son deux secondes, juste le temps de vous voir regarder le moniteur.', 'Camera 3 cuts the sound for two seconds, just long enough to see you watching the monitor.'],
  ['n8_c08', 8, 'echo', 'Votre propre voix laisse un souffle après « relève » ; c’est celui de quelqu’un qui n’a pas encore raccroché.', 'Your own voice leaves a breath after “relief”; it belongs to someone who has not hung up yet.'],
  // ── Nuit 9 ────────────────────────────────────────────────────────────────
  ['n9_c01', 9, 'bruit', 'La ligne de contrôle SUTURE joue un carillon de trois notes, puis la même gamme une octave plus bas.', 'The SUTURE control line plays a three-note chime, then the same scale an octave lower.'],
  ['n9_c02', 9, 'mot_inverse', 'À la fin de l’appel, Claire lit un mot à l’envers dans le registre : « sleullit ». Remis à l’endroit : « TILLEULS », et dessous, « RELIEZ ».', 'At the end of the call, Claire reads a backward word in the register: “slueillit”. Right way round: “TILLEULS”, and underneath, “LINK”.', 'sl_mot_inverse', true],
  ['n9_c03', 9, 'silence', 'Le dépôt SUTURE garde le silence d’une salle 3 qui n’apparaît sur aucun plan.', 'The SUTURE depot keeps the silence of a room 3 that appears on no floor plan.'],
  ['n9_c04', 9, 'hesitation', 'Claire hésite avant de dire son propre nom ; la ligne le prononce avec une voix d’archiviste plus âgée.', 'Claire hesitates before saying her own name; the line pronounces it in the voice of an older archivist.'],
  ['n9_c05', 9, 'souffle', 'Le brigadier Rondeau souffle après « 08 17 00 » ; le souffle recopie le cadran d’un vieux standard.', 'Brigadier Rondeau exhales after “08 17 00”; the breath copies the dial of an old switchboard.'],
  ['n9_c06', 9, 'echo', 'Le standard de secours répète chaque ligne avec une voix de plus, jusqu’à ce que la septième soit la vôtre.', 'The backup switchboard repeats each line with one more voice, until the seventh is yours.'],
  ['n9_c07', 9, 'hesitation', 'Inès hésite sur le mot « fil » ; la ligne dit « famille » avant qu’elle ne se reprenne.', 'Inès hesitates over the word “thread”; the line says “family” before she catches herself.'],
  ['n9_c08', 9, 'mot_inverse', 'La dernière dérivation joue votre nom à l’envers, puis le remet à l’endroit comme une question.', 'The last diversion plays your name backwards, then turns it the right way round like a question.'],
  // ── Nuit 10 ───────────────────────────────────────────────────────────────
  ['n10_c01', 10, 'souffle', 'La porteuse 04,4 respire entre deux mots de Nora ; ce souffle n’est pas dans l’enregistrement de 2011.', 'The 04.4 carrier breathes between two of Nora’s words; that breath is not on the 2011 recording.'],
  ['n10_c02', 10, 'bruit', 'Claire feuillette un dossier ; chaque page tourne en même temps que la porteuse baisse d’un ton.', 'Claire leafs through a folder; every page turns just as the carrier drops one tone.'],
  ['n10_c03', 10, 'hesitation', 'Yanis hésite sur la fréquence ; la ligne souffle « 04,4 » avant lui, puis ajoute « Mireval ».', 'Yanis hesitates over the frequency; the line whispers “04.4” before him, then adds “Mireval”.'],
  ['n10_c04', 10, 'echo', 'Inès parle de votre voix ; la ligne la lui renvoie avec votre timbre, mais plus fatigué.', 'Inès talks about your voice; the line returns it in your timbre, but more tired.'],
  ['n10_c05', 10, 'souffle', 'Suzanne Delcourt pose la bande de 2011 sur la platine ; le souffle de la bande est plus court que celui de la pièce.', 'Suzanne Delcourt puts the 2011 tape on the deck; the tape’s breath is shorter than the room’s.'],
  ['n10_c06', 10, 'mot_inverse', 'Le registre rouge laisse échapper un mot à l’envers : « erujno » — « toujours », ou « jour » retourné.', 'The red register lets a backward word slip: “syawla” — “always”, or “way” turned around.'],
  ['n10_c07', 10, 'hesitation', 'Le technicien SUTURE hésite entre « effacer » et « classer » ; la ligne choisit « taire » à sa place.', 'The SUTURE technician hesitates between “erase” and “file”; the line chooses “silence” for him.'],
  ['n10_c08', 10, 'silence', 'La dernière onde de Nora s’interrompt deux secondes avant « Léo » ; dans le silence, on entend une porte de cage d’escalier.', 'Nora’s last wave breaks two seconds before “Léo”; in the silence, a stairwell door can be heard.', undefined, true],
  ['n10_c09', 10, 'echo', 'La dernière émission répète votre nom deux fois ; la seconde fois, c’est la voix de votre mère qui le prononce.', 'The last broadcast repeats your name twice; the second time, it is your mother’s voice saying it.'],
  // ── Nuit 11 ───────────────────────────────────────────────────────────────
  ['n11_c01', 11, 'bruit', 'La chemise de clôture grésille comme une bande ; le mot « clôture » est prononcé avant que Claire ne l’ouvre.', 'The closure folder crackles like tape; the word “closure” is spoken before Claire opens it.'],
  ['n11_c02', 11, 'souffle', 'Maëlle retient son souffle avant « ma mère » ; la ligne le relâche avec la voix de Nora.', 'Maëlle holds her breath before “my mother”; the line releases it in Nora’s voice.'],
  ['n11_c03', 11, 'hesitation', 'La porteuse hésite entre deux versions de la voix de Nora ; la seconde dit « rends-moi » à l’envers.', 'The carrier hesitates between two versions of Nora’s voice; the second says “give me back” backwards.'],
  ['n11_c04', 11, 'souffle', 'Kessler respire comme un homme qui a couru ; pourtant il est assis, et la ligne compte ses respirations.', 'Kessler breathes like a man who ran; yet he is seated, and the line counts his breaths.'],
  ['n11_c05', 11, 'echo', 'Ilya dit « Nora » ; la ligne répète le prénom avec la voix de quelqu’un qui l’a appelée en 2011.', 'Ilya says “Nora”; the line repeats the name in the voice of someone who called her in 2011.'],
  ['n11_c06', 11, 'bruit', 'Le registre rouge tourne une page que personne n’a touchée ; le bruit vient de sous le standard.', 'The red register turns a page nobody touched; the sound comes from under the switchboard.'],
  ['n11_c07', 11, 'silence', 'Sonia coupe la caméra 3 ; le silence qui suit contient le reflet de votre propre visage sur le moniteur éteint.', 'Sonia switches off camera 3; the silence that follows holds your own face reflected on the dark monitor.'],
  ['n11_c08', 11, 'mot_inverse', 'Hélène dit « Les Tilleuls » ; la ligne le répète à l’envers, puis ajoute « vous êtes sorti » à l’endroit.', 'Hélène says “Les Tilleuls”; the line repeats it backwards, then adds “you got out” the right way round.'],
  ['n11_c09', 11, 'hesitation', 'Nora hésite avant de demander votre nom ; la ligne le souffle, puis attend que vous le disiez vous-même.', 'Nora hesitates before asking your name; the line whispers it, then waits for you to say it yourself.'],
  ['n11_c10', 11, 'silence', 'La dernière page marque une pause entre « page » et « aube » ; dans ce silence, deux autres mots attendent : « écoute » et « double ».', 'The last page pauses between “page” and “dawn”; in that silence, two other words wait: “listen” and “double”.', undefined, true],
];

export const SECOND_LAYERS: Record<string, SecondLayer> = Object.fromEntries(
  ROWS.map(([callId, night, kind, fr, en, clueId, notable]) => [
    callId,
    { callId, night, kind, fr, en, ...(clueId ? { clueId } : {}), ...(notable ? { notable: true } : {}) },
  ]),
);

export const SECOND_LAYER_COUNT = Object.keys(SECOND_LAYERS).length;

export function secondLayerFor(callId: string): SecondLayer | undefined {
  return SECOND_LAYERS[callId];
}

export function secondLayerText(layer: SecondLayer, locale: 'fr' | 'en'): string {
  return locale === 'en' ? layer.en : layer.fr;
}
