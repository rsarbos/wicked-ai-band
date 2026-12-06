# Wicked AI Band — Revenue & Monetization Execution Plan

> **Goal:** Turn Wicked AI Band's zero-install browser guitar studio into cashflow quickly—starting with **\$0-infrastructure digital offers** before scaling into a **>90% margin Pro SaaS** and **Creator Marketplace**.

---

## 1. Core Strategy: Monetize in 3 Waves (Don't Wait for Full SaaS Infra)

Most music apps burn months building billing backends and GPU clusters before testing whether guitarists will pay. Because Wicked AI Band's **3D highway, YIN tuner, Wait Mode, backing synth, and Academy lessons run 100% client-side at \$0 server cost**, you can start collecting revenue immediately while building cloud features.

| Wave | Timeline | What You Sell | Tech Needed Beyond Today | Target Revenue |
|---|---|---|---|---|
| **Wave 1: Pre-SaaS Cashflow** | Days 1–21 | Founder Lifetime Pass, Academy Song/Skill Packs, Teacher Licenses | LemonSqueezy / Stripe Payment Links + license key unlock in `localStorage` | \$2,000–\$6,000 upfront |
| **Wave 2: Pro Subscription** | Weeks 4–8 | **Wicked Pro (\$12/mo or \$99/yr)** for HTDemucs + Ghost LLM + Cloud Sync | Auth + Stripe webhooks + GPU Demucs worker + LLM proxy | \$3,000–\$10,000 MRR |
| **Wave 3: Ecosystem & Scale** | Weeks 9+ | Creator Academy Packs (70/30 rev-share) + USB Amp OEM bundles | Shareable chart URLs + Creator payouts + WebRTC Jam Rooms | \$10,000+ MRR |

---

## 2. Wave 1 — Immediate Cashflow Offers (Weeks 1–3)

### Offer A: Founder's Studio Pass — \$59 One-Time (Capped at 100 Seats)
- **Pitch:** *"Lock in lifetime access to every Wicked AI Band Academy Pack, upcoming HTDemucs cloud song separation (1 year included), and direct calibration support for your USB amp/interface."*
- **Why it converts:** Guitarists routinely spend \$50–\$150 on plugins, tabs, or one lesson pack. A capped 100-seat Founder Pass creates urgency and funds your GPU/LLM hosting before launch.
- **Implementation (~1 day):** Add a LemonSqueezy/Stripe Payment Link button inside the header/Academy + a simple license-key activation dialog stored locally.

### Offer B: Curated Interactive Academy Packs — \$19 to \$39 One-Time
Because every Academy lesson is structured JSON (`Exercise` + `BackingData` in `src/academy/`), packs cost **\$0 to host and \$0 in inference**:
- **Pack 1 (\$24):** *Pentatonic Breakout* — 15 interactive single-anchor & horizontal-connector drills.
- **Pack 2 (\$29):** *CAGED & Triad Soloing Blueprint* — 15 chord-tone tracking drills over real progressions.
- **Pack 3 (\$29):** *Expressive Blues & Modal Phrasing* — Bends, slides, and vibrato drills (Dorian, Mixolydian, Lydian).
- **Bundle (\$59):** All 3 Packs (45 interactive lessons).

### Offer C: Guitar Teacher Studio License — \$39/mo (B2B Early Cashflow)
- **Target:** Independent online/local guitar instructors (10–40 students each).
- **Value Prop:** Instead of sending students static GuitarPro/PDF files, teachers export a custom 4-bar Ghost/Academy drill link, assign it with Wait Mode + Bar Looping, and let students practice with live pitch feedback between weekly lessons.
- **Target:** Just **25 teachers at \$39/mo = \$975/mo recurring** with near-zero support overhead.

---

## 3. Wave 2 — Recurring SaaS Tiers (Weeks 4–8)

Once hosted **HTDemucs** stem separation, the **Ghost LLM proxy**, and **user accounts/sync** are online, shift the primary CTA to **Free → Wicked Pro**.

### Tier Architecture

| Feature | Free (Acquisition Funnel) | Wicked Pro — **\$12/mo** *(or \$99/yr)* | Studio / Jammer — **\$19/mo** *(Phase 5)* |
|---|---|---|---|
| **3D Neck Highway, 2D Radar & YIN Tuner** | Unlimited | Unlimited | Unlimited |
| **Mission 001 + Wait Mode + Synth Backing** | Unlimited | Unlimited | Unlimited |
| **Academy Tracks** | Tracks 1–2 (4 lessons) | **All Tracks + Monthly Drops** | All Tracks + Teacher Exports |
| **Ghost Band Director** | Deterministic commands | **Full LLM Conversational Composer** | Full LLM + Custom Curriculum Builder |
| **Bring-Your-Own-Song Stem Separation** | Client 4-band DSP demo (2/day) | **Cloud HTDemucs Studio Stems (40 songs/mo)** | Cloud HTDemucs (150 songs/mo) |
| **Cloud Profiles & Progress Sync** | Local only | **Cross-device Sync** | Sync + Student Links |
| **WebRTC 2-Player Jam / 1v1 Riff Battles** | — | Join rooms | **Host Unlimited Rooms** |

### Why \$12/mo Hits the Sweet Spot
- Cheaper than **Rocksmith+** (\$19.99/mo), **Fender Play** (\$19.99/mo), or **Ultimate Guitar Pro** + **Moises Pro** combined.
- Covers **both** learning (Academy + Fretboard Radar + Ghost) and backing/stem isolation (Casper) in one browser tab.

---

## 4. Unit Economics & Margin Protection

Because the DSP tuner, 3D Canvas highway, Wait Mode, and Academy playback run on the user's own CPU/Web Audio:
- **Free User COGS:** **~\$0.00/mo** (static CDN hosting only).
- **Pro User COGS (at \$12/mo revenue):**
  - **HTDemucs GPU separation:** ~12–20 sec on an L4/T4 GPU ≈ **\$0.01 per song**. Capping at 40 new separations/month keeps worst-case GPU cost around **\$0.40/user/mo** (and SHA-256 audio-hash caching eliminates duplicate cost on popular songs).
  - **Ghost LLM function-calling:** Compact structured-JSON prompts ≈ **\$0.0005–\$0.0015 per prompt** (200 prompts/mo ≈ **\$0.20/user/mo**).
  - **Auth / DB / Storage:** < **\$0.10/user/mo**.
  - **Target Gross Margin:** **~93%** (\$11.20+ gross profit per Pro subscriber).

---

## 5. Wave 3 — High-Leverage Distribution & Partnerships

1. **YouTube Guitar Educator Rev-Share (70% Creator / 30% Wicked):**
   - Approach 10 mid-sized guitar channels (20k–250k subscribers) who already sell PDF tab packs on Gumroad/Patreon.
   - Turn their signature 10-lick course into a playable **Wicked Academy Pack** in 1 day. They promote it in their video description; you split every \$29 sale or Pro referral 70/30.
2. **USB Amp & Interface Bundle Codes:**
   - Pitch hardware makers/retailers (*Mooer SD10i*, *Positive Grid*, *Boss*, *Focusrite*) on a co-branded *"Plug & Play in 10 Seconds — 60 Days Free Wicked Pro"* insert or setup guide.
3. **High-Intent SEO & Short-Form Loops:**
   - Publish free interactive web pages for high-volume queries (*"Online Guitar Tuner with String Recognition"*, *"A Dorian Backing Track + Fretboard Map"*, *"Interactive CAGED Soloing Trainer"*), each launching straight into the app with a 1-click **Unlock Full Track** upgrade path.

---

## 6. 90-Day Revenue Execution Checklist

- **Days 1–7 (Monetization Hooks in App):**
  - [ ] Add Stripe / LemonSqueezy checkout links for **Founder's Studio Pass (\$59)** and **Academy Bundle**.
  - [ ] Gate Tracks 3–5 behind a clean *"Unlock Full Academy + Pro"* upgrade card (while keeping Mission 001 + Tracks 1–2 100% free).
  - [ ] Add email capture on lesson completion (*"Save your streak & get 5 free Ghost blues/Dorian drills"*).
- **Days 8–21 (First \$1k–\$3k Validation):**
  - [ ] Run Closed Hardware Alpha with 50 USB amp users; ask for Founder Pass conversions after they complete Mission 001 + 1 Academy track.
  - [ ] Outreach to 20 guitar teachers for the **\$39/mo Studio License** pilot.
- **Days 22–60 (Pro Launch):**
  - [ ] Ship hosted **HTDemucs** worker + **Ghost LLM** proxy + **Cloud Sync** (`P1` in `GTM_PLAN.md`).
  - [ ] Convert Free beta users & Founder upgrades into **\$12/mo Wicked Pro**.
- **Days 61–90 (\$5k–\$10k MRR Push):**
  - [ ] Launch first 2 **Creator Academy Packs** (70/30 rev-share) with YouTube guitar partners.
  - [ ] Public launch on Product Hunt & Hacker News (*Show HN*).

### 90-Day Base-Case Target
- `80 Founder Passes @ $59` = **\$4,720** one-time cash
- `250 Pro Subscribers @ $12/mo` = **\$3,000 MRR**
- `25 Guitar Teachers @ $39/mo` = **\$975 MRR**
- `100 Academy Pack Sales (net after creator split)` ≈ **\$1,200**
- **Total 90-Day Run-Rate:** **~\$4,000 MRR + ~\$5,900 upfront pack/founder revenue**
