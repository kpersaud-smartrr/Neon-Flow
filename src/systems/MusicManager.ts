import * as Tone from 'tone';

/**
 * Layered music engine.
 *
 * Layers activate based on style-rank index (0 = D … 5 = SS):
 *   1 — Kick (always)
 *   2 — Bass (rank C)
 *   3 — Hi-hat (rank B)
 *   4 — Snare (rank A)
 *   5 — Synth chords (rank S)
 *
 * Uses Tone.Transport as the single source of truth for timing.
 */
export class MusicManager {
  private bpm: number;

  /* ── instruments ────────────────────────────────────── */
  private kick: Tone.MembraneSynth | null = null;
  private hihat: Tone.NoiseSynth | null = null;
  private bass: Tone.MonoSynth | null = null;
  private snare: Tone.NoiseSynth | null = null;
  private chords: Tone.Synth | null = null;

  /* ── patterns ──────────────────────────────────────── */
  private kickLoop: Tone.Loop | null = null;
  private hihatLoop: Tone.Loop | null = null;
  private bassSeq: Tone.Sequence | null = null;
  private snareLoop: Tone.Loop | null = null;
  private chordSeq: Tone.Sequence | null = null;

  private activeLayerCount = 1;
  private started = false;

  constructor(bpm: number = 128) {
    this.bpm = bpm;
  }

  /* ── init (must be called after a user gesture) ────── */

  async init(): Promise<void> {
    await Tone.start();
    Tone.getTransport().bpm.value = this.bpm;

    // Kick ──────────────────────────────────────────────
    this.kick = new Tone.MembraneSynth({
      pitchDecay: 0.05,
      octaves: 6,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.001, decay: 0.3, sustain: 0, release: 0.1 },
    }).toDestination();
    this.kick.volume.value = -6;

    // Hi-hat ───────────────────────────────────────────
    const hihatFilter = new Tone.Filter({
      frequency: 8000,
      type: 'highpass',
    }).toDestination();
    this.hihat = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.02 },
    }).connect(hihatFilter);
    this.hihat.volume.value = -6;

    // Bass ─────────────────────────────────────────────
    this.bass = new Tone.MonoSynth({
      oscillator: { type: 'sawtooth' },
      filter: { Q: 2, type: 'lowpass', rolloff: -24 },
      envelope: { attack: 0.01, decay: 0.2, sustain: 0.4, release: 0.1 },
      filterEnvelope: {
        attack: 0.01,
        decay: 0.1,
        sustain: 0.3,
        release: 0.1,
        baseFrequency: 80,
        octaves: 2.5,
      },
    }).toDestination();
    this.bass.volume.value = -10;

    // Snare ────────────────────────────────────────────
    this.snare = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.001, decay: 0.15, sustain: 0, release: 0.05 },
    }).toDestination();
    this.snare.volume.value = -12;

    // Synth pad ───────────────────────────────────────
    this.chords = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.4, decay: 0.6, sustain: 0.6, release: 1.2 },
    }).toDestination();
    this.chords.volume.value = -18;

    this.setupPatterns();
  }

  /* ── pattern definitions ───────────────────────────── */

  private setupPatterns(): void {
    // Kick — four-on-the-floor
    this.kickLoop = new Tone.Loop((time) => {
      this.kick?.triggerAttackRelease('C1', '8n', time, 0.8);
    }, '4n');

    // Bass — syncopated 8th-note pattern (Am) — enters at rank C
    const bassNotes: (string | null)[] = [
      'A1', null, 'A1', 'C2', null, 'E2', 'D2', null,
    ];
    this.bassSeq = new Tone.Sequence(
      (time, note) => {
        if (note && this.activeLayerCount >= 2) {
          this.bass?.triggerAttackRelease(note, '8n', time);
        }
      },
      bassNotes,
      '8n',
    );

    // Hi-hat — eighth notes — enters at rank B
    this.hihatLoop = new Tone.Loop((time) => {
      if (this.activeLayerCount >= 3) {
        this.hihat?.triggerAttackRelease('16n', time);
      }
    }, '8n');

    // Snare — backbeat (beats 2 & 4) — enters at rank A
    this.snareLoop = new Tone.Loop((time) => {
      if (this.activeLayerCount >= 4) {
        this.snare?.triggerAttackRelease('8n', time);
      }
    }, '2n');

    // Synth pad — whole-note root notes — enters at rank S
    const padNotes: string[] = ['A3', 'F3', 'G3', 'E3'];
    this.chordSeq = new Tone.Sequence(
      (time, note) => {
        if (note && this.activeLayerCount >= 5) {
          this.chords?.triggerAttackRelease(note, '2n', time);
        }
      },
      padNotes,
      '1n',
    );
  }

  /* ── transport control ─────────────────────────────── */

  start(): void {
    if (this.started) return;
    this.started = true;

    this.kickLoop?.start(0);
    this.bassSeq?.start(0);
    this.hihatLoop?.start(0);
    this.snareLoop?.start('4n');
    this.chordSeq?.start(0);

    Tone.getTransport().start();
  }

  stop(): void {
    Tone.getTransport().stop();
    this.kickLoop?.stop();
    this.bassSeq?.stop();
    this.hihatLoop?.stop();
    this.snareLoop?.stop();
    this.chordSeq?.stop();
    this.started = false;
  }

  /** Set how many layers are audible (1–5). Based on style-rank index. */
  setLayerCount(rankIndex: number): void {
    this.activeLayerCount = Math.max(1, Math.min(5, rankIndex + 1));
  }

  /** Current transport position in seconds. */
  getTransportSeconds(): number {
    return Tone.getTransport().seconds;
  }

  getBpm(): number {
    return this.bpm;
  }

  dispose(): void {
    this.stop();
    this.kick?.dispose();
    this.hihat?.dispose();
    this.bass?.dispose();
    this.snare?.dispose();
    this.chords?.dispose();
    this.kickLoop?.dispose();
    this.hihatLoop?.dispose();
    this.bassSeq?.dispose();
    this.snareLoop?.dispose();
    this.chordSeq?.dispose();
  }
}
