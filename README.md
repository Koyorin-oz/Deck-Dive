<div align="center">

<img src="src/app/icon.svg" width="96" alt="DeckDive anglerfish mascot" />

# DeckDive

**Turn your lecture PowerPoints into a multiplayer quiz race to the bottom of the ocean, then hand every player a personal revision sheet.**

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-PGlite_locally-4169E1?logo=postgresql&logoColor=white)
![Vitest](https://img.shields.io/badge/tests-Vitest_%2B_Playwright-6E9F18?logo=vitest&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-ffd166)

![DeckDive home screen](docs/preview/01-home.png)

</div>

## Overview

DeckDive is a real-time quiz game for revising a course with your class. The host drops up to **5 `.pptx` files**, the app writes questions from the slides, and everyone joins with a 5-letter code or a QR code. Each question has a timer. A right answer sinks you deeper, a fast right answer sinks you deeper still, and a wrong one leaves you where you are. The deepest diver wins, and a perfect game lands exactly on the floor of the Challenger Deep, 10,935 m down.

When the dive ends, **every player gets their own revision sheet**: what they got wrong, the correction, the slide each question came from, and a "replay my mistakes" mode to practise until it sticks.

The idea is a tribute to [Krillion](https://krillion.io), a deep-sea trivia game. DeckDive keeps the "answer fast, dive deeper" loop and points it at your own course material. The name, code, sprites and artwork are original.

## Features

| Feature | Details |
|---|---|
| **Your decks, your questions** | Up to 5 PowerPoint files per dive. Titles, bullet points, tables and speaker notes are read. |
| **Files stay on your device** | `.pptx` files are unzipped and parsed in the browser. Only the slide text is sent to write the questions. |
| **AI or offline generation** | Any OpenAI-compatible API (Groq by default) writes the questions. Without a key, a built-in generator builds them straight from the slide text. |
| **Live multiplayer** | Up to 40 divers per room. Join by code, link or QR code, no account needed. |
| **Speed scoring** | 50 points for a right answer plus up to 50 for speed. The question closes early once everyone has answered. |
| **Live water column** | Every diver's sprite sinks through the sunlight, twilight, midnight, abyssal and hadal zones. |
| **Podium and rematch** | Winner, podium and full ranking. "Dive again" reuses the same decks with questions the room has not seen yet. |
| **Personal revision sheet** | Your pick, the right answer, the correction, the source deck and slide, and how the room did on each question. |
| **Replay my mistakes** | An untimed practice run on the questions you missed, with shuffled options. |
| **Print or save as PDF** | A print stylesheet turns the sheet into a clean paper handout. |
| **Personal link** | Open your sheet on another device with a private link. |
| **French and English** | Interface in both languages. Questions are written in the language of the slides. |
| **Phone friendly** | Built to be played on a phone while the host projects the room. |
| **Pixel-art deep sea** | Hand-drawn sprites, chiptune sound effects (mutable), keyboard shortcuts `1`-`4`, reduced-motion support. |

## How a dive works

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

**A real-time game with no server timers.** The app runs on serverless functions, so there is no process to hold a room in memory or fire a timeout. The room is a row in Postgres with a phase (`lobby → countdown → question → reveal → … → finished`) and the time that phase started. Every poll checks whether the current phase is over and, if so, moves it forward with a compare-and-swap `UPDATE … WHERE phase = $old AND q_index = $old`. Any number of players can poll at the same instant and exactly one of them advances the game. Clients schedule a poll right at each deadline, so transitions feel immediate.

**One clock.** Deadlines and answer times are computed from the database's `now()`. Each client measures its offset to that clock on every poll and draws its timer against it, so all screens count down together even when a phone's clock is wrong.

**The answer cannot leak.** The correct option and the explanation are only sent once the question is closed. Scores for the open question stay frozen until the reveal, so the ranking cannot tell you who was right. The revision sheet endpoint stays sealed until the dive is finished. These rules live in a pure function, `buildPublicState`, and are covered by unit tests.

**Decks never leave the browser.** A `.pptx` is a zip of XML. The client unzips only the slide, notes and relationship parts with `fflate`, follows the presentation's slide order, and extracts titles, paragraphs and tables. The server receives plain text with a size cap, which also keeps request bodies small.

**Bounded AI spend, graceful fallback.** Slide text is trimmed in proportion to a fixed budget and sent in at most four parallel batches. Calls are rate-limited per client and capped per day. If the key is missing, the budget is used up, a call times out or the model returns malformed JSON, the offline generator fills in (cloze sentences, definition matching, "which section", true/false), so a dive always starts. The prompt tells the model to treat slide text as material and not as instructions.

**Seats without accounts.** Joining a room returns a random 192-bit token. The server stores only its SHA-256 hash, and the browser sends it in a header and never in a cookie, so a cross-site request cannot act for a player. The personal link to a revision sheet carries the token in the URL fragment, which is never sent to a server or written to logs.

## Tech stack

- **Framework:** Next.js 16 (App Router, Route Handlers, Cache Components), React 19, TypeScript
- **UI:** Tailwind CSS 4, shadcn/ui on Base UI, lucide icons, VT323 + Geist fonts, WebAudio sound effects
- **Data:** PostgreSQL in production, PGlite (Postgres in WASM) locally with the same SQL and migrations
- **Parsing:** fflate for in-browser `.pptx` extraction
- **Questions:** any OpenAI-compatible chat completions API, plus an offline generator
- **Quality:** Vitest unit tests, a Playwright end-to-end script that plays whole dives with several browsers, ESLint, GitHub Actions CI

## Project structure

```text
├── migrations/               SQL schema (rooms, players, answers, rate limits)
├── scripts/
│   ├── e2e.mts               Plays full multiplayer dives in real browsers, refreshes screenshots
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

## Getting started

Requirements: Node.js 20.9 or later.

```bash
npm install
npm run dev
```

Open the address printed in the terminal (port 4747). No setup is needed: the app creates a local Postgres database in `.pglite/` on first use and generates questions offline. Click **Try the sample deck** to play straight away.

### AI question generation (optional)

Copy `.env.example` to `.env.local` and set a key. [Groq](https://console.groq.com) has a free tier and is the default provider.

```env
GROQ_API_KEY=your-key

# Or any other OpenAI-compatible provider:
# LLM_API_KEY=your-key
# LLM_BASE_URL=https://api.openai.com/v1
# LLM_MODEL=gpt-4o-mini
```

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
| `npm test` | Unit tests |
| `npm run e2e` | Plays a five-player dive and a `.pptx` dive in Chrome against the dev server (`SHOTS=1` refreshes the screenshots) |
| `npm run lint` / `npm run typecheck` | Static checks |

## Preview

### Create a dive from your decks

![Create a dive: drop PowerPoint files, pick the length and your diver](docs/preview/02-create.png)

### Lobby

![Lobby with room code, QR code and divers](docs/preview/03-lobby.png)

### A question, and the water column

![A timed question with the live depth gauge](docs/preview/04-question.png)

### The reveal

![The reveal: right answer, correction, source slide and how the room voted](docs/preview/05-reveal.png)

### The winner

![Finale with the podium and ranking](docs/preview/06-finale.png)

### Everyone's revision sheet

![Personal revision sheet with mistakes, corrections and sources](docs/preview/07-revision-sheet.png)

### Replay my mistakes

![Practice mode on the questions you missed](docs/preview/11-practice.png)

### On a phone

| Question | Reveal | Revision sheet |
|---|---|---|
| ![Question on a phone](docs/preview/08-mobile-question.png) | ![Reveal on a phone](docs/preview/09-mobile-reveal.png) | ![Revision sheet on a phone](docs/preview/10-mobile-revision.png) |

## Status

Working end to end: deck parsing, AI and offline generation, multiplayer rooms, scoring, podium, rematch, revision sheets, practice mode and printing. Rooms and their sheets are kept for 7 days.

Ideas for later: PDF and Google Slides import, free-text answers, team mode, exporting mistakes to Anki.

## License

[MIT](LICENSE)
