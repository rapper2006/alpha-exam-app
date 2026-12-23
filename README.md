# ALPHA — Mock Test App (powered by SUBHA)

Lightweight, modular Android project (`com.alpha.examapp`) ready for **GitHub Actions APK builds** and **Firebase Spark (Free Plan)**.

## Included Exam Sets (Verified & Zero Repeats Inside Any Set)
- **RRB Group D:** **10 Mock Sets** (100 Qs each: 25 Science, 25 Math, 30 GI, 20 GA · Negative `−1/3` · 90 min)
- **RRB NTPC (UG) CBT 1:** **10 Mock Sets** (100 Qs each: 40 GA, 30 Math, 30 GI · Negative `−1/3` · 90 min)
- **WBPSC Clerkship (Part I):** **3 Mock Sets** (100 Qs each: 30 English, 40 GS, 30 Math · Negative `−0.25` · 90 min)
- **Study Materials:** Catalog of all 8 uploaded notes, charts, and syllabus PDFs.

> **Language Note:** Full UI is localized in **English, Bengali (বাংলা), and Hindi (हिन्दी)** with 1-tap live mid-exam switching. Every question object uses the `{ t: { en, bn, hi } }` trilingual schema. Verified single-language source questions extracted from your uploaded PDFs are populated in their exact original language (`EN` / `HI`) without fake machine-gibberish translations.

## Features Included
- Locked **6-second intro animation** (`ALPHA` / `powered by SUBHA`)
- Email + Password Auth (double email check on Sign Up, red duplicate error, Forgot Password note, plus Offline Mode)
- Exam Hall **Full Screen Mode** with live countdown, permanent per-question timer, Question Palette & **Guess Meter** (`Sure / Guess`)
- All **6 Post-Exam Analytics Modules**: Mistake Reasons, Guess Meter Analysis, Time Trap Alert (Top 5 Slowest & Fastest), Ghost Race, Memory Revision (1/3/7 Days), Target Countdown
- History & Progress Bar Chart filtered by exam
- Tap-to-copy WhatsApp Support (`7501127020`)

## Quick Setup (At the End)
1. **Firebase (Optional Cloud Sync):** Open `app/src/main/assets/www/firebaseConfig.js`, paste your Firebase Spark Web App keys, and set `ENABLE_FIREBASE: true`.
2. **GitHub Actions APK Build:**
   - Upload this project to a GitHub repository (`main` branch).
   - Open **Actions → Build Debug APK** (runs automatically on push or via *Run workflow*).
   - Download **`app-debug.apk`** from the workflow Artifacts!
3. **Instant Browser Preview:** Open `app/src/main/assets/www/index.html` in any browser to test immediately.
