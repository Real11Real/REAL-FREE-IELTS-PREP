# REAL IELTS — Free Band 9 Training Lab

A free, modern IELTS preparation platform with a dark, motion-graphics interface, automatic marking, mistake highlighting and a team of AI coaches. It is a **static web app**: no server, database or build step is needed. It runs on GitHub Pages or any static host, and even straight from `index.html`.

## What's inside

| Area | Content |
| --- | --- |
| **Accounts** | Register and log in with **Name + User ID**. Progress, streaks, XP, badges and in-progress tests are saved automatically, so you can resume exactly where you left off (mid-essay, mid-mock, even mid-recording). Backup export/import moves progress between devices. |
| **Vocabulary** | **2,138 IELTS words** in 22 topics (Academic Word List + topic vocabulary) with definitions, examples and synonyms, flashcards with spaced repetition (Leitner), pronunciation, 5 quiz types and a searchable word bank. |
| **Writing** | **133 exercises**: 25 Grammar Fix sets, 10 Linking Words sets, 8 Academic Style sets, 30 Task 1 reports (generated line/bar/pie/table charts and process diagrams) and 60 Task 2 essays. The checker detects grammar, spelling, vocabulary, punctuation and task-response problems, highlights them in your text, estimates all four band criteria and gives a prioritised action plan. |
| **Listening** | **116 exercises**: Part 1 form completion, Part 2 talks, Part 3 discussions, Part 4 lectures and dictation drills. Audio uses the browser's built-in voices with different voices per speaker and realistic traps (spelled names, numbers, self-corrections). Mistakes are classified (spelling, plural, word limit, number, blank) with a tip for each. |
| **Reading** | 36 academic passages with matching headings, True/False/Not Given, sentence completion and multiple choice. The evidence for every answer is highlighted after submission. |
| **Speaking** | 100 sets (Part 1 topics, Part 2 cue cards with linked Part 3 questions). The examiner reads questions aloud; answer by microphone (live transcription in Chrome/Edge) or by typing. Fluency, vocabulary, grammar and pace are analysed. |
| **Mock exams** | **50 section mocks for each module** (200 in total) and **30 full-length tests** (Listening → Reading → Writing → Speaking) with timers, automatic grading, band conversion, overall band calculation and a detailed mistake review. |
| **AI coaching staff** | Five specialist coaches (head coach, Listening, Writing, Speaking, Reading & Vocabulary). They read your results, find recurring mistakes, recommend next tasks, build a 7-day study plan from your target band and exam date, and answer strategy questions in chat. |

## Run it

* **Quickest:** open `index.html` in a browser (Chrome, Edge or Safari recommended).
* **Local server:** `python3 -m http.server 8080`, then visit <http://localhost:8080>.
* **GitHub Pages:** in the repository go to *Settings → Pages → Build and deployment*, choose **Deploy from a branch**, select the branch and the `/ (root)` folder, then save. The site will be live at `https://<user>.github.io/<repo>/`.

## Tests

```bash
npm install              # dev data packages only (WordNet, word lists)
npm run validate         # content integrity: counts, answers present in transcripts/passages, grading, analyzer
node tests/e2e.js        # browser end-to-end test of every major flow (needs Playwright + Chromium)
node tests/audio.js      # listening audio & speech recognition with simulated browser speech APIs
```

The end-to-end suite covers registration and login validation, vocabulary, drills, the essay checker, listening (including the no-voice fallback), reading, speaking, mock save/resume, a full test, every results page, the coach, profile, backup export/import, logout, and mobile layouts (no horizontal overflow). It also fails on any JavaScript error.

## Project structure

```
index.html                 entry point (classic scripts, works from file://)
assets/css/style.css       design system (tokens, glass panels, motion, responsive)
assets/js/core/            utilities, storage/accounts, UI kit, motion background, TTS, grading
assets/js/data/            vocabulary (generated), spelling dictionary (generated), writing/listening/reading/speaking/coach content
assets/js/engine/          listening generator, Task 1 charts, content catalogue, writing & speaking analyzers, coach, exam runner, results
assets/js/pages/           landing, auth, shell, dashboard, vocabulary, hubs, mocks, coach, profile
tools/                     vocabulary source list + build script (node tools/build-vocab.js)
tests/                     validation, end-to-end and audio tests
```

Every exercise and exam is built deterministically from its ID (for example `LP-12`, `RM-7`, `FT-3`), so a test is always identical when you resume it or review its results.

## Good to know

* **Scores are automated estimates.** Listening and Reading use standard raw-score-to-band conversion tables. Writing and Speaking bands come from rule-based analysis designed for practice feedback; they are not official IELTS marks.
* **Progress lives in your browser** (localStorage). Clearing site data removes it, so use *Profile → Export backup* and import the file on another device. Name + User ID identify a learner on that device; this is not a password-protected account system.
* **Audio** depends on the voices installed with your browser or operating system. If no English voice is available, listening exercises offer the transcript instead.
* **Microphone input** uses the Web Speech API (Chrome, Edge). Other browsers can type their answers.

## Credits

Vocabulary definitions, examples and synonyms come from [Princeton WordNet](https://wordnet.princeton.edu/) (WordNet 3.x licence). The spelling dictionary is built from SCOWL word lists via `wordlist-english`. Fonts: Unbounded, Inter and JetBrains Mono (Google Fonts).

IELTS is a registered trademark of the British Council, IDP: IELTS Australia and Cambridge University Press & Assessment. This project is an independent practice platform and is not affiliated with or endorsed by them.
