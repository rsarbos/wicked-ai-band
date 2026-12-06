# Wicked AI Band — App Readiness, Feature Inventory & GTM Plan

> **Purpose:** Complete snapshot of current app readiness, verified working features, prioritized next additions, and the phased Go-To-Market plan to take **Wicked AI Band** from functional browser studio to public launch.

---

## 1. App Readiness Summary

| Stage | Status | Verdict |
|---|---|---|
| **Local Studio Demo / Internal Alpha** | **Ready Now** | Core loop, 3D highway, YIN tuner, Ghost engine, Academy Index, and offline stem demo all run in-browser (`http://127.0.0.1:5173/`). |
| **Hardware-Focused Closed Beta** | **~75% Ready** | Needs live cross-OS USB amp QA (`Mooer SD10i`, `Katana`, `Scarlett`), audio latency offset, pick-onset detection, and guided setup wizard. |
| **Public Launch / Paid Pro Tier** | **~50% Ready** | Needs hosted GPU **HTDemucs** stem worker, server-side **Ghost LLM** proxy, user accounts/cloud sync, post-lesson scorecard, and legal/analytics instrumentation. |

### Subsystem Readiness Scorecard

| Subsystem | Readiness | Evidence / Notes |
|---|---|---|
| **3D Highway, Pre-Viz & Fretboard Radar** | **95% — Beta Ready** | 60 fps DPR canvases, 3D rosewood neck, chrome gems, hit sparks, vibrato ribbons, bend callouts, HOPO/open bars, 2D Neck Radar, Fretboard Radar. |
| **Audio Input & YIN Pitch DSP** | **80% — Alpha Verified** | `70–950 Hz` YIN + 70/1200 Hz filters + alias guard + 250 ms idle reset pass 4 DSP unit tests; **pending live USB hardware QA across Linux/macOS/Windows**. |
| **Backing Track Synth (Casper)** | **90% — Beta Ready** | Style-aware drums/bass/chords/guide lead (`rock_drive`, `funk_pocket`, `blues_shuffle`, `bass_groove`, `ambient_drone`) + Mute/Solo/Volume controls. |
| **Ghost Conversational Engine** | **80% — Beta Ready** | Deterministic intent parser + dynamic chart generator + Web Speech API voice input + optional LLM endpoint hook; **needs server proxy for hosted LLM**. |
| **Academy Index & Progression** | **85% — Beta Ready** | 5 tracks / 10 playable lessons + `localStorage` mastery tracking; **needs post-lesson review modal & cloud sync**. |
| **Song Drop & Stem Separation** | **65% — MVP Demo Ready** | MP3/WAV/OGG drop + URL import + BPM/fretboard auto-transcription + offline 4-band DSP stems work; **needs hosted HTDemucs worker for studio-grade separation**. |
| **Auth, Accounts & Multiplayer** | **10% — Not Started** | No user accounts, cloud profiles, shareable chart URLs, or WebRTC jam rooms yet. |

---

## 2. Current Working Features (Verified in `app/`)

1. **Top Telemetry HUD & Studio Controls (`App.tsx`)**
   - Live `Score`, `Combo / Multiplier` (`1x`–`8x`), `Star Power` meter & `Space` overdrive trigger, and live `Pitch / Vibrato` readout.
   - Collapsible **Studio Guide** and **Academy (N/10)** toggle.
2. **Phrase Pre-Visualization Map (`PreVizMap.tsx`)**
   - Placed above the stage with bar filter pills (`All Bars`, `Bar 1 · Am7` ...), chord headers, wavy vibrato ribbons, bend curves, stepped jumps, live playhead, and click-to-scrub.
3. **Hero Stage: 3D Guitar Neck & Architectural Rails (`HighwayCanvas.tsx`, `StageRails.tsx`)**
   - Left rail: `4/4` metronome + live waveform pulse, vertical segmented signal meter, `Tempo`, `Accuracy %`, `Current Chord`, and active `Technique`.
   - Center 3D rosewood fretboard neck receding into horizon mist with metallic fret wires, inlay dots, 6 strings, chrome-rimmed 3D gems, laser sustain trails, twin vibrato waves, bend arrows (`1/2 bend` / `full bend`), HOPO white caps, open-string bars, and particle hit sparks.
   - Right rail: `Streak`, `Success %`, segmented `Metronome`, and enlarged **2D Neck Radar** (`E A D G B e` frets + active position highlight + articulation glyphs).
4. **Full-Width Bottom Fretboard Radar (`FretboardRadar.tsx`)**
   - `Scale` + `Triad Map` strip across frets `0–15` with toggleable `e B G D A E` gutter, ghosted scale-box dots, glowing active fret badge, and emerald finger ring.
5. **Transport & Practice Modes**
   - Continuous **Play Groove** / **Pause**, **Wait Mode** (freezes on target note with `"Waiting for <Note>"` indicator until played), **Star Power (`Space`)**, **Simulate Hit**, and **Tempo** (`50–140 BPM`).
6. **Academy Index (`curriculum.ts`, `AcademyIndex.tsx`)**
   - 5 tracks (*First 60 Seconds*, *Single-Anchor Pentatonics*, *Triad Voice Leading*, *CAGED Chord-Tone Soloing*, *Modal Colors & Vibrato*), 10 playable lessons, difficulty filter (`All / Beginner / Intermediate / Pro`), Ghost coaching tips, and `localStorage` mastery/score persistence.
7. **Ghost Conversational Band Director (`intentEngine.ts`, `exerciseGenerator.ts`, `GhostConsole.tsx`)**
   - Text + Web Speech API voice input + quick prompt chips.
   - Understands generation requests (*"Ghost, play a bass rhythm in G at 85 BPM"*), stem commands (*"solo drums and bass"*, *"mute lead"*), bar loops (*"loop bars 1 to 2"*), tempo (*"slow down to 65 bpm"*), Wait Mode, Star Power, and silence calibration.
8. **Casper Audio Engine, Tuner & Song Pipeline (`pitchDetector.ts`, `deviceManager.ts`, `songAnalyzer.ts`, `stemPlayer.ts`)**
   - USB/mic device selector (prioritizes `Mooer`), Gain (`1x–5x`), Gate (`2–40%`), Clarity (`0.45–0.90`), 1s silence calibration, Chromatic Tuner (`Note`, `Hz`, `Cents`, `dB`, nearest string `E2–e4`, 250 ms idle reset).
   - Drag-and-drop MP3/WAV/OGG + URL loader with BPM estimation, pitch-to-fretboard auto-transcription, and synchronized 4-stem playback (`Drums`, `Bass`, `Harmony`, `Lead`).

---

## 3. Next Additions (Prioritized Roadmap)

### P0 — Required Before Closed Beta (Guitar Hardware Polish)
1. **Live USB Amp & Mic QA Matrix (`spec.md` §8):** Verify Mooer SD10i (Linux PipeWire), Scarlett/Katana (macOS CoreAudio), and Windows WASAPI across Chrome/Edge/Firefox (`0` idle false locks over 60s; `< 40 ms` Wait Mode advance).
2. **Audio Latency Offset Slider (`0–80 ms`):** Compensate USB buffer + Bluetooth/OS latency so hit-window scoring stays tight on every rig.
3. **Pick-Attack Onset Detector:** Pair YIN pitch with RMS/spectral-flux transient detection so repeated notes at the same fret require a real re-pluck instead of sustaining through.
4. **Guided 3-Step Mic / USB Setup Wizard:** Walk new users through *Select Device → Silence Calibration → Test Open E String* with clear permission recovery if blocked.
5. **Persist Hardware Calibration in `localStorage`:** Remember selected device ID, gain, noise gate, clarity threshold, and latency offset per device.

### P1 — Required Before Public Launch (Conversion & Cloud Quality)
6. **Post-Lesson Scorecard & Adaptive Retry Modal:** End-of-phrase summary showing note accuracy, timing/vibrato feedback, `Retry -10 BPM`, and `Next Lesson →`.
7. **`AudioWorkletProcessor` DSP Offload:** Move YIN + onset analysis off the main thread for rock-solid 60 fps canvas rendering on low-end laptops.
8. **Hosted HTDemucs GPU Worker + Media Cache:** Upgrade from client-side 4-band DSP separation to true ML stem separation (`Drums / Bass / Other / Vocals`) for uploaded songs.
9. **Server-Side Ghost LLM Proxy:** Securely call LLM function-calling endpoints without exposing API keys in client bundles, keeping deterministic fallback for offline/free users.
10. **Privacy Notice & Product Analytics:** Clear mic/audio privacy copy + activation funnel tracking (`landing → audio_connected → first_hit → lesson_complete`).

### P2 — Post-Launch Growth & Pro Differentiation
11. **User Accounts & Cloud Sync:** Cross-device Academy mastery, saved custom Ghost jams, and streaks.
12. **Shareable Exercise / Riff URLs:** Encode `Exercise` JSON or ID in URLs for guitar teachers and YouTube creators.
13. **Polyphonic Chord Detection:** Chromagram / CQT chord recognizer to score rhythm strumming and chord progressions alongside lead lines.
14. **WebRTC 2-Player Co-Op Jam & 1v1 Riff Battle Rooms:** Real-time multiplayer practice sessions.

---

## 4. Target Segments & Positioning

- **Positioning:** *For guitarists tired of static PDF tabs and plastic controllers, Wicked AI Band turns your browser + real guitar into an adaptive AI band and fretboard coach in 10 seconds—zero install required.*

| Segment | Pain Point | Wicked AI Band Hook |
|---|---|---|
| **USB Modeling Amp Owners** *(Mooer SD10i, Boss Katana, Spark, Scarlett)* | Clunky desktop apps; static backing tracks | Native USB audio capture + 70–950 Hz YIN tuner + Wait Mode |
| **Intermediate "Pentatonic Rut" Players** | Stuck in Box 1; struggle with triads, CAGED, modes | Academy Index + Fretboard Radar (scale dots + finger rings) + Ghost jams |
| **Guitar Teachers & Creators** | PDF tabs give zero live feedback to students | Bar looping, stem mute/solo, custom song auto-charting, shareable lessons |

---

## 5. Phased Go-To-Market Rollout & Pricing

1. **Phase A — Hardware Closed Alpha (Weeks 1–3):** Recruit 30–50 USB amp players (`r/Guitar`, Mooer/Katana/Scarlett Discords); complete P0 latency/onset/QA matrix.
2. **Phase B — Creator & Academy Open Beta (Weeks 4–7):** Launch short-form demo clips (*"Ghost, play a bass rhythm in G at 85 BPM"*), partner with 3–5 YouTube instructors for Academy Packs, ship P1 scorecard & setup wizard.
3. **Phase C — Public Launch & Pro Tier (Weeks 8–12):** Product Hunt + Hacker News (*Show HN*);
   - **Free Tier:** Full 3D highway, Wait Mode, Academy Fundamentals + Track 1–2, YIN tuner, deterministic Ghost commands, offline 4-band stem demo.
   - **Pro Tier (\$9–\$12/mo):** Cloud **HTDemucs** stem separation, full **Ghost LLM** composer, unlimited saved charts, full Academy tracks, and **WebRTC** jam rooms.

### Launch-Gate Metrics (Go / No-Go)

| Metric | Target |
|---|---|
| **Audio Connect Success Rate** | ≥ 85% of users clicking *Connect Input* reach live tuner readout |
| **Idle False-Trigger Rate** | 0 false hits over 60 seconds with muted strings across Linux/macOS/Windows |
| **Time to First Note Hit** | < 60 seconds from landing |
| **Lesson Completion Rate** | ≥ 50% of users who start Lesson 1.1 finish all 4 bars |
| **D7 Retention (Beta Cohort)** | ≥ 25% return within 7 days |

---

## 6. Monetization & Cashflow Playbook

See [REVENUE_PLAN.md](./REVENUE_PLAN.md) for the complete 3-wave monetization plan (Wave 1 Founder Pass / Academy Packs / Teacher Licenses → Wave 2 \$12/mo Pro SaaS → Wave 3 Creator Rev-Share & OEM bundles), unit economics, and 90-day revenue checklist.
