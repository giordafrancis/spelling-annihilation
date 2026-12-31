# Spelling Annihilation

A spelling version of [Arithmetic Annihilation: multiplayer](https://github.com/RobinL/arithmetic_annihilation_multiplayer) by Robin Linacre.
The battle engine, map, artwork and sounds come from that project and are used here with Robin's permission, given in December 2026. This version is free and non-commercial.

Neither project has a licence file, so please ask before reusing the code, artwork or sounds.

    npm install
    npm run dev
    npm test
    npm run build

Every push to `main` is tested, built and published to GitHub Pages by `.github/workflows/pages.yml`, once the repository is public and Pages is set to use GitHub Actions.

- `src/game/words.ts`: the Year 3/4, Year 5/6 and common exception word lists, checked against [English Appendix 1](https://assets.publishing.service.gov.uk/media/5a7de93840f0b62305b7f8ee/PRIMARY_national_curriculum_-_English_220714.pdf)
- `src/game/spelling.ts`: choosing words, bringing missed words back, and checking learnt words again after 1, 3, 7, 14, 30 and 60 days
- `src/profiles.ts`: up to 10 players, each with their own settings and word progress, saved in this browser only
- `src/components/SpellingModal.tsx`: the flash and spell screen
- `src/components/WordListDialog.tsx`: the pop-up showing every word in a list and its source
- `src/game/match.ts`: two-player battles between two browsers, using PeerJS to connect them with a code
- `src/components/Lobby.tsx`: the screen for sharing the code and waiting for the other player
- `src/game/bot.ts`: how fast the rival plays
