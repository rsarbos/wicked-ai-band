# Wicked AI Band — Production Readiness & Feature Roadmap

> **Strategy:** Ship and polish everything that runs **100% client-side at $0 server/GPU cost** first, convert real guitarists through a high-clarity landing page + frictionless Studio workflow, and defer GPU/server-heavy features (**Cloud HTDemucs Stem Separation**, **Riff Transcription Pro**, **Cloud Sync**) to a Coming Soon add-on once demand is validated.

---

## 1. Current App Status (Verified in `app/`)

| Subsystem | Current State | Cost to Run | Notes |
|---|---|---|---|
| **Landing Page Showcase** | **Live** | **$0** | Interactive live 3D Highway preview, Rocksmith+ comparison matrix, zero-cost Ghost AI live demo, Academy overview, and Coming Soon GPU add-on waitlist. |
| **3D Guitar Highway (`HighwayCanvas.tsx`)** | **Beta Ready (95%)** | **$0** | 60 fps DPR canvas, 3D rosewood fretboard, metallic frets, 6 strings, chrome gems, sustain trails, vibrato waves, `bend` arrows, `hopo` caps, `open` bars, particle sparks, Star Power overdrive. |
| **Pre-Viz Map & Fretboard Radar (`PreVizMap.tsx`, `FretboardRadar.tsx`, `StageRails.tsx`)** | **Beta Ready (95%)** | **$0** | Top bar-by-bar timeline with click-to-scrub, 2D Neck Radar, and bottom 0–15 Fretboard Radar with scale-box dots and emerald finger rings. |
| **Audio Input & YIN Pitch DSP (`deviceManager.ts`, `pitchDetector.ts`)** | **Polished Alpha (88%)** | **$0** | USB/mic selector (prioritizes `Mooer`), raw constraints, `70 Hz` HP + `1200 Hz` LP pre-filters, `70–950 Hz` YIN + alias guard + 250 ms idle reset, Chromatic Tuner (`dB`, `cents`, string badge), latency offset (`0–80 ms`), and `localStorage` calibration persistence. |
| **Backing Synth & Local Stem Mixer (`backingSynth.ts`, `stemPlayer.ts`)** | **Beta Ready (90%)** | **$0** | Procedural Web Audio Drums / Bass / Harmony / Guide Lead across 5 styles (`rock_drive`, `funk_pocket`, `blues_shuffle`, `bass_groove`, `ambient_drone`) with Mute/Solo/Vol. Local 4-band DSP MP3 preview works offline as a demo. |
| **Ghost AI Band Director (`intentEngine.ts`, `exerciseGenerator.ts`, `GhostConsole.tsx`)** | **Beta Ready (85%)** | **$0** | Natural-language + Web Speech API voice parser that composes dynamic 4-bar phrases, basslines, progressions, bar loops, tempo adjustments, stem mutes/solos, and silence calibration in-browser. |
| **Academy Curriculum & Scorecard (`curriculum.ts`, `AcademyIndex.tsx`, `LessonScorecardModal.tsx`)** | **Beta Ready (90%)** | **$0** | 5 progressive tracks / 10 playable lessons + `localStorage` mastery + end-of-phrase Scorecard modal (`Retry -10 BPM`, `Next Lesson`). |
| **Guided Onboarding (`OnboardingSystem.tsx`, `onboardingStore.ts`)** | **Beta Ready (90%)** | **$0** | 8-step interactive spotlight tour + Mission 001 (6 open-string recognition check) + contextual hints. |
| **Cloud GPU Stem Separation & Riff Transcription Pro** | **Coming Soon Add-On** | **Requires GPU/API** | Client-side 4-band DSP fallback exists today; neural HTDemucs worker, SHA-256 stem cache, and server-side LLM proxy are intentionally deferred. |

---

## 2. Very Next Task to Tackle (Top Priority)

### ▶ Next Up: **Pick-Attack Onset Detector + Guided 3-Step Hardware Setup Flow**
Before running public user acquisition, eliminate the #1 real-guitar frustration—repeated notes at the same fret triggering without a fresh pick, and first-time users getting stuck on browser mic permissions:

1. **Pick-Attack / Transient Onset Detection (`app/src/audio/pitchDetector.ts` + `App.tsx`)**
   - Compute frame-to-frame RMS delta / high-frequency energy transient alongside YIN pitch.
   - Require a detected pick onset (or brief silence dip) when two consecutive target notes share the same MIDI pitch (`n[i].midi === n[i-1].midi`), so sustaining a held note doesn't falsely score the next note.
   - Add unit tests in `app/tests/dspAndGhost.test.ts` verifying sustained-tone rejection vs. re-plucked transient acceptance.
2. **Guided 3-Step USB / Mic Setup & Permission Recovery (`AudioAndCasperPanel.tsx`)**
   - Step 1: Select USB Amp / Mic (auto-highlighting `Mooer`, `Katana`, `Scarlett`, `Spark`).
   - Step 2: 1-second **Calibrate Silence** with visual room-noise meter.
   - Step 3: Pluck Open Low E (`82.4 Hz`) confirmation check, with clear browser permission recovery instructions if `getUserMedia` is denied.

---

## 3. Pending Tasks — Zero-Upfront-Cost Polish (Pre-Launch Queue)

All items below run 100% in the browser/static bundle and require **$0 recurring infrastructure**:

- [x] **Landing Page Showcase** — Live interactive 3D Highway preview, Rocksmith+ differentiation, interactive Ghost AI prompt demo, and Coming Soon GPU add-on waitlist.
- [x] **Persist Audio DSP Settings (`localStorage`)** — Save selected device ID, Input Gain, Noise Gate %, Clarity threshold, and Latency Offset across reloads.
- [x] **Audio Latency Offset Slider (`0–80 ms`)** — Compensate USB interface / Bluetooth / OS audio buffer lag in the hit-scoring window.
- [x] **Post-Lesson Scorecard Modal** — End-of-phrase accuracy/score breakdown with `Retry -10 BPM`, `Replay`, and `Next Lesson →`.
- [ ] **Pick-Attack Onset Detection** *(Very Next Task — see §2 above)*.
- [ ] **Guided 3-Step Mic / USB Setup & Permission-Denied Recovery** *(Very Next Task — see §2 above)*.
- [ ] **Zero-Server Shareable Riff / Lesson URLs (`#chart=...`)** — Compress `Exercise` + `BackingData` JSON into a URL hash (e.g. `CompressionStream` / base64url) so guitarists and teachers can share custom Ghost grooves with zero backend storage.
- [ ] **`AudioWorkletProcessor` DSP Offload** — Move YIN + onset math off the main `requestAnimationFrame` thread to keep 60 fps canvas rendering smooth on low-power Chromebooks/laptops.
- [ ] **Cross-OS Hardware QA Matrix** — Verify `Mooer SD10i`, `Boss Katana`, `Focusrite Scarlett`, and built-in laptop mics across Chrome/Edge/Firefox on Windows, macOS, and Linux (`0` idle false locks over 60s).
- [ ] **Chord Strumming / Polyphonic Mode (Lightweight Chromagram)** — Detect basic open/barre triads for rhythm guitar strumming lessons alongside single-note lead lines.
- [ ] **Legal & Trust Pages + Lightweight Funnel Analytics** — Dedicated Privacy Notice (confirming local-only audio processing), Terms of Use, and anonymous conversion funnel metrics (`landing → studio → audio_connected → first_hit → lesson_complete`).

---

## 4. Coming Soon Add-Ons (Deferred — Requires Server / GPU Investment)

These features are intentionally held until user demand and early revenue validate infrastructure spend:

1. **Drop-In MP3 / WAV Neural Stem Separation (HTDemucs GPU Add-On)**
   - Deploy an on-demand GPU worker (Modal / RunPod / Replicate) behind `/api/stems` to split user tracks into studio-grade Drums, Bass, Harmony, and Lead/Vocals.
   - Add SHA-256 audio-hash caching in R2/S3 so duplicate tracks cost $0 to re-serve, plus monthly quota enforcement.
2. **AI Riff & Song Auto-Transcription Pro**
   - Upgrade from single-note local estimation (`songAnalyzer.ts`) to multi-instrument beat-grid, chord-progression, and riff-loop transcription on dropped audio.
3. **Server-Side Ghost LLM Composer Proxy (`/api/ghost`)**
   - Wire `resolveGhostIntent()` to a secure server-side Gemini API proxy for richer musical theory coaching, genre-authentic multi-bar compositions, and personalized practice plans without exposing API keys in client code.
4. **Accounts, Cloud Sync & Monetization Backend**
   - User accounts (Google / Magic Link), cloud Academy & calibration sync, Stripe / LemonSqueezy checkout + webhook entitlement verification, and Teacher Studio (`$39/mo`) student assignment dashboards.
5. **WebRTC 2-Player Co-Op Jam & 1v1 Riff Battles**
   - Real-time peer-to-peer jam rooms and synced highway challenges.

---

## 5. Production Readiness Gate (Go-Live Checklist)

| Gate | Target | Status |
|---|---|---|
| Build, TypeScript, Lint & Unit Tests | `0` errors (`npm run build && npm run lint && npm test`) | **Passing** |
| Landing Page + Interactive Highway Preview | Visitors experience live highway + Ghost AI before plugging in | **Complete** |
| Audio Calibration Persistence + Latency Offset | Settings survive refresh; tight USB hit timing | **Complete** |
| Post-Lesson Scorecard | Clear completion loop with `-10 BPM` retry & next lesson | **Complete** |
| Pick-Attack Onset + 3-Step Mic Recovery | Reliable repeated notes + clear mic troubleshooting | **Pending (Next Task)** |
| Cross-OS USB Amp QA (Win / Mac / Linux) | `0` idle false locks in 60s; `< 40 ms` Wait Mode response | **Pending QA** |
| Privacy Notice + Analytics Instrumentation | Local-audio guarantee + funnel visibility | **Pending** |
