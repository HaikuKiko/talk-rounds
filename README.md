# Talk Rounds

**Speed-friending speaking practice for language classes: students pair up on their own phones, partners
rotate every round, and each student gets conversation prompts at their CEFR level.**

The teacher runs a session from a phone, tablet or laptop; students join by scanning a QR code in the
browser (no app, no account) and their pairings, prompts and timer update live.

> **This is a showcase copy.** The app is built on a private shared toolkit (`src/core/`: buttons and
> theme, the live-session engine, join codes and QR codes, round robin, teacher sign-in, classes) that
> isn't published here, so this repository shows the Talk Rounds code but doesn't build on its own.
> Try the live app instead: the solo demo runs a whole session in your browser. [LIVE LINK: to add once
> talkrounds.app points at the app]

## In real use

Talk Rounds is in use at a top UK English language school, by several teachers with more than 30
students across classes from A1 to B1. The teacher runs it from a phone or iPad at the front of the room, and the
students use their own phones in the browser, with nothing to install and no accounts.

## Why it exists

Speaking practice in a language class works best when everyone talks at once, to a new partner, about
something they can actually answer at their level. Doing that by hand is fiddly. The teacher has to
work out who pairs with whom so nobody repeats a partner, deal with an odd number, keep the time, and
find prompts that suit an A1 student and a B2 student in the same room. In practice, the same students
end up talking to each other and the quieter ones say very little.

Talk Rounds handles the logistics so the teacher can listen and help:

- **Everyone talks to everyone.** Round-robin pairing rotates partners each round, with a group of
  three when the number is odd, so no pair repeats until everyone has met.
- **Prompts at each student's level.** Questions come in six CEFR levels and eight themes, and each
  student gets their own question each round, so partners don't simply repeat each other's answers.
- **Both partners talk.** In *Take turns* mode one student asks, with follow-up prompts like "Why?" on
  their phone, while the other talks. At half time the phones say *Swap!*
- **No time lost moving around.** Each phone shows only "Find Dara". The round starts by itself once
  every pair has tapped "We found each other!", and the teacher can see which pairs are still looking.
- **Something to finish on.** Word games (Hot Seat, Explain It) use the same join code, and class
  leaderboards add up speaking and game points over the week.

## What it does

1. **The teacher starts a session** and chooses the level (A1–C2), a theme, the round length and
   whether students take turns. A join code and QR code appear.
2. **Students scan the code** and type their name. The teacher sees them arrive.
3. **Each round**, every phone shows only the partner's name ("Find Dara"). When a pair meets, one of
   them taps **"We found each other!"**. The teacher's screen shows which pairs are still looking.
4. **When every pair has checked in**, the questions and the timer appear. With *Take turns*, one
   student asks (their phone shows the question and follow-up prompts like "Why?" and "What happened
   next?") while the other talks; at half time the phones say **Swap!**
5. **When time is up**, partners rotate (round robin: everyone talks to everyone once; with an odd
   number, one group of three) until the session ends.

## Stack

- **React Native + Expo (SDK 58), Expo Router**, TypeScript (strict), running on the web through
  react-native-web.
- **Supabase**: Postgres with row-level security, anonymous sign-in, **Realtime** (live updates to
  every phone), RPC functions, pg_cron, Edge Functions (Deno).
- **Cloudflare Workers** for hosting the static web build.

## Features

- Live sessions on phones with a 6-digit join code and QR code; no student accounts.
- Round-robin pairing that handles odd class sizes (one group of three per round).
- "Find your partner" check-in: the next round starts by itself when every pair has tapped; the
  teacher can mark a pair as found or start anyway.
- **Take turns** mode: one student asks, one talks, then they swap, with follow-up prompts.
- Every student gets their own question each round (seeded shuffle, so all phones agree without
  extra network traffic). 480 built-in prompts: 6 levels (A1–C2) × 8 themes × 10.
- Custom question sets (for example a Christmas set), the same at every level.
- **Solo demo** (`/demo`): a full session with two or three pretend students, run entirely in memory, so
  nothing is saved. Useful for trying it without a class.
- **Word games** for the same class and join code: *Hot Seat* (one guesser, the group describes) and
  *Explain It* (one explainer, the group guesses), with banned words, easy-English hints, typed guesses
  with "Almost!" for near misses, team names, mixing the groups mid-game, and awards at the end.
- **Class leaderboards**: speaking and word-game points per student, this week or over 60 days.
- Automatic or manual timer, pause and reset.
- A one-screen mode for classes without phones.
- Privacy: session data is readable only by the host and the students in that session (row-level
  security), and sessions (with the names in them) are deleted automatically after 30 days. Plain
  English privacy page at `/privacy`.

## Running it

This copy can't be built on its own, because the shared toolkit in `src/core/` is private. With the
toolkit in place, it runs with Node 22 and a free Supabase project:

```bash
npm install
cp .env.example .env    # the Supabase project URL and publishable key
npx expo start --web
```

The database (tables, row-level security and functions) is in `supabase/schema.sql`. Both values in
`.env` are public by design: they ship inside the web app, and the database rules protect the data.

### Fake students for demos and recordings

```bash
npm run fake-students -- 123456      # 3 made-up students join session 123456
npm run fake-students -- 123456 5    # 5 of them
```

Start a session on the teacher device, run the command, then press **Start session**. The fake
students (Alex, Bea, Carlos…) join and tap "We found each other!" every round, so one teacher device
plus one real phone is enough to show a whole session. No real student data is used.

## Where things are

- `src/app/index.tsx`: landing page · `host.tsx`: session setup · `join/[code].tsx`: joining ·
  `session/[code].tsx`: the live session · `demo.tsx`: solo demo · `word-game.tsx`: word games.
- `src/screens/live-host-screen.tsx`, `live-student-screen.tsx`: what the teacher and students see.
- `src/lib/talk-rounds.ts`: rounds, questions and take turns · `word-game.ts`, `word-game-results.ts`:
  the word games and their awards · `pretend-students.ts`: pretend students for testing a real session ·
  `session-backend.tsx`: Supabase vs the in-memory demo.
- `src/data/fun-questions.ts`: the built-in prompts.
- `supabase/schema.sql`: tables, row-level security and functions (`supabase/updates/` holds each
  change on its own).

## Status and roadmap

**Status: in real use.** It runs as a web app and is used by several teachers and 30+ students at
a top UK English language school. It is still being developed, shaped by what happens in those
classes. A load test with 50 pretend phones in one session ran with
no errors and changes reaching every phone in about 0.3 seconds.

Built: everything listed under Features.

Not built yet:

- Native iOS/Android builds (it is an Expo project, but only the web version is published).
- Host accounts: hosting is anonymous on purpose, so a teacher can't yet see past sessions on
  another device.
- Teachers creating their own custom question sets in the app (sets are added in the database for
  now).
- Other languages: prompts and screens are English only (Spanish, French and Italian are planned,
  with the question language separate from the screen language).
- The talkrounds.app domain is registered but not yet pointed at the app.
- Automated tests for the session flow: it is tested by hand, with scripted browser runs, and with
  a load test of 50 pretend phones in one session (`docs/load-test-results.md`).

## Licence

All rights reserved. © 2026 Gregory Ball. The code is shown here as a portfolio piece; it isn't open
source.
