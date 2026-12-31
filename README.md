# Oliveros Game Night

Twelve browser games for family and friends, built for [games.oliveros.info](https://games.oliveros.info).

| Game | Players | What it is |
| --- | --- | --- |
| Quiz Night | 1 to 50 | Live quiz: questions on a big screen, answers on phones. Includes a quiz maker and a one-device mode. |
| Pinoy Henyo | 2 to 6 pairs | Guess the word on your forehead. Answers are only Oo, Hindi or Pwede. |
| Guess the Phrase | 1 to 6 | Spin the wheel, call letters, solve the phrase. |
| Memory Match | 1 to 4 | Flip cards and find pairs. |
| Math Rockets | 1 or 2 | Quick sums as a race to the moon, with a level for each player. |
| Sungka | 1 or 2 | The Filipino shell game, against a friend or the computer. |
| Snakes and Ladders | 2 to 6 | Roll, climb and slide to 100. |
| Bingo Night | 2 to 50 | Caller on a big screen, cards on phones. Needs no Supabase. |
| Doodle Dash | 2 to 8 | Draw a secret word while the others guess. |
| Act It Out | 2 to 6 teams | Charades with a timer. |
| Word Bomb | 2 to 8 | Name something that fits, then pass the bomb. |
| Frog Snap | 2 to 4 | Reaction game: snap the bugs, not the bees. |

Plain HTML, CSS and JavaScript. There is no build step: the files in this repository are the site.

## Run it on your computer

    npx serve -l 8080 .

Then open http://localhost:8080. Opening `index.html` by double-clicking does not work, because browsers block modules on `file://`.
Run the checks with `npm test`.

## Connect Supabase (needed for phones to join Quiz Night)

1. Create a free project at [supabase.com](https://supabase.com/dashboard).
2. Copy the project URL and the **publishable** key (Settings, API Keys) into `js/config.js`.
3. Under Realtime settings, leave **Allow public access** on. That is the default.

The live quiz needs no tables or SQL: it uses Realtime Broadcast only, and nothing about the players is stored.

Good to know:

- The publishable key is meant to be public. Never put a secret or `service_role` key in this repository.
- Anyone with the room code can join, and a determined person could send fake answers. That is fine for a family quiz, not for prizes.
- The [free plan](https://supabase.com/docs/guides/realtime/limits) allows 200 connections and 100 messages a second. Phones reply only to the host to stay well below that.
- Free projects [pause after about 7 days](https://supabase.com/docs/guides/platform/free-project-pausing) with little database activity, and quiz games do not count as database activity. If a room will not open, press **Resume project** in the Supabase dashboard.

## Customise the questions and words

Open **Customise** at the bottom of the home page, or the link on a game's start screen. It covers Quiz Night, Guess the Phrase, Pinoy Henyo, Doodle Dash, Act It Out and Word Bomb.

Without any set-up, changes stay on the device where they were made. To share them with everyone who opens the site:

1. Open the SQL editor of the Supabase project and paste `supabase/shared-content.sql`.
2. Replace `CHANGE-ME` with a passcode of your own, and press Run.
3. Reload the site. Saving now asks for that passcode. Playing never does.

Run the same file again to change the passcode. Never commit the file with your passcode in it.
Everyone can read the shared lists, including the quiz answers, so don't put private things in them.

The built-in lists are in `js/data/`.

## Add a game

- A new game: add an entry in `js/games.js`, then a file with the same id in `js/games/` that exports a function taking `{ root, s, game }`. Start timers and listeners through `s`, so they stop when the player leaves. Add the file to the list in `sw.js` too.

## Third-party files

`vendor/supabase.js` is supabase-js 2.121.0 (MIT) and `vendor/qrcode.js` is qrcode-generator (MIT). The fonts Lilita One and Rubik use the SIL Open Font License; the licences are in `fonts/`.
