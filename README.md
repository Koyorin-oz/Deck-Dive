<div align="center">

<img src="docs/banner.png" alt="DeckDive: dive into your decks" width="100%" />

<br />

**Turn your lecture PowerPoints into a typed-answer quiz race to the bottom of the ocean, solo or with your class.**<br />
**When the dive ends, every player leaves with a personal revision sheet.**

**[Play DeckDive](https://deck-dive.vercel.app)**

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
[Lantern Party](#lantern-party) ·
[Daily Dive](#daily-dive) ·
[Features](#features) ·
[Architecture](#architecture) ·
[Getting started](#getting-started) ·
[Preview](#preview)

<br />

<img src="docs/demo.gif" alt="A four-player dive: starter pack, lobby, a typed question, a multiple-choice question, the ranking and a revision sheet" width="880" />

<sub>A four-player dive on a starter pack: a typed answer with a typo, a hard multiple-choice question, the ranking and a revision sheet.</sub>

</div>

## Overview

DeckDive is a real-time quiz game for revising a course, alone or with your class.

The host drops up to **5 `.pptx` files**, or picks a built-in **starter pack** when there is no deck at hand. The app writes questions from the slides, and everyone joins with a 5-letter code or a QR code. A solo dive starts in one click, with the same game.

**Most answers are typed, not picked.** Spelling slips, missing accents and capitals are forgiven, and an answer given in English on a French course (or the other way round) counts. You get three tries and a hint. Only the hardest questions, the ones whose answer is a sentence, switch to multiple choice.

Each question is timed. A right answer sinks you deeper, a fast right answer sinks you deeper still, and a wrong one leaves you where you are. The deepest diver wins, and a perfect game lands exactly on the floor of the Challenger Deep, 10,935 m down.

There is a second way to play the same questions: the **Lantern Party**, an elimination mode where one lantern goes round the room and the last diver afloat wins. Rooms have a chat, and a host can list a room as public so anyone can walk in.

Then comes the part that makes it a study tool: **every player gets their own revision sheet** with what they got wrong, the correction, the slide each question came from, and a mode to replay their mistakes until they stick.

## How a dive goes

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/preview/02-create.png" alt="Create a dive" />
      <p><b>1. Drop your decks, or grab a starter.</b> Up to 5 PowerPoint files, read in your browser, or ready-made packs. Pick 5 to 20 questions and 15, 25 or 40 seconds each.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/preview/03-lobby.png" alt="Lobby" />
      <p><b>2. Invite the class, or dive solo.</b> Share the code, the link or the QR code. Players join with no account, up to 40 divers. "Play solo" skips the waiting room.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/preview/05-reveal.png" alt="Reveal" />
      <p><b>3. Type fast, sink deep.</b> After each question: the expected answer, whether yours was counted, the correction, the source and what the room tried.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/preview/07-revision-sheet.png" alt="Revision sheet" />
      <p><b>4. Revise.</b> Everyone opens their own sheet: mistakes, corrections, sources, and an untimed replay of what they missed.</p>
    </td>
  </tr>
</table>

## Lantern Party

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/preview/17-party-question.png" alt="A Lantern Party question: the holder types, the others watch" />
      <p><b>One lantern, one diver on the spot.</b> Only the diver holding the lantern may answer. A right answer passes it to the next diver, with a new question. The room reads what the holder types as they type it.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/preview/18-party-pop.png" alt="The lantern went out: a life lost, and the answer" />
      <p><b>A fuse nobody sees.</b> The lantern burns for about the time the host chose, a little less or a little more. When it goes out, its holder loses a life and the room sees the answer. It flickers in its last seconds.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/preview/15-party-lobby.png" alt="The multiplayer page: who you are, join by code, public rooms" />
      <p><b>Public rooms.</b> The multiplayer page lists the rooms whose host ticked "public room". Walk into one, type a code, or host your own.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/preview/20-party-win.png" alt="The last diver afloat wins" />
      <p><b>Last one afloat.</b> Out of lives, out of the party. Everyone still leaves with a revision sheet: every question the lantern stopped on, who it was put to and the answer.</p>
    </td>
  </tr>
</table>

| Rule | Detail |
|---|---|
| Divers | 2 to 12, with 1, 2 or 3 lives each |
| Fuse | Hidden. 70 % to 130 % of the time the host chose (15, 25 or 40 s), drawn again for each lantern |
| Right answer | The lantern moves to the next diver afloat, with a new question |
| Wrong typed answer | Try again as often as the fuse allows, with a hint that grows |
| Wrong pick, or "another question" | A new question for the same diver, and 4 s of fuse gone |
| A pass on a dying fuse | The lantern is saved for 6 s so its new holder can read. Each save is 0.8 s shorter than the last, down to 2.5 s, so no room keeps a lantern alight for ever |
| A holder who left | The lantern goes out on them at once |

## Daily Dive

One dive a day, the same for everyone, with no deck needed: 7 international general-knowledge prompts, with no country dominating, such as "name a country the Danube flows through". Every prompt has many right answers, and **the rarer your answer, the deeper you sink**.

| Answer | Points | Square |
|---|---|---|
| Surface (the obvious one) | 10 | 🟦 |
| Reef | 30 | 🟩 |
| Twilight | 60 | 🟨 |
| Abyss | 85 | 🟧 |
| Gem (the rarest one of each prompt) | 100 | 💎 |
| Miss | 0 | ⬛ |

The set changes at midnight, Paris time. The AI writes it the evening before (a Vercel Cron job at 21:00 UTC), and a hand-written bank of prompts fills in when no AI key is set or a reply fails validation. At the end you see how you compare with the other divers of the day, your streak, and a spoiler-free result to share:

```
DeckDive #12 🦑 -6 820 m
💎🟦🟨🟧🟩⬛🟦
```

## Why was I wrong?

A miss in the Daily Dive or on a starter pack (and its rematches) comes with its reason. Questions drawn from an uploaded PowerPoint are not explained: no **Why?** button, and the endpoint answers `403 explain_unavailable`. Every wrong try is kept, the three tries of a typed question or the option picked, and each one gets a short explanation:

- **At the reveal**, a small **Why?** button under the answer when you missed. The explanation stays on screen until the next question starts. In a Lantern Party it shows when the lantern went out on you after a wrong answer.
- **On the revision sheet**, a **Why was I wrong?** block under each question you missed lists every wrong answer you gave, each with its explanation. It loads when you open it.
- **At the end of a Daily Dive**, the prompts you missed, with the same button.

For "Name a US state capital with a population over 500,000" answered "washington": *Washington D.C. is the federal capital, not a state capital; the capital of the state of Washington is Olympia.*

- `POST /api/rooms/CODE/explain` with `{ index, lang }` and the seat token answers only about your own wrong answers, and only once that question has been revealed: at its reveal, during any later question of a classic dive, or once the game is over. A party deals its questions again in a loop and skips the reveal after a wrong pick, so there it waits for the reveal of that very question or the end. Cross-site requests are refused and calls are rate-limited per address.
- With an AI key, one call per question covers all your wrong answers, on the cheaper of the configured models (the second one of `LLM_MODEL`, `openai/gpt-oss-20b` by default), with at most 700 tokens and 8 seconds. It is grounded on the question, its accepted answers or options, its correction and its source. The reply is strict JSON checked with zod: one explanation of at most 220 characters per answer, in French or English.
- What a player typed is sent as data between `<answer>` tags, cleaned of control characters and tag brackets and cut to 80 characters, and the model is told to ignore any instruction inside it.
- Explanations are cached in the `explanations` table under a SHA-256 of the question, the normalized answer and the language, so a wrong answer is explained once for everyone and asking again costs nothing.
- When the model thinks an answer is in fact right ("Atlanta" above), the player reads "Your answer might be right: we flagged it for review." The score does not change. Flagged answers wait in the same table: `select prompt, attempt, text, created_at from explanations where might_be_right order by created_at desc;`
- Without a key, past the daily cap, or when the call fails, times out or returns malformed JSON, the explanation is built from the answer key: "You picked X; the right answer was Y." for a pick, "Almost: check the spelling; the expected answer was Y." when the matcher found a typed answer close, and otherwise "X is not one of the expected answers (Y, …)." followed by the correction.
- Explanations are free for everyone and count toward no plan. Model calls have caps of their own: 120 an hour per address, and `EXPLAIN_DAILY_LIMIT` (2,000 by default) a day across all users.

## Owner dashboard

`/admin` is the site owner's view, open only to the accounts listed in `ADMIN_EMAILS`; anyone else gets a 404, and the account page shows a **Dashboard** link to the owner. It refreshes every 15 seconds and shows:

- Counts: accounts, accounts online in the last minute, Pro, sign-ups in the last 24 hours, divers in a room right now (guests included) and live rooms.
- Every account: name, email, plan, sign-in methods, last IP address with the approximate city and country from Vercel's headers, last seen, sign-up date and dives in the last 7 days. Searchable, and filterable to online or Pro.
- The rooms being played: code, kind, phase, decks, who opened it and the nicknames of the divers connected.

Only signed-in accounts have an IP on record: their last address is written when they load a page or poll their inbox, at most every ten minutes unless it changes, and goes away with the account. Guests are never recorded. The privacy policy says so.

## Accounts and Pro

Players never need an account: joining a room by code, link or QR code stays open to anyone. Opening a dive takes one, so the daily upload count follows a person rather than a browser.

Signing in is passwordless: a one-time link sent by email (valid 15 minutes), Google, or Microsoft (work, school and personal accounts). The first sign-in opens the account. Sessions last 30 days in an `httpOnly` cookie, and only SHA-256 hashes of session and link secrets are stored.

| | Free | Pro ($3.99 a month) |
|---|---|---|
| PowerPoints uploaded per day | 7 | Unlimited |
| Starter pack dives | Unlimited | Unlimited |
| Decks per dive | 5 | 10 |
| Questions per dive | up to 20 | up to 30 |
| Daily Dive archive | Today only | Every past day |

The Free count is per deck file, not per dive: a dive on 3 decks uses 3 of the 7, in a classic room or a Lantern Party alike. A dive that would go past what is left is refused with `quota_reached`, along with the number of uploads left, and the create page says how many remain ("4 PowerPoints left today"). Starter packs, rematches ("Dive again" reuses the decks already uploaded), the Daily Dive and joining someone else's room never count. Each room keeps the number of files uploaded to open it (`rooms.deck_count`), and the day turns at midnight in Paris, like the Daily Dive.

Pro also has a fair-use cap of 6 AI-written dives a day (dives on uploaded decks whose questions came from the model), never shown as a limit: past it, that account's dives use the offline generator. Payment, invoices and cancellation go through Stripe Checkout and the Stripe customer portal. A webhook keeps the plan in step with the subscription, with a day of grace after each paid period.

**Without any sign-in method the site keeps the old open behaviour.** When none of Resend, Google and Microsoft is configured on a production deployment, anyone may open a dive with the Free sizes and no daily count, so a fresh deployment is never locked. On a local copy the email method is always on: no email is sent, the sign-in page shows a button that opens the link, and the server log prints it.

| Variable | Default | Purpose |
|---|---|---|
| `RESEND_API_KEY` | none | Sends sign-in emails through [Resend](https://resend.com). |
| `EMAIL_FROM` | `DeckDive <onboarding@resend.dev>` | Sender address, for instance `DeckDive <login@deck-dive.com>`. Its domain must be verified in Resend: the default sender only delivers to your own Resend address. |
| `EMAILS_DAILY_LIMIT` | `100` | Sign-in emails per day across all users, to stay under the Resend quota (100 a day on the free plan). |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | none | Google sign-in. Create an OAuth client of type "Web application" in Google Cloud and register the redirect URI `https://<site>/api/auth/google/callback`. |
| `MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET` | none | Microsoft sign-in ("Continue with Microsoft"). The button stays hidden until both are set. See [Microsoft sign-in](#microsoft-sign-in). |
| `STRIPE_SECRET_KEY` | none | Stripe API key (`sk_live_…` or `sk_test_…`). |
| `STRIPE_PRICE_ID` | none | A recurring monthly price of $3.99 (`price_…`). |
| `STRIPE_WEBHOOK_SECRET` | none | Signing secret (`whsec_…`) of a webhook endpoint at `https://<site>/api/billing/webhook` listening to `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated` and `customer.subscription.deleted`. |

Pro is offered only when all three Stripe variables are set. Also turn on the customer portal in the Stripe dashboard (**Settings → Billing → Customer portal**), with cancellation allowed: the "Manage my subscription" button opens it.

Both OAuth providers start on the site's own address (`SITE_URL`, or the Vercel production domain), where their callback is registered, so the state, PKCE verifier and return path cookies (10 minutes) sit on the address the provider comes back to. That first redirect happens at most once (`hop=1`): when the configured address itself redirects elsewhere, as `deck-dive.com` does to `www.deck-dive.com`, the sign-in carries on instead of looping. Starting a sign-in is rate-limited per caller.

### Microsoft sign-in

Microsoft sign-in goes through Microsoft Entra ID on the `common` endpoint, so work, school and personal Microsoft accounts all work. To set it up:

1. In the [Azure portal](https://portal.azure.com), open **Microsoft Entra ID → App registrations → New registration**.
2. Under **Supported account types**, pick **Accounts in any organizational directory and personal Microsoft accounts**.
3. Under **Redirect URI**, pick the **Web** platform and enter `https://www.deck-dive.com/api/auth/microsoft/callback` (or `https://<site>/api/auth/microsoft/callback` on another host). A local copy needs `http://localhost:<port>/api/auth/microsoft/callback` as well.
4. Copy the **Application (client) ID** into `MICROSOFT_CLIENT_ID`.
5. In **Certificates & secrets → New client secret**, create a secret and copy its **Value** (not its ID) into `MICROSOFT_CLIENT_SECRET`. Secrets expire: note the date and renew it before then.
6. Optional but recommended: in **Token configuration → Add optional claim → ID**, add `email` and `xms_edov`. Without `xms_edov`, work and school accounts cannot sign in with Microsoft; personal accounts still can.

A Microsoft account is found by its object id (`oid`, or `sub` when the token has none). On its first sign-in, the address comes from the `email` claim, or from `preferred_username` when that looks like an address. Anyone can put any address on a work Microsoft account, so the address counts as verified only for a personal account (tenant `9188040d-6c67-4c5b-b112-36a304b66dad`: Outlook, Hotmail, Live) or when the ID token says `xms_edov: true` for its `email` claim (the organisation owns the address's domain). A verified address joins the DeckDive account that has it, or opens one. An unverified address does neither, even when it is free: an account opened on someone else's address would be shared with them the day they sign in by email. The person is asked to sign in with their email instead. The decision is one pure function, `microsoftLink`, covered by unit tests.

### Friends

Signed-in divers can add each other and play together:

- **A friend code instead of an email.** Every account gets a short public code such as `DS9E-PJG7`, shown on `/friends` with a copy button and a share link (`/friends?add=CODE`) that fills the code in for whoever opens it. Friends never see each other's address.
- **Requests.** Sending a request by code, accepting, declining, cancelling, removing and blocking. Asking someone who already asked you makes you friends at once. Someone who blocked you looks like a code that does not exist.
- **Presence.** A friend is shown online when one of their pages asked the server for news in the last 60 seconds.
- **Invites.** "Invite friends" in any waiting room, classic or Lantern Party, lists your friends with the online ones first. The invite pops up as a toast with a **Join** button, and is listed on `/friends` and on the multiplayer page while the room still waits for divers (30 minutes at most).
- **Messages.** One conversation per friend, only between friends who accepted each other, up to 500 characters per message.
- **One poll.** Like the rooms, it all runs on polling: every signed-in page asks for unread messages, requests and invites every 8 seconds while it is in view, and an open conversation asks for new messages every 3 seconds. An unread badge sits on the account chip.

Every write checks the origin, the account, the input (zod, with invisible characters removed) and a rate limit per account.

## Features

| Area | Feature | Details |
|---|---|---|
| **Questions** | Your decks, your questions | Titles, bullet points, tables and speaker notes are read from up to 5 `.pptx` files. |
| | Files stay on your device | Decks are unzipped and parsed in the browser. Only the slide text is sent to write the questions. |
| | AI or offline generation | Any OpenAI-compatible API (Groq by default) writes the questions. Without a key, a built-in generator builds them from the slide text. |
| | Starter packs | Five hand-written packs in French and English (Machine Learning, Networking, Databases, Algorithms, Ocean trivia), to play with no PowerPoint. Pick one or mix up to five. |
| **Answers** | Typed by default | About three questions in four are answered by typing a term, a name or a number. |
| | Typo-tolerant grading | Case, accents, punctuation and articles are ignored, and a few typos are forgiven, more of them in longer answers. A different number, another acronym or the opposite word ("supervised" for "unsupervised") is still wrong. |
| | Either language counts | Each question accepts synonyms, short forms and the translation: `overfitting` is right on a French course that expects `surapprentissage`. |
| | Three tries and a hint | A miss tells you if you are close, shows the shape of the answer (`r•••••••`) and lets you try again. Skip when you are stuck. |
| | Multiple choice for the hard ones | Questions whose answer is a sentence or a piece of reasoning keep four options. |
| **Play** | Solo or multiplayer | The same game either way: timer, depth, ranking, rematch and revision sheet. Solo starts without a waiting room. |
| | Live multiplayer | Up to 40 divers per room. Join by code, link or QR code. |
| | Speed scoring | 50 points for a right answer plus up to 50 for speed. The question closes early once everyone has answered. |
| | Speed tiers | A right answer is named after how fast it came: Drifter, Swimmer, Hunter or Abyssal. A miss is "Off course", a timeout "Nothing landed". |
| | Live depth ruler | Every diver's sprite sinks along the ruler on the edge of the screen, through five ocean zones, as the scores move. |
| | Lantern Party | An elimination mode on the same questions: lives, a hidden fuse, a lantern passed from diver to diver. See [Lantern Party](#lantern-party). |
| | Public rooms | A host can list a room on the multiplayer page until it starts. Rooms with nobody in them drop off the list. |
| | Chat | Every waiting room and every party has a chat, with a line when someone comes in. |
| | Ranking and rematch | Winner, score, depth and ranking. "Dive again" reuses the decks with questions the room has not seen. |
| **Revise** | Personal revision sheet | What you typed or picked, the right answer and every accepted form, the correction, the source deck and slide, and the room's success rate. |
| | Why was I wrong? | Each wrong answer of the Daily Dive and the starter packs explained, at the reveal and on the sheet. See [Why was I wrong?](#why-was-i-wrong). |
| | Replay my mistakes | An untimed practice run on the questions you missed, typed again with the same tolerance. |
| | Print or save as PDF | A print stylesheet turns the sheet into a clean handout. |
| | Personal link | Open your sheet on another device with a private link. |
| **Experience** | French and English | Interface in both languages. Questions follow the language of the slides. |
| | Phone friendly | Built to be played on a phone while the host projects the room. |
| | Pixel-art deep sea | A sky, a boat and a sea that darkens as you sink, seen through scan lines. Eight hand-drawn creatures, chiptune sound effects with a mute switch, keys `1` to `4`, reduced-motion support. |

### Scoring and depth

```text
points = 50 + round(50 × time left ÷ time allowed)     right answer, 100 at most
points = 0                                             wrong answer, skip or no answer
depth  = total points ÷ (questions × 100) × 10,935 m
```

On a typed question the clock keeps running between tries: a right answer on the second try scores for the time it took to get there.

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

A Lantern Party runs on the same phases. `question` has no deadline of its own: it ends when the hidden fuse is out, and each right answer swaps in the next question and the next holder. `reveal` is the five seconds the room looks at a lantern that went out, and the party is `finished` when one diver is left.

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
    S->>D: Judge the typed answer or the pick, score it against the DB clock
    S-->>P: Verdict (right, close or wrong), and a hint after a miss
    Note over S,P: Last reveal over: phase = finished
    P->>S: GET /api/rooms/CODE/review
    S-->>P: Personal revision sheet
```

## Engineering notes

**A real-time game with no server timers.** The app is built to run on serverless functions, where no process can hold a room in memory or fire a timeout. The room is a row with a phase and the time that phase started. Every poll checks whether the phase is over and, if so, advances it with a compare-and-swap `UPDATE … WHERE phase = $old AND q_index = $old`. Any number of players can poll at the same instant and exactly one of them moves the game. Clients schedule a poll right at each deadline, so transitions feel immediate.

**One lantern, moved once.** In a Lantern Party the lives, the holder and the fuse are one JSON document on the room row. Passing the lantern is a single `UPDATE … SET q_index = q_index + 1, party = $next WHERE q_index = $old`: an answer that arrives as the lantern goes out, or twice, finds the index already moved and changes nothing. The fuse's deadline never leaves the server. Clients only learn that the lantern is flickering, four seconds before the end.

**One clock.** Deadlines and answer times come from the database's `now()`. Each client measures its offset to that clock on every poll and draws its timer against it, so all screens count down together even when a phone's clock is wrong.

**The answer cannot leak.** The correct option, the accepted answers and the explanation are only sent once the question is closed. Typed answers are judged on the server, and what other players typed is shown at the reveal, never before. Scores for the open question stay frozen until the reveal, so the ranking cannot tell you who was right. The revision sheet stays sealed until the dive is finished. These rules live in one pure function, `buildPublicState`, covered by unit tests.

**Grading what people type.** A typed answer is compared with every accepted form of the expected one after both are reduced to bare letters and digits: no case, accents, punctuation, articles or spaces. A Damerau-Levenshtein distance then allows 0 to 3 typos depending on length, with a swap of two neighbouring letters counted once. Three guards keep tolerance from turning into wrong answers: numbers are compared as numbers (`32 bits` is `32`, `33` is not), acronyms and the digits inside a name must match exactly (`UDP` is not `TCP`, `IPv6` is not `IPv4`), and a negation or an opposite prefix is never read as a typo (`non supervisé`, `underfitting`). An answer that falls just short is reported as "close" and can be retried. The matcher is one pure module shared by the server and the practice mode, with its own test suite.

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
| Questions | Any OpenAI-compatible chat completions API, an offline generator, hand-written starter packs |
| Quality | Vitest, a Playwright script that plays whole dives in several browsers, ESLint, GitHub Actions |

## Getting started

Requirements: Node.js 20.9 or later.

```bash
git clone https://github.com/Koyorin-oz/Deck-Dive.git
cd Deck-Dive
npm install
npm run dev
```

Open the address printed in the terminal (port 4747). No setup is needed: the app creates a local database in `.pglite/` on first use and generates questions offline. To play straight away, open **Starters** on the create page, pick a pack and press **Play solo**.

### AI question generation (optional)

Copy `.env.example` to `.env.local` and set a key. [Groq](https://console.groq.com/keys) has a free tier and is the default provider: create a key there and nothing else needs to be configured. That is Groq with a "q", the inference provider, not the Grok chatbot.

The key is optional. Without one, starter packs play as they are and decks go through the offline generator.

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
| `EXPLAIN_DAILY_LIMIT` | `2000` | Model calls per day for "Why was I wrong?" across all users. Past it, explanations come from the answer key. |
| `ROOMS_DAILY_LIMIT` | `3000` | Dives created per day across all users. |
| `ADMIN_EMAILS` | none | Comma-separated emails that may open the `/admin` dashboard. Without it, nobody can. |
| `DATABASE_URL` | none | Postgres connection string. Leave empty locally to use PGlite. |
| `CRON_SECRET` | none | Lets the Vercel Cron job write tomorrow's Daily Dive ahead of time. Without it, the first diver of the day triggers the writing. |
| `SITE_URL` | Vercel production domain | Public address used in link previews and in sign-in links. |
| `RESEND_API_KEY`, `EMAIL_FROM`, `EMAILS_DAILY_LIMIT` | none, Resend's test sender, `100` | Email sign-in. See [Accounts and Pro](#accounts-and-pro). |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | none | Google sign-in. |
| `MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET` | none | Microsoft sign-in. See [Microsoft sign-in](#microsoft-sign-in). |
| `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` | none | Selling Pro. |

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build, then database migrations when `DATABASE_URL` is set |
| `npm test` | Unit tests: engine, Lantern Party, answer matching, question generation, starter packs, PPTX parsing, AI client, accounts and billing, friends, wrong-answer explanations |
| `npm run e2e` | Plays a five-player dive, a `.pptx` dive, a solo dive, a three-player Lantern Party, two friends (a request, an invite joined from a toast, messages), a Free account running out of PowerPoints for the day, and missed questions explained at the reveal, on the sheet and after a Daily Dive, in Chrome against the dev server. `ONLY=starters`, `pptx`, `solo`, `party`, `friends`, `quota` or `explain` plays one of them. `SHOTS=1` refreshes the screenshots, `VIDEO_DIR=folder` records every browser. When the server has an AI key, the `.pptx` dive plays questions written by the model. |
| `npm run demo` | Re-records `docs/demo.gif` (needs ffmpeg) |
| `npm run lint` / `npm run typecheck` | Static checks |

## Deployment

DeckDive needs two things: a host that runs Next.js and a Postgres database. The AI key is optional.

| Variable | Needed | Where it comes from |
|---|---|---|
| `DATABASE_URL` | Yes | Any Postgres. On serverless hosts, use the provider's pooled connection string. |
| `DATABASE_URL_UNPOOLED` | No | A direct connection for the migrations, when `DATABASE_URL` goes through a pooler. |
| `GROQ_API_KEY` | No | [console.groq.com/keys](https://console.groq.com/keys). Without it, questions are built offline. |
| `SITE_URL` | No | Public address used in link previews and sign-in links. On Vercel it defaults to the project's production domain. |
| `RESEND_API_KEY` | For accounts | [resend.com/api-keys](https://resend.com/api-keys). Turns on email sign-in, and with it accounts and the daily count. |
| `EMAIL_FROM` | With Resend | A sender on a domain verified in Resend (**Domains**), for instance `DeckDive <login@deck-dive.com>`. |
| `EMAILS_DAILY_LIMIT` | No | Daily cap on sign-in emails, `100` by default. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | No | [Google Cloud console](https://console.cloud.google.com/apis/credentials), an OAuth client "Web application" with the redirect URI `https://<site>/api/auth/google/callback`. |
| `MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET` | No | [Azure portal](https://portal.azure.com), **Microsoft Entra ID → App registrations**: any organizational directory and personal accounts, Web redirect URI `https://www.deck-dive.com/api/auth/microsoft/callback`, a client secret, and the optional ID claims `email` and `xms_edov`. Step by step in [Microsoft sign-in](#microsoft-sign-in). |
| `STRIPE_SECRET_KEY` | For Pro | [dashboard.stripe.com/apikeys](https://dashboard.stripe.com/apikeys). |
| `STRIPE_PRICE_ID` | For Pro | A product with a recurring price of $3.99 per month. |
| `STRIPE_WEBHOOK_SECRET` | For Pro | **Developers → Webhooks**: endpoint `https://<site>/api/billing/webhook`, events `checkout.session.completed` and `customer.subscription.created`, `.updated`, `.deleted`. Also enable the customer portal. |

With no sign-in variable, a deployment keeps the old open behaviour: anyone can open a dive, with no account and no daily count.

`npm run build` builds the app and then applies the SQL migrations to the database, so there is no separate setup step.

### A free setup: Vercel and Neon

1. Sign in to [Vercel](https://vercel.com/new) with GitHub and import the repository. The framework is detected, keep the default settings.
2. In the project, open **Storage**, create a **Neon** Postgres database and connect it to the project. This sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED` for you: check that both are listed under **Settings → Environment Variables**.
3. Optional: in **Settings → Environment Variables**, add `GROQ_API_KEY`, then the sign-in and Stripe variables from the table above for accounts and Pro.
4. Redeploy so the build sees the variables. The build log lists each migration it applied, starting with `migrate: applied 001_init.sql`.

Any other pair works the same way, for instance Render or Railway with their own Postgres: set `DATABASE_URL`, build with `npm run build`, start with `npm start`.

### A custom domain

Students get a free domain for a year through the [GitHub Student Developer Pack](https://education.github.com/pack), for instance a `.me` from [Namecheap](https://nc.me) or a `.tech` from get.tech.

1. In the Vercel project, open **Settings → Domains**, add the domain and accept the `www` redirect.
2. At the registrar, create the `A` record for `@` and the `CNAME` record for `www` exactly as Vercel shows them, and delete the default parking records.
3. Once Vercel shows the domain as valid, mark it as the primary domain and redeploy. Link previews then use it, with no code change.

### Without a database

Without `DATABASE_URL`, a production build keeps rooms in the memory of one process, and they are lost when it restarts. That is enough to try a single server started with `npm start`. It does not work on serverless hosting, where each function instance would see different rooms.

## Project structure

<details>
<summary>Open the tree</summary>

```text
├── migrations/               SQL schema (rooms, players, answers, chat, rate limits, accounts, friends, messages, explanations)
├── scripts/
│   ├── e2e.mts               Plays full dives in real browsers, refreshes screenshots
│   ├── demo.mts              Records the README demo
│   ├── lib/play.ts           The scripted players both of them use
│   └── migrate.mjs           Applies migrations in production
├── src/
│   ├── app/
│   │   ├── page.tsx          Landing: the title, the way in
│   │   ├── new/              Create a dive or a party: decks, settings, diver
│   │   ├── party/            Multiplayer page: join by code, public rooms, invites, host
│   │   ├── friends/          Friend code, requests, friends online, messages
│   │   ├── room/[code]/      Lobby, countdown, questions, finale, Lantern Party
│   │   │   └── review/       Personal revision sheet
│   │   ├── api/rooms/        create · state · join · start · answer · draft · chat · review · explain · rematch
│   │   ├── api/public-rooms/ Public rooms waiting for divers
│   │   └── api/friends/      list · inbox · request · respond · remove · block · profile · invite · messages
│   ├── components/
│   │   ├── create/           Dropzone, starter picker, settings, player fields
│   │   ├── game/             Lobby, dive screen, answer dock, depth ruler, finale, party room, chat
│   │   ├── party/            Multiplayer page
│   │   ├── friends/          Friends page, conversation panel, lobby invites, inbox toasts
│   │   ├── review/           Revision sheet, question cards, practice mode
│   │   ├── sea/              Pixel sprites and the scene behind every screen (sky, boat, sea, reef)
│   │   ├── site/             Corner menu, full-screen notices
│   │   └── ui/               shadcn/ui primitives
│   ├── hooks/                Room polling, server clock, profile
│   └── lib/
│       ├── game/             Pure engine: state machine, Lantern Party, scoring, answer matching, review (unit tested)
│       ├── pptx/             In-browser PowerPoint text extraction
│       ├── questions/        AI generator, offline generator, starter packs
│       ├── server/           Postgres store, rate limits, request helpers
│       ├── client/           API client, local storage, sound
│       └── i18n/             French and English messages
└── tests/                    Engine, Lantern Party, answer matching, question generation, PPTX parsing, AI client, explanations
```

</details>

## Preview

<table>
  <tr>
    <td width="50%"><img src="docs/preview/01-home.png" alt="Home screen" /><p align="center"><sub>Home</sub></p></td>
    <td width="50%"><img src="docs/preview/12-starters.png" alt="Starter packs on the create page" /><p align="center"><sub>Starter packs</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/preview/04-question.png" alt="A typed question: a near miss, a hint and two tries left" /><p align="center"><sub>A typed question: close, with a hint and two tries left</sub></p></td>
    <td width="50%"><img src="docs/preview/13-hard-question.png" alt="A hard question in multiple choice" /><p align="center"><sub>A hard one, in multiple choice</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/preview/06-finale.png" alt="Finale with the ranking" /><p align="center"><sub>The winner</sub></p></td>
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

### Lantern Party

<table>
  <tr>
    <td width="50%"><img src="docs/preview/14-party-create.png" alt="Hosting a Lantern Party" /><p align="center"><sub>Hosting a party</sub></p></td>
    <td width="50%"><img src="docs/preview/16-party-waiting.png" alt="A public party room with its chat" /><p align="center"><sub>A public room, with its chat</sub></p></td>
  </tr>
</table>

## Status and roadmap

Working end to end: deck parsing, AI and offline generation, starter packs, typed answers with tolerant grading, solo and multiplayer rooms, the Lantern Party, public rooms, chat, scoring, ranking, rematch, revision sheets, practice mode and printing. Rooms and their sheets are kept for 7 days.

Next ideas:

- PDF and Google Slides import
- Team mode
- Exporting mistakes to Anki

## Acknowledgements

DeckDive is a tribute to [Krillion](https://krillion.io), a deep-sea trivia game. It keeps the "answer fast, dive deeper" loop and points it at your own course material. The screens follow Krillion's layout and feel closely: the title over the boat, the readouts at the top of a dive, the answer dock with its sonar timer, the result card, the ring of divers in the waiting room, and the Lantern Party after its Puffer Party. The name, code, sprites and artwork are original.

## License

[MIT](LICENSE)

## Builders

<table>
  <tr>
    <td align="center" width="160">
      <a href="https://github.com/Koyorin-oz"><img src="https://github.com/Koyorin-oz.png?size=160" width="96" height="96" alt="Kxyorin" /></a><br />
      <a href="https://github.com/Koyorin-oz"><b>Kxyorin</b></a><br />
      <sub>@Koyorin-oz</sub>
    </td>
    <td align="center" width="160">
      <a href="https://github.com/oomxxrr"><img src="docs/builders/oomxxrr.jpg" width="96" height="96" alt="oomxxrr" /></a><br />
      <a href="https://github.com/oomxxrr"><b>Omar</b></a><br />
      <sub>@oomxxrr</sub>
    </td>
  </tr>
</table>

<div align="center">
<br />
<img src="src/app/icon.svg" width="48" alt="DeckDive anglerfish" />
<br />
<sub>Built by <a href="https://github.com/Koyorin-oz">Kxyorin</a> and <a href="https://github.com/oomxxrr">oomxxrr</a></sub>
</div>
