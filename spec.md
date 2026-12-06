# WICKED AI BAND — Agent Implementation & Launch Specification

> **Purpose:** This document is a complete technical and product specification designed for an AI coding agent or engineering team to build, test, and launch **Wicked AI Band** (powered by **Ghost** & **Casper**)—a browser-based, real-instrument rhythm highway and conversational AI practice studio.

## 1. Product Identity & Core Value Proposition

* **Product Name:** Wicked AI Band
* **Tagline:** *Ditch the plastic guitar. Jam with an AI band that listens to you.*
* **Core Concept:** A *Guitar Hero* / *Rocksmith* successor running directly in the browser (`Web Audio API` + `HTML5 Canvas / WebGL` + `LLM/Intent Engine`). Players plug in a real electric guitar, acoustic guitar, or USB modeling amp (e.g., Mooer SD10i, Boss Katana, Scarlett interface) or use a microphone.
* **Sub-Systems:**
  * **Ghost (Conversational Band Director):** Natural-language text/voice interface allowing hands-free control over backing grooves, keys, modes, tempo, looping, and exercise generation (e.g., *"Ghost, play a bass rhythm in G"*, *"Give me a slow A Dorian phrase with vibrato bends"*).
  * **Casper (Audio Intelligence & Stem Engine):** Real-time audio capture, noise-floor calibration, pitch/vibrato/onset detection, and multi-stem playback/isolation (`Drums`, `Bass`, `Harmony/Chords`, `Guide Lead`).

## 2. Target Tech Stack (Browser-First, Zero-Install)

* **Frontend Framework:** React (TypeScript) + Tailwind CSS
* **Rendering Engine:** HTML5 `<canvas>` (60fps `requestAnimationFrame` loop) for the Pre-Visualization Phrase Map, 3D Perspective Rhythm Highway, and Synchronized Fretboard Radar
* **Audio & DSP Engine:** Native `Web Audio API` (`AudioContext`, `MediaStreamAudioSourceNode`, `GainNode`, `BiquadFilterNode`, `AnalyserNode`, custom `AudioWorklet` for low-latency YIN pitch & onset detection)
* **Speech & AI Orchestration:**
  * `Web Speech API` (`SpeechRecognition`) for hands-free voice commands to **Ghost**
  * Structured JSON function-calling / prompt parser translating user requests into musical exercise schemas and backing groove parameters
* **State & Persistence:** LocalStorage / IndexedDB for user calibration profiles, custom exercises, and high scores; optional cloud sync for user accounts

## 3. UI Layout & Visual Design Preferences (Reference-Locked)

The application launches directly into a dark-mode studio interface (`#0E1013` / `#16191E` matte charcoal cards with subtle rounded borders) with a collapsible **Landing / Feature Overview Drawer** so first-time visitors can play immediately without friction.

### 3.1 Top Header & HUD Cards

* **Left:** Active Exercise Title (e.g., *A Dorian Melodic Groove*), concise subtitle describing style, bar count, and articulations (*"Santana-inspired Dorian lead · 4 bars · Vibrato sustains & whole-step bends"*).
* **Right — Compact Pill Telemetry Cards:**
  * `Score` card
  * `Combo` card (`0 · 1x` up to `8x`)
  * `Star Power` card with emerald fill bar (`50% Ready`)
  * `Pitch / Vibrato` live readout card (`C4 · +18c`, resetting cleanly to `--` when idle)
* **Chromatic Strobe & Needle Tuner HUD:**
  * Displays detected Note + Octave, exact Frequency (`Hz`), Cents offset (`-50¢` to `+50¢`), nearest standard guitar string badge (`E2`, `A2`, `D3`, `G3`, `B3`, `e4`), and input signal level in `dB`.
  * **Idle Reset Behavior (CRITICAL):** Must display `--` / `IDLE` whenever signal is below noise gate or fails pitch clarity check for `> 250ms` so background noise never freezes on a false high-frequency note.

### 3.2 Layer 1: Phrase Pre-Visualization Map (Top Strip)

* **Header & Bar Filter Pills:**
  * Label: `Phrase Pre-Visualization Map · Click any bar or gem to scrub`
  * Interactive pill buttons directly above the timeline: `All Bars`, `Bar 1 · Am7`, `Bar 2 · D9`, `Bar 3 · Am7`, `Bar 4 · Bm7-E7` (clicking a pill isolates/loops that bar or highlights its region).
* **Timeline Visuals:**
  * Divided into measure columns with faint horizontal pitch staff lines and chord symbol headers (`Bar 1 · Am7`, etc.).
  * **Articulation-Aware Preview:** Notes with expected vibrato render directly on the pre-visualization timeline as **wavy sinusoidal colored ribbons** (`lime green`, `electric blue`, `emerald`), while straight sustains render as flat bars and stepped notes show vertical pitch jumps.
  * Real-time vertical white playhead synced to the highway below.

### 3.3 Layer 2: Clean Perspective 6-String Rhythm Highway (Center Stage)

* **Minimalist Perspective Deck (Preferred Styling):**
  * Dark matte trapezoid deck (`#141619`) with **horizontal measure/beat grid lines** (`M2`, etc.) and **no cluttered vertical string lines**—letting the floating gems, wavy vibrato tails, and slide trails command full visual focus.
  * **Foreground Strikeline Receptors:** 6 horizontal oval ring receptors aligned across the bottom edge, color-coded by string (`Cyan` for `E (6)`, `Lavender` for `A (5)`, `Pink` for `D (4)`, `Gold` for `G (3)`, `Emerald` for `B (2)`, `Sky Blue` for `e (1)`), with crisp string labels centered underneath (`E (6)`, `A (5)`, `D (4)`, `G (3)`, `B (2)`, `e (1)`).
  * **Margin Rule:** Apply an inward horizontal lane inset (`~8%–10%` padding from outer trapezoid edges) so high-fret note gems and sustain tails on outer strings never clip past the highway borders.
* **Note Gem Types & Articulations:**
  1. **Strum Gem:** Perspective oval/pill badge displaying fret number (`5`, `7`); requires a pick/strum onset transient inside the hit window (`±90ms`).
  2. **Sustain Tail + Live Vibrato Waveform:** Thick, glowing wavy ribbon trailing behind sustained notes (e.g., gold wavy trail on `G (3)` or blue wavy trail on `B (2)`). Modulates dynamically with the player's finger vibrato cents oscillation (`±15¢` to `±45¢`).
  3. **Slide & Bend Indicators:** Fret badges with directional cues (e.g., `5/` for upward slide) and curved trajectories that illuminate as live pitch reaches the target note.
  4. **HOPO (Hammer-On / Pull-Off) & Open String Bars:** White-capped gems for legato transitions and full-width bars for open strings (`fret: 0`).
  5. **Star Power Overdrive:** Star-shaped gems that fill the Star Power meter; activating Star Power turns highway accents electric cyan and doubles the score multiplier (`8x`).

### 3.4 Layer 3: Minimalist Synchronized Fretboard Radar (Bottom Strip)

* **Preferred Visual Design (Clean & Distraction-Free):**
  * Sleek horizontal 6-string fretboard grid (`Frets 0–15`) with clean fret markers underneath (`3`, `5`, `7`, `9`, `12`, `15`).
  * **Two-Tier Note Hierarchy:**
    1. **Active Target / Finger Badge:** Bright glowing circular gem on the exact active string and fret, displaying either the **recommended finger number** (`3` in emerald ring) or **fret number** (`5` in gold circle) so the player immediately sees both *where* to press and *which finger* anchors the position.
    2. **Ghosted Scale / Box Context Dots:** Subtle, low-opacity slate-blue dots (`opacity ~0.35–0.65`) marking surrounding scale/chord tones in the active position (e.g., frets `8`, `10`, `12` around the active `9th` fret anchor) without visual clutter.
  * **Optional Left String Gutter:** Keep string labels (`e B G D A E`) compact and cleanly spaced in a dedicated left gutter (`width >= 28px`) or toggleable off for ultra-clean minimal mode.

### 3.5 Transport Bar & Control Docks

* **Primary Transport Row (Directly Below Fretboard):**
  * Prominent pill buttons: `Play Groove` (solid royal blue), `Star Power (Space)` (outlined pill), `Wait Mode` (outlined pill), and a compact `Tempo` slider card (`78 BPM`).
* **Right / Bottom Expandable Studio Docks:**
  1. **Ghost Conversational Console:** Text input + Voice Mic button + quick-action prompt chips to generate exercises, change keys/modes, or loop sections hands-free.
  2. **Casper Stem Mixer:** Independent `Mute`, `Solo`, and `Volume` faders for `Drums`, `Bass`, `Harmony / Chords`, and `Guide Guitar`.
  3. **Audio Interface & Calibration Panel:** Hardware Input Device dropdown (`navigator.mediaDevices.enumerateDevices()`) for USB amps (Mooer SD10i on Linux PipeWire/PulseAudio, macOS CoreAudio, Windows WASAPI) and mics, `Input Gain Boost` (`1.0x`–`5.0x`), `Noise Gate` (`1%`–`40%`), `Pitch Clarity` (`0.40`–`0.90`), and `Calibrate Silence Floor`.

## 4. Audio DSP & Pitch Detection Requirements (Agent Critical Path)

To prevent false triggers on USB audio interfaces (such as locking onto high-frequency idle noise like `C#6 / 1116 Hz`), the agent **must** implement the following pipeline:

1. **Raw Stream Constraints:**
   ```typescript
   const stream = await navigator.mediaDevices.getUserMedia({
     audio: {
       deviceId: selectedDeviceId ? { exact: selectedDeviceId } : undefined,
       echoCancellation: false,
       noiseSuppression: false,
       autoGainControl: false,
       channelCount: 1,
     },
   });
   ```

2. **Pre-Filtering & Gain Stage:**
   * Pass input through a `GainNode` (`inputGainBoost`, default `2.0x` for USB interfaces).
   * Apply a `BiquadFilterNode` (`type = "highpass"`, `frequency = 70 Hz`) to strip low-end room rumble and USB DC hum, and a lowpass filter (`~1200 Hz`) to attenuate upper harmonic hiss.

3. **Pitch Detection (YIN / Normalized Autocorrelation):**
   * Compute RMS energy; if `rms < noiseGateThreshold`, mark frame silent.
   * Run normalized autocorrelation / YIN difference function across lags corresponding to **`70 Hz` – `950 Hz`** (standard guitar fundamental range).
   * Require normalized periodicity clarity `>= clarityThreshold` (default `0.72`).
   * Convert fundamental frequency $f_0$ to continuous MIDI note:
     $$m = 69 + 12 \cdot \log_2\left(\frac{f_0}{440}\right)$$
   * Extract integer `midiNote = Math.round(m)` and `centsOffset = Math.round((m - midiNote) * 100)`.

4. **Silence Timeout & Auto-Reset:**
   * Track `lastValidPitchTimestamp`. If `now - lastValidPitchTimestamp > 250ms`, reset UI tuner readout and active pitch state to `null` (`--`).

5. **Vibrato & Bend Tracking:**
   * Store a rolling 300ms buffer of `centsOffset` while sustaining a matched note.
   * Compute standard deviation / peak-to-peak swing of `centsOffset` to drive the visual sustain tail wave amplitude and award vibrato bonus points.

## 5. Data Schema for Exercises & Ghost Generation

Every exercise—whether built-in or dynamically generated by **Ghost**—must conform to this TypeScript schema:

```typescript
export type NoteArticulation = "strum" | "hopo" | "slide" | "bend" | "open";

export interface HighwayNoteEvent {
  id: string;
  bar: number;                  // 1-indexed measure number
  beat: number;                 // 1.0-indexed beat within measure
  durationBeats: number;        // Length of sustain tail
  string: 1 | 2 | 3 | 4 | 5 | 6;// 1 = High e (1), 6 = Low E (6)
  fret: number;                 // 0 = open string
  finger?: 1 | 2 | 3 | 4;       // Optional recommended fretting finger for Fretboard Radar
  midi: number;                 // Target MIDI pitch
  noteName: string;             // e.g., "A3", "C#4"
  intervalRole?: "R" | "b3" | "3" | "4" | "#4" | "5" | "6" | "b7" | "7";
  articulation: NoteArticulation;
  slideToFret?: number;         // Required if articulation === "slide"
  bendSemitones?: 0.5 | 1 | 2;  // Required if articulation === "bend"
  vibratoExpected?: boolean;
  isStarPower?: boolean;
}

export interface ScaleContextDot {
  string: 1 | 2 | 3 | 4 | 5 | 6;
  fret: number;
  isRoot?: boolean;
}

export interface BackingGrooveConfig {
  key: string;                  // e.g., "G", "A", "C"
  mode: "major_pentatonic" | "minor_pentatonic" | "dorian" | "mixolydian" | "lydian" | "blues";
  style: "bass_groove" | "blues_shuffle" | "funk_pocket" | "rock_drive" | "ambient_drone";
  tempoBpm: number;
  chordProgression: string[];   // e.g., ["Am7", "D9", "Am7", "Bm7-E7"]
}

export interface WickedExerciseSession {
  id: string;
  title: string;
  subtitle: string;
  totalBars: number;
  groove: BackingGrooveConfig;
  scaleContextDots: ScaleContextDot[]; // Ghosted position dots for the Fretboard Radar
  notes: HighwayNoteEvent[];
}
```

## 6. Ghost Conversational Command Parser (Intent Spec)

When the user types or speaks into the **Ghost Console**, parse the prompt (via LLM tool-calling or deterministic fallback parser) into structured actions:

1. **Generate New Musical Phrase / Groove:**
   * *Triggers:* `"play a bass rhythm in G"`, `"give me a Santana A Dorian lick with vibrato"`, `"triad voice leading in C"`, `"funky E9 groove"`.
   * *Action:* Produces a new `WickedExerciseSession` with matching `BackingGrooveConfig` (synthesizing real-time Web Audio bass, drums, and chord stabs) and populates both the **Pre-Visualization Overview**, **Rhythm Highway**, and **Fretboard Radar** (`scaleContextDots` + `finger` hints).
2. **Stem & Mix Control (Casper):**
   * *Triggers:* `"mute lead guitar"`, `"solo drums and bass"`, `"boost bass"`.
   * *Action:* Updates Casper stem channel mute/solo/gain states immediately.
3. **Practice Transport & Mode Control:**
   * *Triggers:* `"turn on wait mode"`, `"loop bars 1 to 2"`, `"slow down to 65 bpm"`, `"calibrate noise floor"`.
   * *Action:* Updates playback state, loop boundaries, BPM, or triggers audio calibration.

## 7. Phased Launch Roadmap for Engineering Agents

* **Phase 1 — Core Studio MVP (Browser Web Audio + Canvas):**
  * Implement raw `getUserMedia` USB interface selector + gain boost + YIN pitch detector (`70–950 Hz`, clarity gate, `250ms` silence reset) + Chromatic Tuner HUD.
  * Render the clean perspective 6-string highway (ring receptors `E (6)`–`e (1)`, inward lane margins, wavy vibrato sustain tails, slide indicators), Phrase Pre-Visualization Map with bar filter pills (`All Bars`, `Bar 1 · Am7`, etc.), and minimalist Fretboard Radar (ghosted scale-box dots + active finger/fret gem).
  * Ship Web Audio procedural backing track synthesizer (`Drums`, `Bass`, `Chords`, `Guide`) + Casper stem mixer + Ghost prompt parser.
* **Phase 2 — Audio File & Stem Separation Pipeline:**
  * Integrate client-side/server-side source separation (Demucs / HTDemucs) so users can drop any MP3/WAV or URL and split it into playable stems.
  * Add beat-grid detection and automatic pitch-to-fretboard chart transcription.
* **Phase 3 — Progression, Campaigns & Social Play:**
  * Add structured curriculum tracks (Single-Anchor Pentatonics, Triad Voice Leading, CAGED Chord-Tone Soloing, Modal Colors).
  * Add user accounts, custom chart sharing workshop, and low-latency WebRTC 2-player co-op jam / 1v1 riff battle rooms.

## 8. Acceptance & QA Checklist Before Launch

* [ ] **Idle Silence Test:** With USB audio interface connected and strings muted, tuner remains in `-- / IDLE` state for 60+ seconds without locking onto stray harmonics.
* [ ] **Linux / macOS / Windows USB Enumeration:** Selecting a USB modeling amp (e.g., Mooer SD10i) applies `echoCancellation: false` and `autoGainControl: false` cleanly.
* [ ] **Visual Style & Bounds Check:** Highway uses clean horizontal measure lines and bottom oval string receptors (`E (6)`–`e (1)`) with inward lane insets; Phrase Pre-Visualization Map renders wavy vibrato ribbons and bar filter pills; Fretboard Radar shows ghosted scale dots plus a glowing active finger/fret badge with fret markers `3, 5, 7, 9, 12, 15`.
* [ ] **Wait Mode Verification:** Highway pauses smoothly at the strikeline on every note and advances within `< 40ms` once the matching guitar pitch is detected.
* [ ] **Ghost End-to-End Prompt:** Typing `"Ghost, play a bass rhythm in G at 85 BPM"` updates the synthesized bassline, drum groove, Pre-Visualization bar map, highway notes, and Fretboard Radar without page reload.