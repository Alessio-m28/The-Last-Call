import type { CallDef } from '../../core/types';

/**
 * v4.5 — REJOUER : appel bonus caché (47e appel).
 * N'apparaît qu'en Nouvelle partie +, nuit 6, si le joueur a lu au moins deux
 * signes de la silhouette et gardé l'emprise sous 4 (cf. core/secrets.ts).
 * Le choix « Je vous écoute » ouvre le document caché lettre_nora_ines.
 */
export const SECRET_CALLS: CallDef[] = [
  {
    id: 'n6_bonus_nora',
    night: 6,
    from: 'Nora Vasseur',
    number: 'LIGNE 0 — 14/03/2011',
    label: 'Ligne 0 — l’appel oublié',
    tone: 'odd',
    start: 'a',
    requiresReport: false,
    ambient: true,
    bonus: true,
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'narrateur', text: 'La ligne 2 n’existe pas sur le standard. Elle sonne pourtant, une seule fois, avec le grésillement doux des bandes de 2011.', fx: 'static' },
          { who: 'appelant', text: 'Allô ? C’est bien le centre 911 de Bellgrave ?' },
          { who: 'vous', text: 'Centre 911 de Bellgrave, bonsoir. Qui est à l’appareil ?' },
          { who: 'appelant', text: 'Nora Vasseur. J’ai tenu ce poste avant vous. Je crois que vous avez lu mes signes.' },
          { who: 'narrateur', text: 'Sa voix est calme, sans écho. Derrière elle, on entend un standard manuel : des fiches qu’on branche, une horloge qui avance à rebours.', fx: 'whisper' },
        ],
        choices: [
          {
            label: '« Je vous écoute, madame Vasseur. »',
            next: 'b',
            tag: 'doux',
            effect: { flags: { nora_ecoutee: true }, stress: -2 },
          },
          {
            label: '« Vous n’êtes pas sur la liste des lignes actives. »',
            next: 'b2',
            tag: 'ferme',
            effect: { stress: 2, flags: { bonus_refusee: true } },
          },
        ],
        timeout: 26,
        timeoutNext: 'b',
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'Alors vous savez pourquoi je fais la ronde. Il y a une lettre dans le classeur du personnel, sous mon nom. Je l’ai écrite pour Inès quand elle avait onze ans.' },
          { who: 'appelant', text: 'Je ne l’ai jamais envoyée. Donnez-la-lui. Elle comprendra pourquoi elle est revenue ici, et pourquoi elle n’arrive pas à partir.' },
          { who: 'vous', text: 'Et vous, madame Vasseur ? Qu’est-ce qui vous retient ?' },
          { who: 'appelant', text: 'La même chose que vous : un enfant qui n’a pas fini sa phrase. Vous avez lu mes signes. Alors finissez-la.' },
          { who: 'narrateur', text: 'La ligne se coupe sans claquement. Dans le classeur RH, un dossier vient de s’ouvrir : « Lettre de Nora à Inès — 2011 ».', fx: 'static' },
        ],
        effect: {
          flags: { bonus_lettre: true, secret_lettre_ines: true },
          doc: 'lettre_nora_ines',
          relation: { ines: 1 },
          note: 'Nora Vasseur m’a demandé de remettre sa lettre à Inès. Elle est dans le classeur RH.',
        },
        end: true,
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'Non. Je ne suis sur aucune liste. C’est pour ça que je vous ai appelé, et pas le standard.' },
          { who: 'vous', text: 'Je ne peux pas traiter un appel qui n’existe pas.' },
          { who: 'appelant', text: 'C’est ce qu’on répondait déjà en 2011. Bonne nuit, monsieur du quatre.' },
          { who: 'narrateur', text: 'Elle raccroche sans bruit. Sur la ligne 2, il ne reste qu’un souffle, puis la tonalité.', fx: 'whisper' },
        ],
        effect: { flags: { bonus_brusque: true }, stress: 2 },
        end: true,
      },
    ],
  },
];
