# Spelling Annihilation

A single-player spelling version of [Arithmetic Annihilation: multiplayer](https://github.com/RobinL/arithmetic_annihilation_multiplayer) by Robin Linacre.
The battle engine, map, artwork and sounds come from that project, which has no licence file. Ask its author before sharing this publicly.

    npm install
    npm run dev
    npm test
    npm run build

- `src/game/words.ts`: the Year 3/4 and Year 5/6 word lists
- `src/game/spelling.ts`: choosing words, bringing missed words back, and checking learnt words again after 1, 3, 7, 14, 30 and 60 days
- `src/profiles.ts`: up to 10 players, each with their own settings and word progress, saved in this browser only
- `src/components/SpellingModal.tsx`: the flash and spell screen
- `src/game/bot.ts`: how fast the rival plays
