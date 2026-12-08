<div align="center">

<img src="docs/banner.png" alt="DeckDive: dive into your decks" width="100%" />

<br />

**Turn your lecture PowerPoints into a multiplayer quiz race to the bottom of the ocean.**<br />
**When the dive ends, every player leaves with a personal revision sheet.**

<br />

[![CI](https://github.com/Koyorin-oz/Deck-Dive/actions/workflows/ci.yml/badge.svg)](https://github.com/Koyorin-oz/Deck-Dive/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-PGlite_locally-4169E1?logo=postgresql&logoColor=white)
![Tests](https://img.shields.io/badge/tests-Vitest_%2B_Playwright-6E9F18?logo=vitest&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-ffd166)

[Overview](#overview) ·
[How a dive goes](#how-a-dive-goes) ·
[Features](#features) ·
[Architecture](#architecture) ·
[Getting started](#getting-started) ·
[Preview](#preview)

<br />

<img src="docs/demo.gif" alt="A four-player dive: lobby, countdown, two questions, the podium and a revision sheet" width="880" />

<sub>A four-player dive on the sample deck, from the lobby to a revision sheet.</sub>

</div>

## Overview

DeckDive is a real-time quiz game for revising a course with your class.

The host drops up to **5 `.pptx` files**, the app writes questions from the slides, and everyone joins with a 5-letter code or a QR code. Each question is timed. A right answer sinks you deeper, a fast right answer sinks you deeper still, and a wrong one leaves you where you are. The deepest diver wins, and a perfect game lands exactly on the floor of the Challenger Deep, 10,935 m down.

Then comes the part that makes it a study tool: **every player gets their own revision sheet** with what they got wrong, the correction, the slide each question came from, and a mode to replay their mistakes until they stick.

## How a dive goes

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/preview/02-create.png" alt="Create a dive" />
      <p><b>1. Drop your decks.</b> Up to 5 PowerPoint files, read in your browser. Pick 5 to 20 questions and 15, 25 or 40 seconds each.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/preview/03-lobby.png" alt="Lobby" />
      <p><b>2. Invite the class.</b> Share the code, the link or the QR code. No account, up to 40 divers.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/preview/05-reveal.png" alt="Reveal" />
      <p><b>3. Answer fast, sink deep.</b> After each question: the right answer, the correction, the source slide and how the room voted.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/preview/07-revision-sheet.png" alt="Revision sheet" />
      <p><b>4. Revise.</b> Everyone opens their own sheet: mistakes, corrections, sources, and an untimed replay of what they missed.</p>
    </td>
  </tr>
</table>

## Features

| Area | Feature | Details |
|---|---|---|
| **Questions** | Your decks, your questions | Titles, bullet points, tables and speaker notes are read from up to 5 `.pptx` files. |
| | Files stay on your device | Decks are unzipped and parsed in the browser. Only the slide text is sent to write the questions. |
| | AI or offline generation | Any OpenAI-compatible API (Groq by default) writes the questions. Without a key, a built-in generator builds them from the slide text. |
| | Sample deck | A hand-written Machine Learning deck in French and English, to try a dive in one click. |
| **Play** | Live multiplayer | Up to 40 divers per room. Join by code, link or QR code. |
| | Speed scoring | 50 points for a right answer plus up to 50 for speed. The question closes early once everyone has answered. |
| | Live water column | Every diver's sprite sinks through five ocean zones as the scores move. |
| | Podium and rematch | Winner, podium and ranking. "Dive again" reuses the decks with questions the room has not seen. |
| **Revise** | Personal revision sheet | Your pick, the right answer, the correction, the source deck and slide, and the room's success rate. |
| | Replay my mistakes | An untimed practice run on the questions you missed, with shuffled options. |
| | Print or save as PDF | A print stylesheet turns the sheet into a clean handout. |
| | Personal link | Open your sheet on another device with a private link. |
| **Experience** | French and English | Interface in both languages. Questions follow the language of the slides. |
| | Phone friendly | Built to be played on a phone while the host projects the room. |
| | Pixel-art deep sea | Eight hand-drawn creatures, chiptune sound effects with a mute switch, keys `1` to `4`, reduced-motion support. |

### Scoring and depth

```text
points = 50 + round(50 × time left ÷ time allowed)     right answer, 100 at most
points = 0                                             wrong answer or no answer
depth  = total points ÷ (questions × 100) × 10,935 m
```

| Zone | Depth |
|---|---|
| Sunlight | 0 to 200 m |
| Twilight | 200 to 1,000 m |
| Midnight | 1,000 to 4,000 m |
| Abyssal | 4,000 to 6,000 m |
| Hadal | 6,000 to 10,935 m |

## Architecture

A room is a small state machine stored in Postgres. Browsers poll it, and a poll is also what moves it forward.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> lobby
    lobby --> countdown: host starts
    countdown --> question: 4 s
    question --> reveal: time is up, or everyone answered
    reveal --> question: 8 s, next question
    reveal --> finished: 8 s, last question
    finished --> [*]
```

```mermaid
sequenceDiagram
    autonumber
    participant H as Host browser
    participant S as Next.js route handlers
    participant L as LLM API (optional)
    participant D as Postgres
    participant P as Player browsers

    H->>H: Unzip .pptx and extract slide text (fflate)
    H->>S: POST /api/rooms (slide text only)
    S->>L: Write questions in parallel batches
    L-->>S: JSON questions (validated, shuffled)
    Note over S: No key, a timeout or bad output: offline generator
    S->>D: Insert room, question pool, host seat
    S-->>H: Room code + seat token
    P->>S: POST /api/rooms/CODE/join
    S-->>P: Seat token
    H->>S: POST /api/rooms/CODE/start
    loop Every ~1 s, and at each deadline
        P->>S: GET /api/rooms/CODE
        S->>D: Advance the phase if its deadline passed (compare-and-swap)
        S-->>P: Public state (no answer until the reveal)
    end
    P->>S: POST /api/rooms/CODE/answer
    S->>D: Store the first answer, score it against the DB clock
    Note over S,P: Last reveal over: phase = finished
    P->>S: GET /api/rooms/CODE/review
    S-->>P: Personal revision sheet
```

## Engineering notes

**A real-time game with no server timers.** The app is built to run on serverless functions, where no process can hold a room in memory or fire a timeout. The room is a row with a phase and the time that phase started. Every poll checks whether the phase is over and, if so, advances it with a compare-and-swap `UPDATE … WHERE phase = $old AND q_index = $old`. Any number of players can poll at the same instant and exactly one of them moves the game. Clients schedule a poll right at each deadline, so transitions feel immediate.

**One clock.** Deadlines and answer times come from the database's `now()`. Each client measures its offset to that clock on every poll and draws its timer against it, so all screens count down together even when a phone's clock is wrong.

**The answer cannot leak.** The correct option and the explanation are only sent once the question is closed. Scores for the open question stay frozen until the reveal, so the ranking cannot tell you who was right. The revision sheet stays sealed until the dive is finished. These rules live in one pure function, `buildPublicState`, covered by unit tests.

**Decks never leave the browser.** A `.pptx` is a zip of XML. The client unzips only the slide, notes and relationship parts, follows the presentation's slide order, and extracts titles, paragraphs and tables. The server receives plain text under a size cap.

**Bounded AI spend, graceful fallback.** Slide text is trimmed in proportion to a fixed budget and sent in at most four parallel batches. Calls are rate-limited per client and capped per day. If the key is missing, the budget is spent, a call times out or the model returns malformed JSON, the offline generator fills in, so a dive always starts. The prompt tells the model to treat slide text as material and not as instructions.

**Seats without accounts.** Joining returns a random 192-bit token. The server stores only its SHA-256 hash, and the browser sends it in a header and never in a cookie, so a cross-site request cannot act for a player. The personal link to a revision sheet carries the token in the URL fragment, which is never sent to a server.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Route Handlers, Cache Components), React 19, TypeScript |
| Interface | Tailwind CSS 4, shadcn/ui on Base UI, lucide icons, VT323 and Geist fonts, WebAudio sound effects |
| Data | PostgreSQL in production, PGlite (Postgres in WASM) locally, same SQL and migrations |
| Parsing | fflate, for in-browser `.pptx` extraction |
| Questions | Any OpenAI-compatible chat completions API, plus an offline generator |
| Quality | Vitest, a Playwright script that plays whole dives in several browsers, ESLint, GitHub Actions |

## Getting started

Requirements: Node.js 20.9 or later.

```bash
git clone https://github.com/Koyorin-oz/Deck-Dive.git
cd Deck-Dive
npm install
npm run dev
```

Open the address printed in the terminal (port 4747). No setup is needed: the app creates a local database in `.pglite/` on first use and generates questions offline. Click **Try the sample deck** to play straight away.

### AI question generation (optional)

Copy `.env.example` to `.env.local` and set a key. [Groq](https://console.groq.com) has a free tier and is the default provider.

```env
GROQ_API_KEY=your-key

# Or any other OpenAI-compatible provider:
# LLM_API_KEY=your-key
# LLM_BASE_URL=https://api.openai.com/v1
# LLM_MODEL=gpt-4o-mini
```

### Configuration

| Variable | Default | Purpose |
|---|---|---|
| `GROQ_API_KEY` / `LLM_API_KEY` | none | Enables AI-written questions. Without it, the offline generator is used. |
| `LLM_BASE_URL` | `https://api.groq.com/openai/v1` | Base URL of an OpenAI-compatible API. |
| `LLM_MODEL` | `openai/gpt-oss-120b,openai/gpt-oss-20b` | Model, or a comma-separated list where the second is the fallback. |
| `AI_DAILY_LIMIT` | `200` | AI-generated dives per day across all users. Past it, dives use the offline generator. |
| `ROOMS_DAILY_LIMIT` | `3000` | Dives created per day across all users. |
| `DATABASE_URL` | none | Postgres connection string. Leave empty locally to use PGlite. |

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build, then database migrations when `DATABASE_URL` is set |
| `npm test` | Unit tests: engine, question generation, PPTX parsing, AI client |
| `npm run e2e` | Plays a five-player dive and a `.pptx` dive in Chrome against the dev server. `SHOTS=1` refreshes the screenshots. |
| `npm run demo` | Re-records `docs/demo.gif` (needs ffmpeg) |
| `npm run lint` / `npm run typecheck` | Static checks |

## Deployment

DeckDive needs a Node host for Next.js and a Postgres database.

1. Create a Postgres database and set `DATABASE_URL` on the host. On serverless hosts, use the provider's pooled connection string.
2. Set `GROQ_API_KEY` if you want AI-written questions.
3. Build with `npm run build`. The build applies the SQL migrations to the database.

Without `DATABASE_URL`, a production build keeps rooms in the memory of one process, and they are lost when it restarts. That is enough to try a single server started with `npm start`. It does not work on serverless hosting, where each function instance would see different rooms.

## Project structure

<details>
<summary>Open the tree</summary>

```text
├── migrations/               SQL schema (rooms, players, answers, rate limits)
├── scripts/
│   ├── e2e.mts               Plays full multiplayer dives in real browsers, refreshes screenshots
│   ├── demo.mts              Records the README demo
│   └── migrate.mjs           Applies migrations in production
├── src/
│   ├── app/
│   │   ├── page.tsx          Landing: join or create
│   │   ├── new/              Create a dive: decks, settings, diver
│   │   ├── room/[code]/      Lobby, countdown, questions, finale
│   │   │   └── review/       Personal revision sheet
│   │   └── api/rooms/        create · state · join · start · answer · review · rematch
│   ├── components/
│   │   ├── create/           Dropzone, settings, player fields
│   │   ├── game/             Lobby, dive screen, depth gauge, finale
│   │   ├── review/           Revision sheet, question cards, practice mode
│   │   ├── sea/              Pixel sprites and animated backdrop
│   │   └── ui/               shadcn/ui primitives
│   ├── hooks/                Room polling, server clock, profile
│   └── lib/
│       ├── game/             Pure engine: state machine, scoring, review (unit tested)
│       ├── pptx/             In-browser PowerPoint text extraction
│       ├── questions/        AI generator, offline generator, sample deck
│       ├── server/           Postgres store, rate limits, request helpers
│       ├── client/           API client, local storage, sound
│       └── i18n/             French and English messages
└── tests/                    Engine, question generation, PPTX parsing, AI client
```

</details>

## Preview

<table>
  <tr>
    <td width="50%"><img src="docs/preview/01-home.png" alt="Home screen" /><p align="center"><sub>Home</sub></p></td>
    <td width="50%"><img src="docs/preview/04-question.png" alt="A timed question with the live depth gauge" /><p align="center"><sub>A question, and the water column</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/preview/06-finale.png" alt="Finale with the podium" /><p align="center"><sub>The winner</sub></p></td>
    <td width="50%"><img src="docs/preview/11-practice.png" alt="Practice mode" /><p align="center"><sub>Replay my mistakes</sub></p></td>
  </tr>
</table>

### On a phone

<table>
  <tr>
    <td width="33%"><img src="docs/preview/08-mobile-question.png" alt="Question on a phone" /><p align="center"><sub>Question</sub></p></td>
    <td width="33%"><img src="docs/preview/09-mobile-reveal.png" alt="Reveal on a phone" /><p align="center"><sub>Reveal</sub></p></td>
    <td width="33%"><img src="docs/preview/10-mobile-revision.png" alt="Revision sheet on a phone" /><p align="center"><sub>Revision sheet</sub></p></td>
  </tr>
</table>

## Status and roadmap

Working end to end: deck parsing, AI and offline generation, multiplayer rooms, scoring, podium, rematch, revision sheets, practice mode and printing. Rooms and their sheets are kept for 7 days.

Next ideas:

- PDF and Google Slides import
- Free-text answers
- Team mode
- Exporting mistakes to Anki

## Acknowledgements

DeckDive is a tribute to [Krillion](https://krillion.io), a deep-sea trivia game. It keeps the "answer fast, dive deeper" loop and points it at your own course material. The name, code, sprites and artwork are original.

## License

[MIT](LICENSE)

<div align="center">
<br />
<img src="src/app/icon.svg" width="48" alt="DeckDive anglerfish" />
<br />
<sub>Built by <a href="https://github.com/Koyorin-oz">Kxyorin</a></sub>
</div>
