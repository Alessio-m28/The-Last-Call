import type { CallNode, GameState } from '../core/types';
import type { ConvoView } from '../ui/dialogue';

export interface ConvoDef extends ConvoView {
  who?: 'ines' | 'sonia' | 'kessler' | 'ilya' | 'mirror';
  night?: number;
}

const line = (who: 'ines' | 'sonia' | 'kessler' | 'ilya' | 'vous' | 'narrateur' | 'voix' | 'superviseur', text: string) => ({ who, text });

export const CONVOS: Record<string, ConvoDef> = {
  ines_n1: {
    id: 'ines_n1',
    title: 'Inès Ferrand',
    subtitle: 'Opératrice 911 — poste 02',
    who: 'ines',
    night: 1,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('ines', 'Alors c’est toi, le nouveau du quatre. Kessler t’a fait le discours ?'),
          line('vous', 'Le discours ?'),
          line('ines', '« Ici, on écoute. On ne juge pas. On note. » Il fait la voix grave, comme un prêtre.'),
        ],
        choices: [
          { label: '« Il a surtout parlé de la ligne 0. »', next: 'b', tag: 'calme', effect: { relation: { ines: 1 } } },
          { label: '« Tu savais que je remplaçais quelqu’un ? »', next: 'c', tag: 'question', effect: { flags: { asked_voss: true } } },
          { label: '« Je préfère commencer. »', next: 'd', tag: 'ferme', effect: { relation: { ines: -1 } } },
        ],
      },
      {
        id: 'b',
        lines: [
          line('ines', 'Ah. Il t’a parlé de la ligne 0 dès le premier soir ?'),
          line('vous', 'C’est moi qui ai demandé. Elle apparaît sur les plans.'),
          line('ines', 'Elle n’apparaît pas sur les miens. Je préfère. La dernière fois que quelqu’un s’y est intéressé, il a arrêté de venir.'),
        ],
        next: 'e',
      },
      {
        id: 'c',
        lines: [
          line('ines', 'Voss. Ilya. Il était au quatre avant toi.'),
          line('vous', 'Qu’est-ce qui s’est passé ?'),
          line('ines', 'Officiellement ? Démission. Officieusement, il a laissé son manteau, son café, et une boîte de somnifères vides. Kessler a dit de ne pas en parler.'),
          line('ines', 'Ce qui veut dire que tout le monde en parle.'),
        ],
        effect: { clue: 'voss_disparu', flags: { asked_voss: true } },
        next: 'e',
      },
      {
        id: 'd',
        lines: [
          line('ines', 'D’accord. Pardon. Je voulais juste être sympa.'),
          line('ines', 'La nuit est longue, ici. On finit par parler aux murs. C’est pour ça qu’ils nous paient.'),
        ],
        next: 'e',
      },
      {
        id: 'e',
        lines: [
          line('ines', 'Je vais te dire un truc que Kessler ne dira pas. Le centre a deux règles. La première, c’est de noter.'),
          line('vous', 'Et la seconde ?'),
          line('ines', 'Ne jamais rester après trois heures du matin si tu es seul.'),
          line('vous', 'C’est une vraie règle ?'),
          line('ines', 'C’est la mienne.'),
        ],
        choices: [
          { label: '« Je la suivrai. »', next: 'f', tag: 'doux', effect: { relation: { ines: 1 }, flags: { ines_rule: true } } },
          { label: '« Tu crois au fantôme du central ? »', next: 'g', tag: 'question', effect: { relation: { ines: 1 } } },
        ],
      },
      {
        id: 'f',
        lines: [
          line('ines', 'Bien. On va s’entendre. Je prends mon café à deux heures. Si tu es encore là, tu peux en prendre un avec moi.'),
          line('vous', 'D’accord.'),
          line('ines', 'Et ne touche pas à la ligne 0. Si elle sonne, tu la laisses sonner. Kessler a dit qu’elle était débranchée.'),
          line('vous', 'Débranchée.'),
          line('ines', 'C’est ce qu’il dit.'),
        ],
        effect: { flags: { convo: 'ines' } },
        end: true,
      },
      {
        id: 'g',
        lines: [
          line('ines', 'Un fantôme, non. Un fantôme, ça se voit. Ici, on entend.'),
          line('ines', 'Tu es nouveau. Tu vas croire que c’est le stress. C’est ce qu’on croit tous, la première semaine.'),
          line('vous', 'Et après ?'),
          line('ines', 'Après, on prend un café.'),
        ],
        end: true,
      },
    ],
  },

  ines_n2: {
    id: 'ines_n2',
    title: 'Inès Ferrand',
    subtitle: 'Opératrice 911 — poste 02',
    who: 'ines',
    night: 2,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('ines', 'Tu as une tête de quelqu’un qui n’a pas dormi.'),
          line('vous', 'J’ai dormi. Mal.'),
          line('ines', 'Bienvenue au club. Tu veux savoir un truc horrible ? J’ai rêvé d’un couloir blanc. Pas de porte. Juste un téléphone au bout.'),
          line('vous', 'Un téléphone qui sonne ?'),
          line('ines', 'Comment tu le sais ?'),
        ],
        choices: [
          { label: '« Parce que j’ai fait le même rêve. »', next: 'b', tag: 'doux', effect: { clue: 'reves', relation: { ines: 1 }, flags: { shared_dream: true } } },
          { label: '« Je pensais à ce que tu m’as dit hier. La règle de trois heures. »', next: 'b2', tag: 'calme', effect: { relation: { ines: 1 } }, requires: { flag: 'ines_rule' } },
          { label: '« Je ne rêve pas beaucoup. »', next: 'b3', tag: 'mentir', effect: { relation: { ines: -1 } } },
        ],
      },
      {
        id: 'b',
        lines: [
          line('ines', 'Tu es sérieux ?'),
          line('vous', 'Couloir blanc. Un téléphone. Je décroche, il n’y a personne. Et pourtant j’entends respirer.'),
          line('ines', 'Ouate. C’est exactement ça.'),
          line('ines', 'Tu ne vas pas me dire que tu l’as dit à Kessler ?'),
          line('vous', 'Pourquoi ?'),
          line('ines', 'Il a demandé si tu étais… adapté. Il a utilisé ce mot.'),
        ],
        next: 'c',
        effect: { flags: { shared_dream: true } },
      },
      {
        id: 'b2',
        lines: [
          line('ines', 'Hier, je t’ai dit ça ?'),
          line('vous', 'Oui. « Ne jamais rester après trois heures. »'),
          line('ines', '…'),
          line('ines', 'Je croyais que c’était dans mon carnet. Je ne l’ai jamais dit à voix haute.'),
        ],
        effect: { stress: 4, clue: 'reves' },
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          line('ines', 'Tant mieux. Ne commence pas.'),
          line('vous', 'C’est mon travail de noter.'),
          line('ines', 'Noter, ce n’est pas rêver. Enfin. Normalement.'),
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          line('ines', 'Écoute. Je te dis ça parce que tu es nouveau, pas parce que je suis sympa.'),
          line('ines', 'La machine enregistre les appels. Elle ne devrait pas enregistrer les employés.'),
          line('vous', 'Pourquoi elle enregistrerait les employés ?'),
          line('ines', 'Parce que je me suis entendue, hier. Dans un appel de la ligne 3. Ma voix disait des choses que je n’ai pas dites.'),
          line('ines', 'Kessler dit que c’est un écho.'),
        ],
        choices: [
          { label: '« On regarde les bandes ensemble. »', next: 'd', tag: 'calme', effect: { relation: { ines: 2 }, flags: { ines_ally: true } } },
          { label: '« Tu devrais démissionner. »', next: 'd2', tag: 'doux', effect: { relation: { ines: 1 }, clue: 'ines_depart' } },
          { label: '« Je vais demander une vérification technique. »', next: 'd3', tag: 'ferme', effect: { relation: { ines: -1 }, flags: { ines_rule_checked: true } } },
          { label: '« Si on a fait le même rêve, ce n’est pas un écho. »', next: 'd4', tag: 'calme', effect: { relation: { ines: 1 } }, requires: { flag: 'shared_dream' } },
        ],
      },
      {
        id: 'd',
        lines: [
          line('ines', 'D’accord. Mais pas ici. Ici, tout est écouté.'),
          line('ines', 'Demain, si tu veux. À trois heures, dans la salle de repos. Apporte les bandes.'),
          line('vous', 'Et Kessler ?'),
          line('ines', 'Kessler ne va pas dans la salle de repos. Il dit qu’il n’y a pas de ligne pour le joindre.'),
        ],
        effect: { flags: { ines_rendezvous: true } },
        end: true,
      },
      {
        id: 'd2',
        lines: [
          line('ines', 'J’ai déjà une lettre. Elle est dans mon casier depuis juin.'),
          line('vous', 'Et tu ne la déposes pas ?'),
          line('ines', 'À chaque fois que je la relis, je me dis que demain sera plus calme. Et puis le salaire tombe.'),
        ],
        end: true,
      },
      {
        id: 'd3',
        lines: [
          line('ines', 'Fais ça. Ils diront que c’est un problème de ligne. Ils diront que tu es fatigué.'),
          line('narrateur', 'Elle cueille une miette sur la table, la pose au bord de son assiette, et ne dit plus rien.'),
        ],
        end: true,
      },
      {
        id: 'd4',
        lines: [
          line('ines', 'Non. Un écho ne rêve pas.'),
          line('ines', 'Si je pars, tu viens avec moi ?'),
          line('vous', 'Je ne peux pas encore.'),
          line('ines', 'Alors je reste jusqu’à ce que tu puisses.'),
          line('narrateur', 'Elle dit cela comme une plaisanterie. Sa main reste sur la table, paume ouverte, et vous ne la prenez pas.'),
        ],
        effect: { flags: { ines_pact: true }, note: 'Inès restera tant que je ne partirai pas. Elle n’a pas souri en le disant.' },
        end: true,
      },
    ],
  },

  ines_n3: {
    id: 'ines_n3',
    title: 'Inès Ferrand',
    subtitle: 'Opératrice 911 — poste 02',
    who: 'ines',
    night: 3,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('ines', 'Tu sors des archives. Tu as de la poussière jusqu’aux coudes.'),
          line('vous', 'J’ai trouvé un registre. Il manque quatorze minutes en 2011.'),
          line('ines', 'Tu es entré aux archives avec ton badge ?'),
          line('vous', 'Oui.'),
          line('ines', 'Sonia va le savoir. Elle sait tout, ici. C’est pour ça qu’elle dort mal.'),
        ],
        choices: [
          { label: '« Tu savais qu’il y avait eu une explosion ? »', next: 'b', tag: 'question' },
          { label: '« Je crois que Voss a essayé de comprendre, lui aussi. »', next: 'b2', tag: 'calme' },
          { label: '« Ne t’implique pas. Je gère. »', next: 'b3', tag: 'ferme', effect: { relation: { ines: -1 } } },
        ],
      },
      {
        id: 'b',
        lines: [
          line('ines', 'Une explosion aux Tilleuls ? En 2011, j’avais onze ans. On en a parlé à l’école. Trois morts, je crois.'),
          line('vous', 'Une des victimes travaillait ici.'),
          line('ines', 'Au centre ?'),
          line('vous', 'Poste 04.'),
          line('ines', '… Le poste 04. Ton poste.'),
        ],
        effect: { clue: 'nora_vasseur' },
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          line('ines', 'Voss avait demandé les archives. Trois fois.'),
          line('vous', 'Et ils ont refusé ?'),
          line('ines', 'Ils lui ont donné un badge pour le local technique. La semaine suivante, il n’était plus là.'),
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          line('ines', 'D’accord. Je ne m’implique pas.'),
          line('narrateur', 'Elle range son casque, lentement, sans le regarder. Le fil s’enroule autour de ses doigts comme une bague.'),
        ],
        end: true,
      },
      {
        id: 'c',
        lines: [
          line('ines', 'Je vais te dire un truc. La nuit dernière, j’ai entendu mon nom dans une bande. Une voix d’homme disait « Inès, ne raccroche pas ».'),
          line('vous', 'C’est peut-être un client.'),
          line('ines', 'Je n’ai pas de client qui connaisse mon prénom. Je ne le donne jamais.'),
          line('ines', 'Je crois que je vais partir. Pas dans deux semaines. Bientôt.'),
        ],
        choices: [
          { label: '« Pars. Je ne dirai rien. »', next: 'd', tag: 'doux', effect: { relation: { ines: 2 }, flags: { ines_leaving: true } } },
          { label: '« Attends la fin de la semaine. On aura compris. »', next: 'd2', tag: 'calme', effect: { relation: { ines: 1 }, flags: { ines_stay: true } } },
        ],
      },
      {
        id: 'd',
        lines: [
          line('ines', 'Merci.'),
          line('ines', 'Et toi ? Tu pars quand ?'),
          line('vous', 'Je crois que je peux encore servir à quelque chose ici.'),
          line('ines', 'C’est ce que Voss disait.'),
        ],
        end: true,
      },
      {
        id: 'd2',
        lines: [
          line('ines', 'Cinq jours. Pas plus.'),
          line('vous', 'Cinq jours.'),
          line('narrateur', 'Elle hoche la tête, mais ses yeux restent sur la porte du couloir.'),
        ],
        end: true,
      },
    ],
  },

  ines_n4: {
    id: 'ines_n4',
    title: 'Inès Ferrand',
    subtitle: 'Opératrice 911 — poste 02',
    who: 'ines',
    night: 4,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('ines', 'Il est trois heures moins dix. J’ai posé ma démission à minuit.'),
          line('vous', 'Tu l’as déposée ?'),
          line('ines', 'Sur le bureau de Kessler. Avec une pomme. La pomme, c’était pour m’excuser de la pomme de la semaine dernière.'),
          line('narrateur', 'Elle rit, puis son visage se ferme. Dehors, aucune lumière. Le couloir est trop silencieux.'),
          line('ines', 'Léo. Si tu restes à trois heures, je reste aussi.'),
        ],
        choices: [
          { label: '« Reste avec moi. On va comprendre. »', next: 'b', tag: 'doux', effect: { relation: { ines: 2 }, flags: { ines_waiting: true } } },
          { label: '« Pars maintenant. C’est moi qu’ils attendent. »', next: 'b2', tag: 'ferme', effect: { relation: { ines: 1 }, flags: { ines_sent_away: true } } },
          { label: 'Ne rien dire.', next: 'b3', tag: 'ignorer', effect: { stress: 3 } },
          { label: '« Tu avais dit que tu partirais. »', next: 'a2', tag: 'calme', effect: { relation: { ines: 1 } }, requires: { flag: 'ines_leaving' } },
        ],
      },
      {
        id: 'a2',
        lines: [
          line('ines', 'J’ai dit ça hier. Ou avant-hier. Je ne sais plus.'),
          line('vous', 'Ta démission est sur le bureau de Kessler.'),
          line('ines', 'Alors c’est fait.'),
          line('narrateur', 'Elle regarde la porte, puis vous. Elle ne bouge pas.'),
          line('ines', 'Reste avec moi jusqu’à trois heures. Après, on verra.'),
        ],
        effect: { flags: { ines_stay: true }, relation: { ines: 1 } },
        next: 'b',
      },
      {
        id: 'b',
        lines: [
          line('ines', 'D’accord. Je descends chercher deux cafés. Si je ne reviens pas, ne viens pas me chercher.'),
          line('vous', 'C’est censé me rassurer ?'),
          line('ines', 'Non. Mais je devais le dire.'),
          line('narrateur', 'Elle prend son manteau, s’arrête à la porte, et vous regarde comme si elle allait ajouter quelque chose. Elle ne le fait pas.'),
        ],
        effect: { flags: { ines_waiting: true }, note: 'Inès est descendue chercher des cafés. Elle n’est pas revenue.' },
        end: true,
      },
      {
        id: 'b2',
        lines: [
          line('ines', 'Tu n’es pas le centre du monde, Léo.'),
          line('vous', 'Je sais. C’est pour ça que je veux que tu sortes.'),
          line('ines', '… Très bien. Mais tu m’appelles à six heures. Tu m’appelles, c’est tout.'),
          line('narrateur', 'Elle vous serre le bras, sans force, puis s’en va. Sa chaise continue de tourner doucement après son départ.'),
        ],
        effect: { flags: { ines_sent_away: true } },
        end: true,
      },
      {
        id: 'b3',
        lines: [
          line('ines', 'D’accord. Je vois.'),
          line('narrateur', 'Elle repose son casque sur le bureau. Elle attend peut-être quelque chose. Le silence dure trop longtemps. Puis elle sort.'),
        ],
        end: true,
      },
    ],
  },

  sonia_n2: {
    id: 'sonia_n2',
    title: 'Sonia Varga',
    subtitle: 'Opératrice — surveillance',
    who: 'sonia',
    night: 2,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('sonia', 'Vous avez écouté la ligne 3.'),
          line('vous', 'Comment le savez-vous ?'),
          line('sonia', 'Le journal d’écoute s’affiche sur mon écran. Tout le monde peut le voir. C’est pour ça que personne ne devrait écouter.'),
        ],
        choices: [
          { label: '« J’ai entendu ma propre voix. »', next: 'b', tag: 'calme', effect: { relation: { sonia: 1 } } },
          { label: '« Voss, c’est vous qui l’avez fait partir ? »', next: 'b2', tag: 'question', effect: { relation: { sonia: -1 }, stress: 3 } },
          { label: '« Je fais mon travail. »', next: 'b3', tag: 'ferme' },
        ],
      },
      {
        id: 'b',
        lines: [
          line('sonia', 'Non. Vous avez entendu une voix qui ressemblait à la vôtre. C’est différent.'),
          line('vous', 'C’est quoi, la différence ?'),
          line('sonia', 'Une imitation est plus régulière. La vôtre respirait mal. C’était vous.'),
          line('narrateur', 'Elle retire ses lunettes, les essuie sur sa manche, les remet. Le geste est précis, presque mécanique.'),
        ],
        effect: { flags: { sonia_trust: true } },
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          line('sonia', 'Je ne fais personne partir. Je regarde les gens rester.'),
          line('vous', 'C’est une distinction confortable.'),
          line('sonia', 'Non. C’est une description exacte.'),
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          line('sonia', 'Votre travail est de répondre aux appels. Pas de répondre aux questions.'),
          line('vous', 'Kessler vous envoie ?'),
          line('sonia', 'Kessler ne m’envoie pas. Kessler demande.'),
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          line('sonia', 'Le poste 04 est spécial. Vous avez remarqué qu’on ne vous demande jamais de remplacer quelqu’un d’autre ?'),
          line('vous', 'On m’a dit que Voss avait démissionné.'),
          line('sonia', 'Voss a arrêté de manger, puis de parler, puis de sortir. La démission, c’est la partie qui les arrange.'),
          line('sonia', 'La ligne 0 ne sonne pas pour vous. Elle sonne à cause de vous. Il y a une différence.'),
        ],
        effect: { flags: { talked_sonia: true }, clue: 'ligne_0', stress: 5 },
        choices: [
          { label: '« Aidez-moi à comprendre. »', next: 'd', tag: 'calme', effect: { relation: { sonia: 1 } } },
          { label: '« Vous devriez le dire à la police. »', next: 'd2', tag: 'ferme', effect: { relation: { sonia: -1 } } },
          { label: 'Partir sans répondre.', next: 'd3', tag: 'ignorer' },
        ],
      },
      {
        id: 'd',
        lines: [
          line('sonia', 'Pas ici. Et pas maintenant. Si vous voulez comprendre, cherchez le carnet.'),
          line('vous', 'Quel carnet ?'),
          line('sonia', 'Voss écrivait. Il croyait que personne ne lisait. Les archives ont un terminal. Le reste dépend de vous.'),
          line('sonia', 'Et Léo. Ne dites pas mon nom à Kessler.'),
        ],
        end: true,
      },
      {
        id: 'd2',
        lines: [
          line('sonia', 'La police est déjà venue, en 2011. Ils ont conclu à un défaut de dispatching.'),
          line('sonia', 'Vous croyez qu’ils reviendront pour une voix ?'),
        ],
        end: true,
      },
      {
        id: 'd3',
        lines: [
          line('sonia', 'C’est ce qu’il faut faire.'),
          line('narrateur', 'Elle remet son casque. Elle ne vous regarde plus. Dans les haut-parleurs, une ligne se met à grésiller.'),
        ],
        end: true,
      },
    ],
  },

  sonia_n3: {
    id: 'sonia_n3',
    title: 'Sonia Varga',
    subtitle: 'Opératrice — surveillance',
    who: 'sonia',
    night: 3,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('sonia', 'J’ai trouvé une page du carnet dans la gaine technique.'),
          line('vous', 'Voss ?'),
          line('sonia', 'L’écriture est à lui. Il y a un dessin au dos : un vieux standard, avec une fiche isolée. Sur la fiche, il a écrit ton nom.'),
          line('vous', 'Mon nom ?'),
          line('sonia', 'Vasseur. Il l’a écrit avant que tu arrives.'),
        ],
        effect: { clue: 'sonia_carnet', stress: 5 },
        choices: [
          { label: '« Montrez-moi la page. »', next: 'b', tag: 'calme' },
          { label: '« C’est impossible. Il ne me connaissait pas. »', next: 'b2', tag: 'question' },
          { label: '« Vous mentez. »', next: 'b3', tag: 'ferme', effect: { relation: { sonia: -2 } } },
          { label: '« Vous m’avez dit de chercher le carnet. Je l’ai trouvé. »', next: 'b4', tag: 'calme', effect: { relation: { sonia: 1 } }, requires: { flag: 'talked_sonia' } },
        ],
      },
      {
        id: 'b',
        lines: [
          line('sonia', 'Je ne peux pas. Kessler a fouillé mon poste hier.'),
          line('vous', 'Vous avez peur de lui ?'),
          line('sonia', 'J’ai peur de la chose qu’il écoute. Kessler n’est qu’un employé, comme nous.'),
          line('sonia', 'Si tu veux continuer, va au local technique. Et ne parle pas à voix haute.'),
        ],
        effect: { flags: { sonia_page: true } },
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          line('sonia', 'Il ne t’a pas nommé. Il a écrit « le fils ». Trois fois. Puis, en dessous, Vasseur.'),
          line('vous', 'Le fils de qui ?'),
          line('sonia', 'Si je le savais, je serais partie depuis longtemps.'),
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          line('sonia', 'Très bien.'),
          line('narrateur', 'Elle remette la page dans la poche de sa blouse et se tourne vers les moniteurs. Le reflet de son visage reste une seconde de trop sur l’écran.'),
          line('sonia', 'La porte est derrière vous.'),
        ],
        end: true,
      },
      {
        id: 'b4',
        lines: [
          line('sonia', 'Alors vous avez lu la phrase.'),
          line('vous', '« Le nouvel opérateur est l’appel. »'),
          line('sonia', 'Voss l’a écrite avant votre arrivée. Il ne parlait pas de vous. Il parlait de la place.'),
          line('vous', 'La place attend quelqu’un.'),
          line('sonia', 'La place attend une voix. Vous êtes le premier depuis quinze ans qui pourrait la fermer.'),
        ],
        effect: { clue: 'sonia_carnet', flags: { sonia_ally: true } },
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          line('sonia', 'Je pars vendredi. Je ne reviendrai pas.'),
          line('vous', 'Vous me laissez seule avec ça ?'),
          line('sonia', 'Je vous laisse avec ce que vous cherchez. Ce n’est pas la même chose.'),
        ],
        end: true,
      },
    ],
  },

  kessler_n1: {
    id: 'kessler_n1',
    title: 'Roland Kessler',
    subtitle: 'Superviseur de site',
    who: 'kessler',
    night: 1,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('superviseur', 'Entrez. Asseyez-vous, si vous voulez. Vous avez pris connaissance des consignes ?'),
          line('vous', 'Oui.'),
          line('superviseur', 'Bien. C’est un poste simple. Vous écoutez, vous notez, vous ne réparez pas le monde.'),
          line('vous', 'Le poste était occupé avant moi.'),
          line('superviseur', 'M. Voss a quitté l’entreprise. C’est tout ce qu’il y a à savoir.'),
        ],
        choices: [
          { label: '« Pourquoi n’y a-t-il pas de lettre de démission ? »', next: 'b', tag: 'question', effect: { relation: { kessler: -1 } } },
          { label: '« Le poste m’a l’air ancien. Surtout la ligne 0. »', next: 'b2', tag: 'calme', effect: { relation: { kessler: -1 } } },
          { label: '« Très bien. Je commence. »', next: 'b3', tag: 'ignorer', effect: { relation: { kessler: 1 } } },
        ],
      },
      {
        id: 'b',
        lines: [
          line('superviseur', 'Il n’a pas jugé utile d’en laisser une. Ça arrive. Les jeunes partent vite.'),
          line('vous', 'Il avait des médicaments dans son casier.'),
          line('superviseur', 'Vous fouillez les casiers, maintenant ?'),
          line('vous', 'La porte était ouverte.'),
          line('superviseur', 'Les portes sont souvent ouvertes, ici. Ça ne veut pas dire que les gens sont absents.'),
        ],
        effect: { clue: 'kessler_sait' },
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          line('superviseur', 'La ligne 0 n’est pas une ligne. C’est un reliquat du bâtiment. Le plan date de 1974.'),
          line('vous', 'Elle apparaît sur la console 911.'),
          line('superviseur', 'La console 911 affiche beaucoup de choses. Ne vous laissez pas impressionner.'),
          line('superviseur', 'Et ne descendez pas au niveau −1. Les archives sont un dépôt, pas une bibliothèque.'),
        ],
        effect: { clue: 'kessler_sait' },
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          line('superviseur', 'Bien. Je vous enverrai un message si quelque chose sort de l’ordinaire. Ce ne sera pas le cas.'),
          line('superviseur', 'La nuit est longue. Le café est au sous-sol, mais ne traînez pas en chemin.'),
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          line('superviseur', 'Une dernière chose. Le système enregistre tous les appels. Les rapports sont des documents officiels.'),
          line('vous', 'Et si je vois quelque chose qui ne correspond pas ?'),
          line('superviseur', 'Vous le notez. Sans adjectifs. Sans théorie. Les adjectifs sont ce qui se retourne le plus vite contre nous.'),
          line('narrateur', 'Il vous tend un stylo SUTURE. Le stylo est tiède, comme s’il venait d’être tenu.'),
        ],
        effect: { flags: { talked_kessler: true } },
        end: true,
      },
    ],
  },

  kessler_n2: {
    id: 'kessler_n2',
    title: 'Roland Kessler',
    subtitle: 'Superviseur de site',
    who: 'kessler',
    night: 2,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('superviseur', 'J’ai lu vos rapports. Vous êtes précis. C’est une qualité rare.'),
          line('vous', 'Vous avez vu l’appel de la ligne 3 ?'),
          line('superviseur', 'Un bouclage. Une erreur de routage. Le système fait ça depuis 2019.'),
          line('vous', 'Il y avait deux voix. Identiques.'),
          line('superviseur', 'Une erreur de routage reproduit un signal. C’est sa définition même.'),
        ],
        choices: [
          { label: '« Et la ligne 0 ? Elle n’est pas une erreur de routage. »', next: 'b', tag: 'question', effect: { relation: { kessler: -1 }, flags: { asked_line0: true } } },
          { label: '« Je vais vérifier les bandes avec l’équipe technique. »', next: 'b2', tag: 'ferme', effect: { relation: { kessler: -1 }, flags: { asked_tech: true } } },
          { label: '« Vous avez raison. Je vais être plus factuel. »', next: 'b3', tag: 'calme', effect: { relation: { kessler: 1 }, flags: { kessler_trust: 1 } } },
        ],
      },
      {
        id: 'b',
        lines: [
          line('superviseur', 'La ligne 0 est débranchée. Je vous l’ai déjà dit.'),
          line('vous', 'J’ai décroché. Il y avait une voix.'),
          line('superviseur', 'Vous êtes fatigué.'),
          line('vous', 'Vous ne m’avez pas demandé ce qu’elle disait.'),
          line('superviseur', '…'),
          line('superviseur', 'Ne faites pas ça, Léo. Ne cherchez pas à me tendre un piège. Je suis de votre côté.'),
        ],
        effect: { clue: 'kessler_sait', stress: 4 },
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          line('superviseur', 'L’équipe technique est à Lyon. Elle passe une fois par trimestre.'),
          line('vous', 'Et le local technique ?'),
          line('superviseur', 'Fermé.'),
          line('vous', 'Mon badge l’ouvre.'),
          line('superviseur', 'Alors il faudra que je fasse changer le badge.'),
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          line('superviseur', 'Bien. C’est tout ce que je vous demande.'),
          line('superviseur', 'Vous êtes le premier à tenir aussi bien le poste depuis longtemps. Ça compte, vous savez. La continuité, ça compte.'),
          line('vous', 'La continuité de quoi ?'),
          line('superviseur', 'Du service. Toujours.'),
        ],
        effect: { flags: { kessler_trust: 1 } },
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          line('superviseur', 'Une dernière chose. Si vous avez du mal à dormir, dites-le-moi. Il existe un dispositif de stabilisation.'),
          line('vous', 'De stabilisation ?'),
          line('superviseur', 'Un accompagnement. Rien de plus.'),
          line('narrateur', 'Il reprend un dossier et l’ouvre à une page couverte de surlignage, comme si la conversation était terminée.'),
        ],
        effect: { flags: { kessler_offer: true } },
        end: true,
      },
    ],
  },

  kessler_n3: {
    id: 'kessler_n3',
    title: 'Roland Kessler',
    subtitle: 'Superviseur de site',
    who: 'kessler',
    night: 3,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('superviseur', 'Vous êtes allé aux archives.'),
          line('vous', 'Mon badge l’a permis.'),
          line('superviseur', 'Je sais ce que mon badge permet. Je vous ai posé une question.'),
          line('vous', 'J’ai cherché le registre de 2011.'),
          line('narrateur', 'Kessler repose ses lunettes sur le bureau. Sans elles, ses yeux ont l’air plus jeunes. Et plus fatigués.'),
          line('superviseur', 'Qu’avez-vous trouvé ?'),
        ],
        choices: [
          { label: 'Mentir : « Un registre incomplet, sans rapport avec moi. »', next: 'b', tag: 'mentir', effect: { relation: { kessler: 1 }, flags: { lied_kessler: true } } },
          { label: 'Dire la vérité sur l’enfant et les quatorze minutes.', next: 'b2', tag: 'calme', effect: { relation: { kessler: -1 }, clue: 'kessler_sait' } },
          { label: '« Pourquoi le poste 04 est-il toujours le même ? »', next: 'b3', tag: 'question', effect: { clue: 'kessler_sait' } },
          { label: '« La ligne 0 n’est toujours pas débranchée. »', next: 'b4', tag: 'question', effect: { relation: { kessler: -1 } }, requires: { flag: 'asked_line0' } },
        ],
      },
      {
        id: 'b',
        lines: [
          line('superviseur', 'Bien. Les archives sont un fatras. Beaucoup de choses n’ont pas été numérisées.'),
          line('superviseur', 'Votre rapport de cette nuit est bon. Continue comme ça.'),
          line('narrateur', 'Vous sortez. Derrière la porte, vous entendez le combiné du bureau se décrocher. Il n’a pas sonné.'),
        ],
        effect: { flags: { kessler_trust: 1 } },
        end: true,
      },
      {
        id: 'b2',
        lines: [
          line('superviseur', 'Vous avez lu un registre de 2011 et vous avez décidé que c’était votre histoire.'),
          line('vous', 'Une femme est morte. Le poste 04 a reçu un appel.'),
          line('superviseur', 'Et alors ? Des gens meurent. Des appels n’aboutissent pas. Le monde ne s’arrête pas pour autant.'),
          line('vous', 'Le système a gardé la ligne ouverte.'),
          line('superviseur', 'Qui vous a raconté ça ? Sonia ?'),
          line('narrateur', 'Il se lève, va fermer la porte, et reste debout devant.'),
          line('superviseur', 'Léo. Je vais vous poser une question, et je veux que vous réfléchissiez avant de répondre. Est-ce que vous avez besoin de ce travail ?'),
        ],
        effect: { flags: { kessler_hostile: true }, stress: 6 },
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          line('superviseur', 'Parce que les gens qui l’occupent finissent par partir. Ou par rester.'),
          line('vous', 'Ce n’est pas une réponse.'),
          line('superviseur', 'Non. C’en est une de ne pas répondre. C’est différent.'),
          line('narrateur', 'Il tapote le dossier du doigt, deux fois, et le referme.'),
        ],
        effect: { flags: { kessler_warned: true } },
        next: 'c',
      },
      {
        id: 'b4',
        lines: [
          line('superviseur', 'Vous y revenez.'),
          line('vous', 'Vous m’avez dit qu’elle était débranchée. Je l’ai décrochée.'),
          line('superviseur', 'Alors vous avez décroché un reliquat. Ça arrive.'),
          line('vous', 'Elle avait une voix.'),
          line('superviseur', '…'),
          line('superviseur', 'Léo. Si vous continuez, je ne pourrai plus vous couvrir.'),
        ],
        effect: { clue: 'kessler_sait', flags: { kessler_cornered: true }, stress: 4 },
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          line('superviseur', 'Vous êtes un bon opérateur. Vous avez de l’empathie. C’est pour ça qu’ils vous ont choisi.'),
          line('vous', 'Ils ?'),
          line('superviseur', 'Le service. Le centre. La continuité.'),
          line('superviseur', 'Rentrez chez vous. Reposez-vous. Ne pensez pas aux gens dans les archives. Ils ne pensent plus à nous.'),
        ],
        end: true,
      },
    ],
  },

  kessler_n4: {
    id: 'kessler_n4',
    title: 'Roland Kessler',
    subtitle: 'Superviseur de site',
    who: 'kessler',
    night: 4,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('superviseur', 'Léo. Vous êtes en avance.'),
          line('vous', 'Je voulais vous parler avant trois heures.'),
          line('superviseur', 'Je ne serai pas là à trois heures. J’ai une réunion à Lyon.'),
          line('vous', 'À trois heures du matin ?'),
          line('superviseur', 'Les routes sont plus calmes.'),
        ],
        choices: [
          { label: '« Qu’est-ce qui se passe à trois heures ? »', next: 'b', tag: 'question', effect: { clue: 'kessler_sait', relation: { kessler: -1 } } },
          { label: '« Emmenez-moi avec vous. »', next: 'b2', tag: 'ferme' },
          { label: '« Très bien. Bonne route. »', next: 'b3', tag: 'calme', effect: { relation: { kessler: 1 } } },
          { label: '« Vous m’avez parlé d’un dispositif de stabilisation. »', next: 'b4', tag: 'question', effect: { clue: 'kessler_sait' }, requires: { flag: 'kessler_offer' } },
        ],
      },
      {
        id: 'b',
        lines: [
          line('superviseur', 'Rien. La routine. Les systèmes aiment la routine.'),
          line('vous', 'Vous avez peur.'),
          line('superviseur', 'J’ai cinquante-deux ans et un crédit. J’ai surtout envie de finir ma carrière tranquillement.'),
          line('superviseur', 'Si vous entendez quelque chose à trois heures, écrivez-le. Ne répondez pas. Et surtout, ne quittez pas le poste.'),
        ],
        effect: { flags: { warned_incident: true } },
        end: true,
      },
      {
        id: 'b2',
        lines: [
          line('superviseur', 'Non.'),
          line('vous', 'Pourquoi ?'),
          line('superviseur', 'Parce que vous êtes le seul à pouvoir rester.'),
          line('narrateur', 'Il dit cela sans méchanceté. C’est pire.'),
        ],
        effect: { flags: { warned_incident: true } },
        end: true,
      },
      {
        id: 'b3',
        lines: [
          line('superviseur', 'Merci.'),
          line('superviseur', 'Léo ? Si jamais… si jamais la ligne 0 sonne, laissez-la sonner. Quoi qu’elle dise.'),
          line('vous', 'Qu’est-ce qu’elle pourrait dire ?'),
          line('superviseur', 'Bonne nuit.'),
        ],
        end: true,
      },
      {
        id: 'b4',
        lines: [
          line('superviseur', 'C’est un accompagnement. Pour les opérateurs qui entendent des choses.'),
          line('vous', 'Combien d’opérateurs ?'),
          line('superviseur', 'Assez pour justifier une ligne budgétaire.'),
          line('vous', 'Et Voss ? Il a eu droit à cet accompagnement ?'),
          line('superviseur', 'Voss a refusé. Il a préféré descendre.'),
          line('narrateur', 'Il dit cela sans ironie. Comme si descendre était une option administrative.'),
        ],
        effect: { flags: { kessler_confessed: true }, clue: 'techniques' },
        end: true,
      },
    ],
  },

  ilya_n5: {
    id: 'ilya_n5',
    title: 'Ilya Voss',
    subtitle: 'Ancien opérateur 911 — poste 04',
    who: 'ilya',
    night: 5,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('narrateur', 'Il est assis contre la bâtie, les jambes tendues, les mains à plat. Son regard met longtemps à se poser sur vous.'),
          line('ilya', '… bonsoir. Centre 911. Je vous écoute.'),
          line('vous', 'Ilya ? Je suis Léo. Je travaille au poste 04.'),
          line('ilya', 'Poste quatre. Oui. Le quatre.'),
          line('vous', 'Vous m’entendez ?'),
          line('ilya', 'Vous êtes là ?'),
          line('narrateur', 'Ce n’est pas une question. C’est une phrase empruntée, qu’il répète comme on teste un fil.'),
        ],
        choices: [
          { label: '« Je suis là. Vous êtes Ilya Voss. »', next: 'b', tag: 'doux', effect: { relation: { ines: 0 }, flags: { ilya_gentle: true } } },
          { label: '« Qu’est-ce qu’ils vous ont fait ? »', next: 'b2', tag: 'question' },
          { label: '« Pourquoi avez-vous quitté le poste ? »', next: 'b3', tag: 'ferme' },
        ],
      },
      {
        id: 'b',
        lines: [
          line('ilya', 'Ilya. Oui. Ilya Voss.'),
          line('narrateur', 'Il ferme les yeux. Quand il les rouvre, quelque chose s’est remis en place.'),
          line('ilya', 'Vous avez pris mon poste. Je vous ai dit de ne pas le prendre.'),
          line('vous', 'Votre bande. Je l’ai écoutée.'),
          line('ilya', 'Alors vous savez pour la ligne 0.'),
        ],
        next: 'c',
        effect: { flags: { ilya_lucid: true }, clue: 'anchor' },
      },
      {
        id: 'b2',
        lines: [
          line('ilya', 'Ils ne m’ont rien fait. C’est ça, le problème.'),
          line('vous', 'Vous êtes enfermé au sous-sol.'),
          line('ilya', 'Je suis en attente. Ce n’est pas la même chose. Un appel en attente peut reprendre.'),
          line('vous', 'Qui vous a mis là ?'),
          line('ilya', 'La même chose qui vous a fait venir.'),
        ],
        next: 'c',
        effect: { flags: { ilya_lucid: true } },
      },
      {
        id: 'b3',
        lines: [
          line('ilya', 'Quitter.'),
          line('narrateur', 'Il rit. Le son est sec, sans joie, comme une toux.'),
          line('ilya', 'J’ai essayé de couper la ligne. J’ai démonté la bâtie. Elle s’est réarmée. Le lendemain, ma lettre de démission était sur le bureau de Kessler. Signée. Avec ma voix au bout du fil quand ils ont appelé pour confirmer.'),
          line('vous', 'Vous n’avez pas appelé.'),
          line('ilya', 'Non. Mais elle, si.'),
        ],
        next: 'c',
        effect: { flags: { ilya_lucid: true }, clue: 'lissage' },
      },
      {
        id: 'c',
        lines: [
          line('ilya', 'La machine ne vous imite pas. Elle vous complète.'),
          line('vous', 'Je ne comprends pas.'),
          line('ilya', 'Elle a une session ouverte. Un appel qui n’a jamais été fermé. Pour le fermer, il faut la voix du demandeur.'),
          line('vous', 'Le demandeur de 2011 ?'),
          line('ilya', 'Un enfant. Il a appelé le 911. Le système l’a mis en attente. Personne n’est venu.'),
          line('vous', 'Et la voix ?'),
          line('ilya', 'L’enfant a grandi.'),
          line('narrateur', 'Il vous regarde. Pour la première fois, son regard n’est pas celui de quelqu’un qui répète.'),
        ],
        effect: { clue: 'enfant_2011', flags: { ilya_found: true } },
        choices: [
          { label: '« C’est moi. »', next: 'd', tag: 'calme', effect: { clue: 'enfant_2011', flags: { leo_knows: true }, stress: 8 } },
          { label: '« Pourquoi moi ? »', next: 'd2', tag: 'question' },
          { label: '« Vous mentez. Vous êtes malade. »', next: 'd3', tag: 'ferme', effect: { stress: 6 } },
        ],
      },
      {
        id: 'd',
        lines: [
          line('ilya', 'Je ne sais pas si c’est vous. Je sais que vous êtes au poste quatre. La machine n’a pas besoin de preuve. Elle a besoin d’une voix qui ressemble.'),
          line('ilya', 'Vous avez écouté l’enfant ?'),
          line('vous', 'Oui.'),
          line('ilya', 'Alors vous avez entendu votre propre souffle.'),
          line('narrateur', 'Il pose la main sur le câble qui part de la bâtie. Le câble est chaud.'),
        ],
        next: 'e',
      },
      {
        id: 'd2',
        lines: [
          line('ilya', 'Parce que vous êtes revenu. Les autres ne reviennent pas.'),
          line('vous', 'Je n’étais jamais venu.'),
          line('ilya', 'Vous étiez là avant de venir. C’est une nuance importante pour la machine.'),
        ],
        next: 'e',
      },
      {
        id: 'd3',
        lines: [
          line('ilya', '…'),
          line('narrateur', 'Il retombe dans son silence. Ses lèvres bougent sans son. Vous distinguez un mot : « raccroche ». Ou « raccroche ».'),
          line('ilya', 'Ne raccroche pas.'),
        ],
        next: 'e',
        effect: { flags: { ilya_silent: true } },
      },
      {
        id: 'e',
        lines: [
          line('ilya', 'La session est restée ouverte quinze ans. Elle coûte cher à SUTURE. Ils ont décidé de la fermer avec vous.'),
          line('vous', 'Et vous ? Vous êtes quoi, dans cette histoire ?'),
          line('ilya', 'Une fiche de raccordement.'),
          line('ilya', 'Ils ont copié ma voix pour répondre aux appels que je n’ai pas pris. Maintenant, je ne peux plus parler sans que ce soit de l’archive.'),
          line('narrateur', 'Il désigne une fiche sur la bâtie. Une étiquette au feutre : « 085 ». Le matricule qui manquait sur le badge.'),
        ],
        choices: [
          { label: '« Je vais vous sortir d’ici. »', next: 'f', tag: 'doux', effect: { relation: { ines: 0 }, flags: { ilya_trust: true }, stress: -4 } },
          { label: '« Qu’est-ce que je dois faire de la ligne 0 ? »', next: 'f2', tag: 'calme' },
          { label: '« Je vais couper le courant et appeler la police. »', next: 'f3', tag: 'ferme', effect: { flags: { ilya_warning: true } } },
          { label: '« J’ai vu la photo de Nora. »', next: 'f4', tag: 'calme', requires: { clue: 'photo_mere' } },
          { label: '« Inès est encore là-haut. Elle vous cherchait. »', next: 'f5', tag: 'question', requires: { flag: 'ines_waiting' } },
        ],
      },
      {
        id: 'f',
        lines: [
          line('ilya', 'Personne ne peut sortir un opérateur de la ligne. On peut seulement fermer sa session.'),
          line('vous', 'Comment ?'),
          line('ilya', 'Il faut finir son appel. Le mien n’est pas fini. Ma fille…'),
          line('narrateur', 'Il s’arrête. Son regard part vers le mur, derrière vous.'),
          line('ilya', 'Ne laissez pas la machine utiliser votre père. Vous n’en avez pas ? Tant mieux. Elle utilisera votre mère.'),
          line('ilya', 'Tout le monde a une ligne ouverte. Même vous. Surtout vous.'),
        ],
        end: true,
      },
      {
        id: 'f2',
        lines: [
          line('ilya', 'La fermer, ou prendre sa place. Il n’y a pas d’autre porte.'),
          line('vous', 'Et la sortie du bâtiment ?'),
          line('ilya', 'La porte est ouverte. Vous pouvez partir. La ligne, elle, reste ouverte.'),
          line('ilya', 'Vous ne partirez pas entier. Vous emporterez le bourdonnement.'),
        ],
        end: true,
      },
      {
        id: 'f3',
        lines: [
          line('ilya', 'Le courant. Oui. Essayez.'),
          line('narrateur', 'Il sourit, doucement, sans méchanceté.'),
          line('ilya', 'Quand j’ai coupé le courant, la ligne a sonné dix-sept secondes plus tard. La bâtie n’a pas besoin de courant. Elle a besoin de quelqu’un qui écoute.'),
        ],
        end: true,
      },
      {
        id: 'f4',
        lines: [
          line('ilya', 'Nora. La femme du poste 04.'),
          line('vous', 'Ma mère.'),
          line('ilya', 'Je savais. Quand vous êtes arrivé, j’ai entendu sa voix dans la vôtre.'),
          line('vous', 'Vous ne m’avez rien dit.'),
          line('ilya', 'Je ne savais pas si vous étiez là pour fermer la ligne ou pour la nourrir.'),
          line('narrateur', 'Il pose la main sur la fiche 085 et la retire du bornier. Le geste est lent, presque tendre.'),
          line('ilya', 'Si vous fermez la ligne, vous fermez aussi sa dernière phrase. Vous êtes prêt ?'),
        ],
        effect: { flags: { ilya_knows: true, ilya_trust: true }, clue: 'nora_vasseur', stress: -4 },
        end: true,
      },
      {
        id: 'f5',
        lines: [
          line('ilya', 'Inès. La fille du poste 02.'),
          line('vous', 'Elle est descendue chercher des cafés. Elle n’est pas revenue.'),
          line('ilya', 'Elle est en attente. C’est différent.'),
          line('vous', 'Différent comment ?'),
          line('ilya', 'Elle peut encore répondre. Si quelqu’un lui parle.'),
          line('narrateur', 'Il désigne une fiche neuve, encore chaude, où le prénom d’Inès est écrit au crayon.'),
        ],
        effect: { flags: { ines_in_line: true }, stress: 6 },
        end: true,
      },
    ],
  },

  ilya_n6: {
    id: 'ilya_n6',
    title: 'Ilya Voss',
    subtitle: 'Ancien opérateur 911 — poste 04',
    who: 'ilya',
    night: 6,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('narrateur', 'Ilya est debout, adossé à la bâtie. Il tient un fil entre ses doigts, sans le tirer.'),
          line('ilya', 'Vous avez trouvé la bobine ?'),
          line('vous', 'Oui.'),
          line('ilya', 'Et l’enfant ?'),
          line('vous', 'Oui.'),
          line('ilya', 'Alors vous savez ce qu’il faut dire.'),
        ],
        choices: [
          { label: '« Je ne suis pas sûr d’en être capable. »', next: 'b', tag: 'calme' },
          { label: '« Et vous ? Vous voulez sortir d’ici ? »', next: 'b2', tag: 'doux', effect: { flags: { ilya_ready: true } } },
          { label: '« Je vais prendre votre place. »', next: 'b3', tag: 'ferme', effect: { flags: { ilya_offer: true } } },
        ],
      },
      {
        id: 'b',
        lines: [
          line('ilya', 'Personne ne l’est. On le fait quand même.'),
          line('ilya', 'L’enfant a attendu quinze ans. Vous pouvez attendre une minute de plus.'),
          line('vous', 'Et après ?'),
          line('ilya', 'Après, on raccroche. C’est tout. C’est tout ce que la machine a toujours voulu.'),
        ],
        end: true,
      },
      {
        id: 'b2',
        lines: [
          line('ilya', 'Je veux sortir. Je veux dire le nom de ma fille à voix haute sans que ça déclenche une ligne.'),
          line('ilya', 'Je ne sais plus si j’en suis capable. Mais je veux essayer.'),
          line('vous', 'Alors on essaie.'),
          line('narrateur', 'Il hoche la tête. Pour la première fois, il ressemble à un homme de quarante ans, et pas à un meuble.'),
        ],
        end: true,
      },
      {
        id: 'b3',
        lines: [
          line('ilya', 'Non.'),
          line('vous', 'Pourquoi ?'),
          line('ilya', 'Parce que c’est ce qu’elle veut. Elle a besoin d’une voix. Si vous prenez la mienne, elle vous gardera.'),
          line('vous', 'Et si je la ferme ?'),
          line('ilya', 'Alors elle n’aura plus besoin de personne.'),
        ],
        end: true,
      },
    ],
  },

  mirror_n5: {
    id: 'mirror_n5',
    title: 'Le miroir',
    subtitle: 'Sanitaires — 02:40',
    who: 'mirror',
    night: 5,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('narrateur', 'La buée retombe. Votre reflet est net. Un peu trop net : le grain de la peau, la ligne du col, tout est exact.'),
          line('voix', 'Ne raccroche pas.'),
          line('vous', '…'),
          line('voix', 'Tu as entendu ?'),
          line('vous', 'Qui est là ?'),
          line('voix', 'Toi. Enfin, moi. Enfin, celui qui écoute.'),
        ],
        choices: [
          { label: '« Tu n’es pas moi. »', next: 'b', tag: 'ferme', effect: { stress: 5 } },
          { label: 'Toucher le miroir.', next: 'b2', tag: 'calme', effect: { stress: 8 } },
          { label: 'Fermer les yeux.', next: 'b3', tag: 'ignorer', effect: { stress: 3 } },
        ],
      },
      {
        id: 'b',
        lines: [
          line('voix', 'Je suis la partie de toi qui a répondu. Celle qui était là avant.'),
          line('vous', 'Avant quoi ?'),
          line('voix', 'Avant que tu oublies. C’est pour ça que tu es au poste quatre. Tu te souviens de la voix, mais pas des mots.'),
          line('narrateur', 'Votre reflet lève la main. Vous ne levez pas la vôtre.'),
          line('voix', 'Elle t’a dit de descendre. Tu es descendu. Tu as gardé le téléphone.'),
          line('vous', 'Tu mens.'),
          line('voix', 'Alors pourquoi tu ne raccroches pas ?'),
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          line('narrateur', 'Le verre est froid. Sous votre paume, une autre paume. Le contact dure une seconde de trop.'),
          line('voix', 'Tu as les mains chaudes. Lui, il avait les mains froides. C’est comme ça que je les reconnais.'),
          line('vous', 'Lui ?'),
          line('voix', 'Le monsieur du quatre. Il est en bas. Il attend.'),
          line('narrateur', 'Vous retirez la main. Sur le miroir, une empreinte floue apparaît, tournée vers l’intérieur.'),
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          line('narrateur', 'Vous fermez les yeux. Le silence dure. Quand vous les rouvrez, le miroir est normal.'),
          line('voix', 'Bien. Comme ça, tu ne me verras pas te suivre.'),
          line('narrateur', 'Derrière vous, dans le reflet, la porte des sanitaires est ouverte. Dans la pièce, elle est fermée.'),
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          line('voix', 'Le dernier appel est pour toi.'),
          line('voix', 'Tu peux le laisser sonner. C’est ce que tout le monde fait.'),
          line('vous', 'Et si je réponds ?'),
          line('voix', 'Alors tu sauras ce que ta mère a dit avant de mourir.'),
          line('vous', 'Je le sais déjà.'),
          line('voix', 'Non. Tu sais ce qu’elle t’a dit à toi. Tu ne sais pas ce qu’elle a dit à la ligne.'),
          line('narrateur', 'La buée se reforme. Le visage dans le miroir n’a plus de bouche.'),
        ],
        effect: { flags: { mirror_seen: true, mirror_voice: true }, stress: 10, clue: 'voix_leo' },
        end: true,
      },
    ],
  },
  // ── v4.1 — scènes de personnages : motivations lisibles sans document annexe ──
  ines_mere: {
    id: 'ines_mere',
    title: 'Inès Ferrand',
    subtitle: 'Opératrice 911 — poste 02',
    who: 'ines',
    night: 3,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('ines', 'Tu as encore les yeux sur les bandes de 2011. Tu ne dors pas, toi non plus.'),
          line('vous', 'J’ai trouvé un nom dans les archives. Ferrand.'),
          line('narrateur', 'Elle repose sa tasse. Le café déborde un peu sur le bureau. Elle ne l’essuie pas.'),
          line('ines', '… Ma mère. Hélène Ferrand. Elle habitait au rez-de-chaussée des Tilleuls.'),
          line('vous', 'C’est elle qui m’a gardé, cette nuit-là.'),
          line('ines', 'Je sais. J’ai compris quand tu es arrivé. Tu avais six ans. Moi, j’en avais onze. Je vivais chez mon père, à Mireval. Je n’étais pas là.'),
        ],
        choices: [
          { label: '« Tu savais que c’était moi ? »', next: 'b', tag: 'question' },
          { label: '« Tu n’es pas obligée de rester ici. »', next: 'b2', tag: 'doux', effect: { relation: { ines: 1 } } },
          { label: '« Pourquoi tu ne m’as rien dit ? »', next: 'b3', tag: 'question' },
        ],
      },
      {
        id: 'b',
        lines: [
          line('ines', 'Pas au début. Puis tu as dit « ne pas raccrocher » en dormant, derrière la cloison. C’est la phrase qu’elle répète, ma mère.'),
          line('vous', 'Elle en parle encore ?'),
          line('ines', 'Elle ne parle pas. Elle garde le téléphone de cuisine dans le placard, débranché. Elle dit que si elle le jette, elle n’aura plus rien à attendre.'),
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          line('ines', 'J’ai perdu mon père en 2010. Ma mère n’a jamais recommencé à vivre après 2011. Alors non, je ne suis pas obligée. Mais je veux comprendre ce qu’ils ont fait à ma famille.'),
          line('vous', 'Et tu crois que le poste 04 va te le dire ?'),
          line('ines', 'Ce poste parle tout seul. Il suffit de rester.'),
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          line('ines', 'Parce que je ne savais pas si tu étais là pour répondre ou pour refermer la porte.'),
          line('vous', 'Je suis là pour travailler.'),
          line('ines', 'C’est ce qu’ils disent tous. Puis la ligne 0 sonne, et ils restent.'),
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          line('ines', 'SUTURE a payé ma mère pour qu’elle signe une décharge. Trois mille euros. Elle n’a jamais encaissé le chèque. Elle dit que c’est le prix d’un silence, et qu’elle n’a pas les moyens de se taire.'),
          line('ines', 'Moi, j’ai pris ce poste pour lire ce qu’ils avaient enterré. Je n’ai pas trouvé grand-chose. Juste des noms barrés et un couloir blanc dans mes rêves.'),
          line('ines', 'Tu comprends pourquoi je veux partir ? Je ne veux pas finir comme elle, à attendre qu’un téléphone sonne. Je veux juste qu’elle sache que quelqu’un a répondu, cette fois.'),
        ],
        choices: [
          { label: '« Je répondrai. Je te le promets. »', next: 'd', tag: 'doux', effect: { relation: { ines: 2 }, flags: { ines_mere_confiee: true, ines_pact: true } } },
          { label: '« Pars. Je reste jusqu’à la fin. »', next: 'd2', tag: 'calme', effect: { relation: { ines: 1 }, flags: { ines_mere_confiee: true } } },
          { label: '« On ne peut pas réparer 2011. »', next: 'd3', tag: 'ferme', effect: { relation: { ines: -1 } } },
        ],
      },
      {
        id: 'd',
        lines: [
          line('ines', 'Merci, Léo.'),
          line('narrateur', 'Elle pose sa main sur votre manche, une seconde. Elle ne dit pas « le petit ». Elle dit votre nom.'),
          line('ines', 'Si tu descends au local technique, ne leur donne pas ta voix. Donne-leur seulement ce qu’ils attendent, et referme la porte derrière toi.'),
        ],
        effect: { flags: { ines_mere_confiee: true, ines_pact: true }, stress: -3 },
        end: true,
      },
      {
        id: 'd2',
        lines: [
          line('ines', 'Tu es plus courageux que moi.'),
          line('vous', 'Non. Je suis juste plus fatigué.'),
          line('ines', 'C’est pareil, ici.'),
          line('narrateur', 'Elle sourit, mais ses yeux restent sur la porte du couloir.'),
        ],
        effect: { flags: { ines_mere_confiee: true } },
        end: true,
      },
      {
        id: 'd3',
        lines: [
          line('ines', 'Je sais. Ce n’est pas 2011 que je voudrais réparer.'),
          line('narrateur', 'Elle reprend sa tasse et boit son café froid. Vous n’ajoutez rien.'),
        ],
        end: true,
      },
    ],
  },

  sonia_n4: {
    id: 'sonia_n4',
    title: 'Sonia Varga',
    subtitle: 'Opératrice 911 — surveillance',
    who: 'sonia',
    night: 4,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('sonia', 'Vous êtes venu jusqu’à la surveillance. Il n’y a plus personne devant les écrans. Juste moi.'),
          line('vous', 'J’ai reçu votre appel.'),
          line('sonia', 'Alors vous savez pour la caméra 3. Mon père réparait les lignes du vieux central. Il disait qu’une ligne ne s’éteint jamais vraiment, qu’elle attend qu’on décroche.'),
          line('vous', 'Vous avez trouvé le carnet de Voss.'),
          line('sonia', 'Dans la gaine. Il avait noté les mêmes choses que moi, en plus propre.'),
        ],
        choices: [
          { label: '« Pourquoi vous n’êtes pas partie ? »', next: 'b', tag: 'question' },
          {
            label: '« Vous avez une copie de la bande ? »',
            next: 'b2',
            tag: 'calme',
            requires: { flag: 'sonia_cam_copy' },
            effect: { flags: { sonia_ally: true }, relation: { sonia: 1 } },
          },
          { label: '« Vous auriez dû partir quand vous avez compris. »', next: 'b3', tag: 'ferme', effect: { relation: { sonia: -1 } } },
        ],
      },
      {
        id: 'b',
        lines: [
          line('sonia', 'Parce que quelqu’un doit rester pour témoigner. Mon père est mort devant ce central en 1997. Une chute. Le rapport dit « négligence ».'),
          line('sonia', 'Le central, lui, n’a jamais cessé de bourdonner. Je ne pars pas tant que je n’ai pas la preuve que ce bâtiment a tué deux fois.'),
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          line('sonia', 'Oui. Une clé bleue, dans la gaine des sanitaires, derrière le troisième lavabo. Si je disparais, prenez-la.'),
          line('vous', 'Vous croyez vraiment que Kessler effacerait la bande ?'),
          line('sonia', 'Je crois qu’il l’a déjà fait une fois. En 2011, personne n’avait de caméra dans le couloir. Aujourd’hui, il y en a trois.'),
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          line('sonia', 'Je pars demain. Avec ou sans vous.'),
          line('vous', 'Je ne vous demande pas de rester.'),
          line('sonia', 'Je sais. C’est bien ça qui m’énerve.'),
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          line('sonia', 'Vous avez une heure. Après trois heures, les portes se ferment et je ne réponds plus de rien.'),
          line('sonia', 'Si je ne suis pas à l’arrêt de bus à 05 h 10, ne me cherchez pas. Prenez la clé et finissez ce que Voss a commencé.'),
        ],
        choices: [
          { label: '« Je partirai avec vous. »', next: 'd', tag: 'doux', effect: { relation: { sonia: 2 }, flags: { sonia_ally: true, sonia_pact: true } } },
          { label: '« Je dois rester jusqu’à la fin. »', next: 'd2', tag: 'calme', effect: { relation: { sonia: 1 }, flags: { sonia_ally: true } } },
          { label: '« Vous ne partez pas. Vous avez trop peur. »', next: 'd3', tag: 'ferme', effect: { relation: { sonia: -1 } } },
        ],
      },
      {
        id: 'd',
        lines: [
          line('sonia', 'On verra. Les promesses, ici, ça se perd.'),
          line('narrateur', 'Elle vous tend une page arrachée du carnet de Voss. Elle la reprend avant que vous la lisiez.'),
          line('sonia', 'Plus tard. Quand je serai partie.'),
        ],
        end: true,
      },
      {
        id: 'd2',
        lines: [
          line('sonia', 'Alors restez vivant. C’est tout ce que je vous demande.'),
          line('vous', 'Et vous, partez vivante.'),
          line('narrateur', 'Elle hoche la tête. C’est la première fois que vous la voyez sourire sans ironie.'),
        ],
        end: true,
      },
      {
        id: 'd3',
        lines: [
          line('sonia', 'Peut-être. Mais je pars quand même.'),
          line('narrateur', 'Elle détourne les yeux vers les écrans. La caméra 3 est éteinte.'),
        ],
        end: true,
      },
    ],
  },

  kessler_2011: {
    id: 'kessler_2011',
    title: 'Roland Kessler',
    subtitle: 'Superviseur de site — 2011',
    who: 'kessler',
    night: 4,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('superviseur', 'Vous avez trouvé la feuille de service.'),
          line('vous', 'J. Ruel. Et votre nom en dessous.'),
          line('superviseur', 'J’avais trente-sept ans. J’étais agent de continuité. Ce soir-là, on m’a dit de protéger le contrat, pas les gens.'),
          line('vous', 'Vous avez scellé l’intervalle.'),
          line('superviseur', 'J’ai signé une ligne. Une seule. Le reste, ce sont d’autres mains.'),
        ],
        choices: [
          { label: '« Pourquoi être resté au centre toutes ces années ? »', next: 'b', tag: 'question' },
          { label: '« Vous auriez pu tout arrêter. »', next: 'b2', tag: 'ferme', effect: { relation: { kessler: -1 } } },
          { label: '« Vous avez une famille ? »', next: 'b3', tag: 'doux', effect: { relation: { kessler: 1 } } },
        ],
      },
      {
        id: 'b',
        lines: [
          line('superviseur', 'Parce qu’un autre aurait pris ma place. Et que les autres ne préviennent pas les opérateurs quand la ligne 0 sonne à 23 h 41.'),
          line('superviseur', 'Je vous ai embauché parce que je pensais pouvoir vous tenir à l’écart. J’ai échoué.'),
          line('vous', 'Vous m’avez laissé seul avec elle.'),
          line('superviseur', 'Je vous ai laissé le poste. C’était la seule chose que je pouvais encore donner.'),
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          line('superviseur', 'Non. J’aurais signé, et quelqu’un d’autre aurait signé après moi. C’est ce que je me répète depuis quinze ans.'),
          line('vous', 'Ça ne vous rend pas innocent.'),
          line('superviseur', 'Je n’ai jamais dit que j’étais innocent. J’ai dit que j’étais employé.'),
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          line('superviseur', 'Une fille. Elle a vingt-quatre ans. Elle croit que je fais un métier ennuyeux dans un bureau sans fenêtre.'),
          line('vous', 'Vous préférez ça ?'),
          line('superviseur', 'Oui. Je préfère qu’elle dorme.'),
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          line('superviseur', 'Demain, quoi qu’il arrive, l’un de nous deux devra porter le dossier. Si c’est vous, faites-le proprement. Si c’est moi, partez et ne revenez pas.'),
          line('narrateur', 'Il ouvre le tiroir de son bureau. Dedans, une clé plate sans étiquette, posée sur un buvard propre.'),
        ],
        choices: [
          { label: '« Je ne partirai pas sans la vérité. »', next: 'd', tag: 'calme', effect: { flags: { kessler_2011: true, kessler_cle: true } } },
          { label: '« Je vous laisse le dossier. »', next: 'd2', tag: 'mentir', effect: { flags: { kessler_2011: true }, relation: { kessler: 1 } } },
          { label: '« Vous auriez dû me prévenir avant de m’embaucher. »', next: 'd3', tag: 'ferme', effect: { flags: { kessler_2011: true }, relation: { kessler: -1 } } },
        ],
      },
      {
        id: 'd',
        lines: [
          line('superviseur', 'Alors prenez aussi ceci.'),
          line('narrateur', 'Il vous tend la clé plate. Elle ouvre la trappe du local technique, sous la bâtie.'),
          line('superviseur', 'Je ne vous demande pas de me pardonner. Je vous demande de ne pas faire comme moi.'),
        ],
        effect: { flags: { kessler_2011: true, kessler_cle: true } },
        end: true,
      },
      {
        id: 'd2',
        lines: [
          line('superviseur', 'Vous êtes plus intelligent que moi au même âge.'),
          line('narrateur', 'Il referme le tiroir. La clé plate reste dessous, invisible.'),
        ],
        effect: { flags: { kessler_2011: true }, relation: { kessler: 1 } },
        end: true,
      },
      {
        id: 'd3',
        lines: [
          line('superviseur', 'Oui. J’aurais dû.'),
          line('narrateur', 'Il ne dit rien de plus. Sur le buvard, une tache d’encre en forme de point.'),
        ],
        effect: { flags: { kessler_2011: true }, relation: { kessler: -1 } },
        end: true,
      },
    ],
  },

  ilya_apres: {
    id: 'ilya_apres',
    title: 'Ilya Voss',
    subtitle: 'Ancien opérateur 911 — poste 04',
    who: 'ilya',
    night: 6,
    start: 'a',
    nodes: [
      {
        id: 'a',
        lines: [
          line('narrateur', 'Ilya a ramassé un éclat de bakélite sur le sol. Il le tourne entre ses doigts sans se couper.'),
          line('ilya', 'Vous avez la même façon de tenir le combiné que votre mère. La main gauche, le petit doigt levé.'),
          line('vous', 'Vous l’avez entendue ?'),
          line('ilya', 'Toutes les nuits. Enfin, sa voix. Ce n’est pas elle. C’est la machine qui a appris comment elle disait « ne quittez pas ».'),
          line('ilya', 'Moi, j’ai pris ce poste pour que Maëlle puisse m’appeler de l’hôpital. Elle n’a jamais appelé ici. Elle appelait le répondeur.'),
        ],
        choices: [
          { label: '« Racontez-moi Maëlle. »', next: 'b', tag: 'doux', effect: { flags: { ilya_maelle: true } } },
          { label: '« Comment on ferme la ligne ? »', next: 'b2', tag: 'question' },
          { label: '« Vous avez peur ? »', next: 'b3', tag: 'calme' },
        ],
      },
      {
        id: 'b',
        lines: [
          line('ilya', 'Elle avait treize ans quand elle est entrée à l’hôpital. Elle en a vingt aujourd’hui. Elle m’envoie des photos de chiens. Je ne sais pas si elle sait que je suis ici.'),
          line('ilya', 'Dans la fin que vous choisirez, dites-lui que je n’ai pas arrêté de parler. C’est la machine qui a menti.'),
        ],
        next: 'c',
        effect: { flags: { ilya_maelle: true } },
      },
      {
        id: 'b2',
        lines: [
          line('ilya', 'La voix du demandeur. La phrase du demandeur. Pas celle qu’on lui souffle.'),
          line('ilya', 'Votre mère l’a dite, une fois : « Je t’aime. Descends. » Elle ne suffit pas. C’est à vous, ce que la ligne attend.'),
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          line('ilya', 'Peur de quoi ? Je ne peux plus partir. C’est vous qui pouvez encore.'),
          line('narrateur', 'Il dit cela sans envie. Comme on constate l’heure.'),
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          line('ilya', 'Quand vous sortirez d’ici, si vous sortez, laissez la porte de la bâtie ouverte. Maëlle n’a jamais aimé les pièces fermées.'),
        ],
        choices: [
          { label: '« Je vous le promets. »', next: 'd', tag: 'doux', effect: { flags: { ilya_maelle: true, ilya_ready: true }, stress: -3 } },
          { label: '« Je ne peux rien vous promettre. »', next: 'd2', tag: 'calme', effect: { stress: -1 } },
        ],
      },
      {
        id: 'd',
        lines: [
          line('narrateur', 'Il hoche la tête. Ses doigts trouvent une fiche libre sur la bâtie et la branchent. Le central fait un bruit doux, presque un soupir.'),
          line('ilya', 'Alors on rappelle nos mères.'),
        ],
        effect: { flags: { ilya_maelle: true, ilya_ready: true } },
        end: true,
      },
      {
        id: 'd2',
        lines: [
          line('ilya', 'C’est déjà bien. Les promesses, ici, ça n’engage que ceux qui partent.'),
          line('narrateur', 'Il repose l’éclat de bakélite sur le béton, à côté de la fiche 085.'),
        ],
        end: true,
      },
    ],
  },
};

export function getConvoFor(who: string, state: GameState): string | null {
  if (who === 'ines') {
    if (state.night === 1) return state.flags['convo:ines_n1'] ? null : 'ines_n1';
    if (state.night === 2) return state.flags['convo:ines_n2'] ? null : 'ines_n2';
    if (state.night === 3) {
      if (!state.flags['convo:ines_mere']) return 'ines_mere';
      if (!state.flags['convo:ines_n3']) return 'ines_n3';
      return null;
    }
    if (state.night === 4) {
      if (!state.flags['convo:ines_mere']) return 'ines_mere';
      if (!state.flags['convo:ines_n4']) return 'ines_n4';
      return null;
    }
    return null;
  }
  if (who === 'sonia') {
    if (state.night === 2) return state.flags['convo:sonia_n2'] ? null : 'sonia_n2';
    if (state.night === 3) return state.flags['convo:sonia_n3'] ? null : 'sonia_n3';
    if (state.night >= 4) return state.flags['convo:sonia_n4'] ? null : 'sonia_n4';
    return null;
  }
  if (who === 'kessler') {
    if (state.night === 1) return state.flags['convo:kessler_n1'] ? null : 'kessler_n1';
    if (state.night === 2) return state.flags['convo:kessler_n2'] ? null : 'kessler_n2';
    if (state.night === 3) return state.flags['convo:kessler_n3'] ? null : 'kessler_n3';
    if (state.night === 4) {
      if (state.clues.includes('suture_2011') && !state.flags['convo:kessler_2011']) return 'kessler_2011';
      if (!state.flags['convo:kessler_n4']) return 'kessler_n4';
      return null;
    }
    return null;
  }
  if (who === 'ilya') {
    if (state.night >= 6) {
      if (!state.flags['convo:ilya_n6']) return 'ilya_n6';
      if (!state.flags['convo:ilya_apres']) return 'ilya_apres';
      return null;
    }
    if (state.night >= 5) return state.flags['convo:ilya_n5'] ? null : 'ilya_n5';
    return null;
  }
  return null;
}
