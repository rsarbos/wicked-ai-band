# Wicked AI Band — Implementation Plan

> **Scope:** Evolve the existing single-file prototype (`prototype.html`) into a full launch-ready build of *Wicked AI Band* per `spec.md`.
> **Status:** Phases 0–4 implemented in `app/` (`npm test`, `npm run build`, and `npm run lint` passing); Phase 5 pending.

---

## 0. Current State Assessment

The prototype is **not a blank slate** — it is a working ~1,855-line single-file MVP that already covers a large fraction of the spec's Phase 1. This plan is about **closing the gap to the spec**, not rebuilding.

### 0.1 What already works (verified against the source)

| Subsystem | State | Notes |
|---|---|---|
| Dark studio shell + HUD cards | ✅ | Score / Combo / Star Power / Pitch readouts, `#0c0d10`–`#191c23` palette |
| Chromatic tuner HUD | ✅ partial | Note + Hz + cents needle + gate readout; missing **string badge** and **dB level** |
| Pitch detection | ✅ partial | Normalized autocorrelation, 70–950 Hz lag range, clarity gate (0.72), 250 ms idle reset |
| Phrase Pre-Viz map | ✅ partial | Bar pills, chord headers, wavy vibrato ribbons, playhead + click-scrub |
| Perspective highway | ✅ partial | Trapezoid deck, beat grid, oval string receptors, vibrato tails, slide badges |
| Fretboard radar | ✅ partial | Frets 0–15, markers, ghosted scale dots, glowing target gem (fret number only) |
| Backing synth (Casper) | ✅ | Procedural Web Audio drums / bass / chords / guide lead + stem mixer |
| Ghost prompt parser | ⚠️ minimal | Deterministic keyword matching against 4 hardcoded presets; no voice, no true generation |
| Transport / scoring | ✅ | Play/pause, wait mode, star power, combo multiplier, demo-hit |

### 0.2 Gaps between prototype and spec (the real work)

1. **Data model drift.** The prototype note objects (`stringIdx 0–5`, `noteType: "strum"|"slide"|"vibrato"`) do **not** match the spec's `HighwayNoteEvent` schema (§5). Missing fields: `midi`, `noteName`, `intervalRole`, `articulation` enum, `bendSemitones`, and the `hopo` / `open` articulation types. Also a **string-index convention mismatch**: spec uses `string 1 = high e`, prototype uses `stringIdx 0 = low E`.
2. **Articulation rendering incomplete.** Spec §3.2 requires: vibrato ribbons ✅, flat sustains ✅, stepped pitch jumps ❌, bend curves ❌. Highway gem types missing: **HOPO white-caps**, **open-string full-width bars**, **bend indicators**.
3. **DSP pre-filtering absent.** Spec §4.2 requires a `highpass (70 Hz)` + `lowpass (~1200 Hz)` `BiquadFilterNode` chain; prototype only has `gainNode → analyser`.
4. **Fretboard radar missing the finger badge.** Spec §3.4 wants a **finger number in an emerald ring** + fret in gold; prototype shows fret only.
5. **Ghost is not conversational.** Spec §6 wants structured intent parsing (LLM tool-calling + deterministic fallback), voice input (`SpeechRecognition`), and **dynamic** exercise generation — not preset lookup.
6. **Tuner HUD** missing nearest-string badge (`E2/A2/D3/G3/B3/e4`) and input `dB` readout.
7. **No stem separation** (spec Phase 2: Demucs/HTDemucs), **no file/URL drop**, **no transcription**.

---

## 1. Architecture Decision (resolved — Option B: React migration)

| Option | Description | Trade-off |
|---|---|---|
| **A — Enhance single-file HTML** (recommended for now) | Keep the vanilla-JS prototype as the canonical app; add features in-place | Fastest, zero build, matches "work over the HTML"; but scales poorly into Phase 3+ (accounts/social) |
| **B — Migrate to React + TS + Tailwind + Vite** | Match the spec's stated stack exactly | Clean long-term, but a full rewrite that stalls DSP/UX velocity now |

**Decision:** **Option B — migrate to React + TypeScript + Tailwind + Vite now.** Phase 0 begins with a full scaffold and a faithful port of the prototype's UI, canvas rendering, and audio/DSP engine into typed React components and modules. The `HighwayNoteEvent` schema and the audio engine are extracted as standalone TS modules from day one (retaining the portability benefit of Option A).

---

## 2. Phase Breakdown

### Phase 0 — React Scaffold, Schema Alignment & Port (baseline)
**Goal:** A compiling React + TS + Tailwind + Vite app that faithfully reproduces the prototype's behavior, with the spec schema as the single source of truth.

- [x] Scaffold `app/` with Vite `react-ts` + Tailwind v4 (`@tailwindcss/vite`).
- [x] Adopt the spec §5 schema verbatim as canonical TS types (`HighwayNoteEvent`, `ScaleContextDot`, `BackingGrooveConfig`, `WickedExerciseSession`) in `src/types/music.ts`, including a `stringIdx` mapping table to reconcile spec `string 1–6` with the render convention.
- [x] Migrate the 4 presets (`adorian`, `gbass`, `banchor`, `elydian`) to the full schema in `src/presets.ts`, computing `midi`, `noteName`, `intervalRole`, and `articulation`/`bendSemitones` where applicable.
- [x] Extract the audio/DSP engine (pitch detection + backing synth) into typed modules (`src/audio/`) with a unit-testable pure frame-analysis function.
- [x] Port the UI into typed React components + Tailwind: HUD, top PreViz map, highway + fretboard canvases, transport, Ghost console, Casper stem mixer, audio/tuner calibration panel.
- [x] Port the three canvas renderers into `useRef` + `requestAnimationFrame` React components driven by shared state.

**Definition of Done:** `npm run build` passes; the app renders identically to the prototype; all 4 presets load through the schema; audio connect + synth + tuner behave as before.

---

### Phase 1 — Audio DSP Hardening (Casper critical path)
**Goal:** Make real-guitar input trustworthy — this is the spec's explicitly flagged "Agent Critical Path" (§4).

- [x] Add the **pre-filter chain**: `GainNode(inputGain) → BiquadFilter(highpass 70 Hz) → BiquadFilter(lowpass 1200 Hz) → Analyser`. Wire the filters into `openInput()` / `handleConnectAudio()`.
- [x] Replace naive autocorrelation with **YIN difference function** (cumulative-mean normalized + parabolic interpolation + out-of-band harmonic alias guard) over lags 70–950 Hz; keep the clarity gate and 250 ms silence reset.
- [x] **Optimize** the O(n²) lag loop: keep the `i += 2` subsampling, and add an early-exit when CMNDF crosses below `1 - clarityThreshold` and hits its local minimum. Defer `AudioWorklet` migration unless profiling shows jank.
- [x] Complete the **tuner HUD**: nearest-string badge (`E2`…`e4`), input **dB** level from RMS, and keep the `-- / IDLE` 250 ms reset.
- [x] **Vibrato/bend tracking:** rolling `centsOffset` buffer → peak-to-peak swing → drives sustain-tail amplitude **and** awards vibrato bonus (spec §4.5).
- [x] Harden `Calibrate Silence` and add a **unit testable** pure function for the frame analysis (RMS → gate → YIN → midi/cents) verified by `app/tests/dspAndGhost.test.ts`.

**Definition of Done:** QA checklist items 1 & 2 pass — idle USB input holds `-- / IDLE` for 60 s; device selection applies `echoCancellation:false` / `autoGainControl:false` cleanly. *(Unit tests verified offline; live USB hardware QA still recommended in browser.)*

---

### Phase 2 — Rendering Completeness (visual fidelity to §3)
**Goal:** Every articulation the spec describes renders correctly across all three layers.

- [x] **PreViz map:** add **stepped pitch-jump** rendering for non-sustain notes and **bend curve** rendering; keep wavy ribbons / flat bars.
- [x] **Highway gem types:** implement `hopo` (white-capped), `open` (full-width bar at `fret 0`), `bend` (curved trajectory + semitone label), and confirm the **8–10 % inward lane inset** (`0.84` factor) prevents outer-string clipping.
- [x] **Fretboard radar:** two-tier badge — **finger number in emerald ring** + **fret number in gold circle** (spec §3.4.1); keep ghosted scale dots; add the optional collapsible string gutter toggle.
- [x] **Star Power overdrive** visual state (electric-cyan accents + `8x` multiplier) verified end-to-end with the meter.
- [x] Add a **slide/bend completion** glow when live pitch reaches the target note.

**Definition of Done:** QA checklist item 3 passes — every gem type, receptor, and the two-tier radar badge render as specced.

---

### Phase 3 — Ghost Conversational Engine (LLM intent + voice)
**Goal:** Turn Ghost from preset-lookup into a real director (spec §6).

- [x] Build a **structured intent parser**: intent → action JSON (generate phrase / stem control / transport / loop / BPM / calibrate), with a deterministic fallback (`parseGhostIntent`) and an **LLM tool-calling hook** (`resolveGhostIntent`).
- [x] **Dynamic exercise generation:** procedural chart builder (`generateDynamicExercise`) that maps `{key, mode, style, tempoBpm, chordProgression}` → a new `WickedExerciseSession` (notes + scale dots + finger hints) + `BackingData`, not a preset.
- [x] Expand intents to cover §6.2–6.3: `"mute lead"`, `"solo drums and bass"`, `"loop bars 1 to 2"`, `"slow down to 65 bpm"`, `"calibrate noise floor"`.
- [x] **Voice input:** `SpeechRecognition` mic button in `GhostConsole` + mirror recognized text into the chat log.
- [x] **Stem mixer** and **transport** become programmatically addressable (expose the existing `stems`/transport state to the intent layer).

**Definition of Done:** QA checklist item 5 passes — `"Ghost, play a bass rhythm in G at 85 BPM"` regenerates the bassline, drums, PreViz map, highway, and radar with no reload.

---

### Phase 4 — Stem Separation & File Pipeline (spec Phase 2)
**Goal:** Let users bring their own songs.

- [x] Integrate source separation (`separateStemsFromBuffer` in `src/audio/stemPlayer.ts` with optional **Demucs/HTDemucs** HTTP endpoint hook + client-side `OfflineAudioContext` 4-band DSP fallback); MP3/WAV/OGG file drop & URL import in `AudioAndCasperPanel`.
- [x] Feed separated stems (`Drums`, `Bass`, `Chords`, `Lead`) into the **Casper mixer** via `StemAudioPlayer` alongside the procedural synth.
- [x] **Beat-grid detection** (`estimateTempoFromSamples`) + **pitch-to-fretboard transcription** (`transcribeAudioToExercise`) in `src/audio/songAnalyzer.ts` to auto-chart loaded songs.

**Definition of Done:** Drop a song → playable stems in the mixer + an auto-generated chart on the highway.

---

### Phase 5 — Progression, Campaigns & Social (spec Phase 3)
**Goal:** Retention and multiplayer.

- [x] Curriculum tracks (`src/academy/curriculum.ts` + `AcademyIndex.tsx`): First 60 Seconds, Single-Anchor Pentatonics, Triad Voice Leading, CAGED Chord-Tone Soloing, Modal Colors (10 playable lessons + LocalStorage mastery tracking).
- [ ] User accounts + **LocalStorage/IndexedDB** persistence (calibration profiles, custom exercises, high scores); optional cloud sync. *(Academy mastery persisted in LocalStorage; hardware calibration profiles & cloud accounts pending.)*
- [ ] Custom chart sharing workshop.
- [ ] **WebRTC** 2-player co-op jam / 1v1 riff battle rooms.
- [ ] *(Re-evaluate Option B migration here.)*

---

## 3. Recommended Execution Order & First Action

1. ~~Confirm the architecture decision~~ ✅ **Option B (React migration).**
2. ~~**Phase 0**~~ ✅ Scaffold, schema, presets, audio/DSP modules, React UI, and canvas renderers ported & building cleanly.
3. ~~**Phase 1–4**~~ ✅ YIN DSP + pre-filter chain + tuner HUD, full canvas + 3D neck articulations, Ghost intent/dynamic generator, and MP3/WAV/URL stem separation + auto-transcription implemented and unit-tested.
4. **Next up: Phase 5 (Progression, Campaigns & Social)** — curriculum tracks, LocalStorage/IndexedDB persistence, chart sharing workshop, and WebRTC 2-player rooms (plus browser QA with live USB guitar hardware).

**Proposed first deliverable:** `schema.js` (or an in-file `// ── SCHEMA ──` section) containing the spec-conformant types + adapter + the 4 migrated presets, verified by the smoke test.

---

## 4. Risks & Open Questions

| Risk / Question | Impact | Mitigation |
|---|---|---|
| String-index convention mismatch (spec `1=high e` vs prototype `0=low E`) | Subtle chart bugs | Central mapping table in Phase 0; never mix conventions |
| USB idle-noise lock (e.g. `C#6/1116 Hz`) | False note triggers | Highpass/lowpass chain + clarity gate + 250 ms reset (Phase 1) |
| O(n²) autocorrelation CPU cost at 60 fps | Jank on low-end machines | Subsample + early-exit; `AudioWorklet` as fallback |
| Ghost needs an LLM endpoint but must run offline in MVP | No generation without network | Deterministic fallback generator ships first; LLM hook is optional |
| React migration risk | Rewrite stalls velocity | Faithful per-layer port with shared state + `npm run build` gate each step; keep DSP/schema as standalone modules |
