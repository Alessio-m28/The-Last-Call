import { Audio } from '../core/audio';
import { ambientLogKey, buildNightJournal, parseAmbientLog, serializeJournalSnapshot } from '../core/journal';
import { endPresenceNight, parsePresenceLog, preparePresenceNight, presenceLogKey } from '../core/presence';
import { replayBeatsFor, replayVariantOf } from '../core/replay';
import { hiddenDocUnlocked, HIDDEN_DOC_ID } from '../core/secrets';
import { prepareNightAnomalies } from '../core/anomalies';
import { completedNightsForProfile, getActiveProfileId } from '../core/profile';
import { applyEffect, goalDone, unlockedRooms } from '../core/state';
import type { Beat, GameState } from '../core/types';
import { CINEMATICS, NIGHTS, DOCS, CLUES } from '../data/live';
import { NIGHT_TITLES } from '../data/characters';
import type { Runtime } from '../ui/runtime';

export class Runner {
  constructor(private rt: Runtime) {}

  get night() {
    return NIGHTS[this.rt.state.night - 1];
  }

  /** v4.5 — beat list of the current night, shifted in a New Game + echo. */
  beats(): Beat[] {
    const n = this.night;
    return n ? replayBeatsFor(n, this.rt.state) : [];
  }

  beat(): Beat | undefined {
    return this.beats()[this.rt.state.beat];
  }

  run(): void {
    const s = this.rt.state;
    const night = this.night;
    if (!night) return;
    this.prepareNight(s);
    const beats = this.beats();
    if (!s.flags[`card:${night.night}`]) {
      s.flags[`card:${night.night}`] = true;
      void this.rt.save(true);
      // v4.5 — la carte de la nuit 1 affiche l'écho (App.showNightCard).
      this.rt.showNightCard(night, () => this.run());
      return;
    }
    if (s.night === 6 && s.beat >= beats.length) {
      this.rt.openFinale();
      return;
    }
    if (s.beat >= beats.length) {
      this.finishNight();
      return;
    }
    // v5.3 — repère discret d'anomalie au battement courant (mode Anomalies uniquement).
    this.rt.onBeat?.();
    const beat = beats[s.beat];
    switch (beat.kind) {
      case 'cine': {
        const cine = CINEMATICS[beat.id];
        this.rt.showWorld();
        if (!cine) {
          this.complete();
          return;
        }
        this.rt.openCinematic(beat.id, () => this.complete());
        break;
      }
      case 'call':
        // v4.4 — la silhouette a pu faire tomber cet appel : il est perdu.
        if (s.flags[`call_lost:${beat.id}`] && !s.flags[`call_done:${beat.id}`]) {
          this.rt.toast('Appel perdu', 'La ligne est morte avant que vous décrochiez.', 'warning');
          this.complete();
          return;
        }
        s.goal = {
          type: 'flag',
          value: `call_done:${beat.id}`,
          hint: 'Traiter l’appel en cours',
          where: 'Poste 04 — ligne d’appels',
        };
        this.rt.setGoal(s.goal);
        this.rt.openDesk('appels', beat.id);
        break;
      case 'explore':
        s.goal = beat.goal;
        this.rt.setGoal(beat.goal);
        this.rt.showWorld();
        void this.rt.save(true);
        // The player may have explored ahead: if this goal is already done,
        // move on instead of waiting for an action that cannot happen again.
        this.checkGoal();
        break;
      case 'event':
        this.rt.openEvent(beat.id, () => this.complete());
        break;
      case 'interlude':
        s.goal = undefined;
        this.rt.setGoal(undefined);
        this.rt.openInterlude(beat.id, () => this.complete());
        break;
      case 'ending':
        this.rt.openFinale();
        break;
    }
  }

  private prepareNight(s: GameState): void {
    const night = this.night;
    if (!night) return;
    const key = `setup:${night.night}`;
    if (s.flags[key]) return;
    s.flags[key] = true;
    s.rooms = [...unlockedRooms(s.night)];
    s.goal = undefined;
    if (night.setup) {
      try {
        night.setup(s);
      } catch {
        /* data setup must never block the game */
      }
    }
    // v4.3 — baseline for the end-of-night journal and deterministic ambient life.
    s.flags.journal_base = serializeJournalSnapshot(s);
    s.flags[ambientLogKey(night.night)] = '[]';
    s.flags[`ambient_base:${night.night}`] = s.playSeconds;
    s.flags[`ambient_fired:${night.night}`] = 0;
    preparePresenceNight(s, night.night);
    // v4.5 — Nouvelle partie + : indice d’écho, puis document caché aux nuits 5–6.
    const variant = replayVariantOf(s);
    if (variant && night.night === 1 && !s.flags.replay_echo_granted) {
      const clue = CLUES[variant.extraClue];
      s.flags.replay_echo_granted = true;
      if (clue && !s.flags[`clue_lost:${clue.id}`]) {
        applyEffect(s, { clue: clue.id, note: `Écho de « ${variant.title} » : ${clue.title}. ${clue.text}` });
        this.rt.toast('Écho de la partie précédente', `${variant.title} — indice ajouté : ${clue.title}.`, 'secret');
        this.rt.sfx('chime');
      }
    }
    if (hiddenDocUnlocked(s) && !s.flags.secret_lettre_ines) {
      s.flags.secret_lettre_ines = true;
      this.rt.toast(
        'Dossier scellé ouvert',
        `Un document caché est apparu dans le classeur RH : ${DOCS[HIDDEN_DOC_ID]?.title ?? 'Lettre de Nora à Inès'}.`,
        'secret',
      );
      this.rt.sfx('chime');
    }
    // v5.3 — mode Anomalies : 3 anomalies déterministes, uniquement en rejeu d'une nuit terminée.
    const anomalySchedule = prepareNightAnomalies(s, night.night, this.beats().length, completedNightsForProfile(), getActiveProfileId());
    if (anomalySchedule.length) this.rt.onAnomaliesPrepared?.(anomalySchedule);
    Audio.setNight(s.night);
    Audio.music(s.night <= 2 ? 'night' : s.night <= 4 ? 'tension' : 'void');
    Audio.ambience_(s.night >= 4 ? 'deep' : 'night');
    void this.rt.save(true);
  }

  complete(): void {
    const s = this.rt.state;
    if (!this.night) return;
    s.goal = undefined;
    this.rt.setGoal(undefined);
    s.beat += 1;
    void this.rt.save(true);
    this.run();
  }

  checkGoal(): void {
    const s = this.rt.state;
    const beat = this.beat();
    if (!beat || beat.kind !== 'explore') return;
    if (!goalDone(s, beat.goal)) return;
    s.goal = undefined;
    this.rt.setGoal(undefined);
    this.rt.toast('Objectif atteint', beat.goal.hint, 'info');
    s.beat += 1;
    void this.rt.save(true);
    window.setTimeout(() => this.run(), 500);
  }

  onCallFinished(callId: string): void {
    const beat = this.beat();
    if (beat?.kind === 'call' && beat.id === callId) this.complete();
    else this.checkGoal();
  }

  private finishNight(): void {
    const s = this.rt.state;
    const prev = s.night;
    const journal = buildNightJournal(
      s,
      prev,
      s.flags.journal_base,
      parseAmbientLog(s.flags[ambientLogKey(prev)]),
      parsePresenceLog(s.flags[presenceLogKey(prev)]),
    );
    endPresenceNight(s, prev);
    // v5.2 — contre-la-montre : enregistre la nuit avant de passer à la suivante.
    if (prev <= 6) this.rt.onNightFinished?.(prev);
    if (s.night >= 6) {
      s.journal = journal;
      void this.rt.save(true);
      this.rt.openFinale();
      return;
    }
    s.journal = journal;
    delete s.flags.journal_base;
    delete s.flags[ambientLogKey(prev)];
    s.night += 1;
    s.beat = 0;
    s.clock = 0;
    s.stress = Math.max(8, s.stress - 6);
    s.goal = undefined;
    if (!s.rooms.includes('salle')) s.rooms.push('salle');
    applyEffect(s, { flags: { [`after_night_${prev}`]: true } });
    if (prev === 4) {
      s.flags.__room = 'salle';
      s.flags.staff_gone = true;
      for (const r of s.reports) {
        if (!r.systemEdit) r.systemEdit = 'Classé — conformité de continuité. Aucune suite.';
      }
    }
    this.rt.setGoal(undefined);
    void this.rt.save(true).then(() => {
      // v4.3 — discreet recap before the next night card.
      this.rt.showNightJournal(journal, () => {
        const go = (): void => {
          this.rt.toast(`Nuit ${prev} terminée`, `Nuit ${s.night} — ${NIGHT_TITLES[s.night]}`, 'info');
          Audio.sfx('chime');
          this.run();
        };
        // v5.2 — la nuit suivante est préchargée pendant l'interlude ; on attend son chunk si besoin.
        if (this.rt.prepareNightData) void this.rt.prepareNightData(s.night).then(go).catch(go);
        else go();
      });
    });
  }
}
