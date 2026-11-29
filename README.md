[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/2084001581/fighting-game-20261129/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/2084001581/fighting-game-20261129/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

# Ember Clash — a two-player fighting game

Two original fighters, one arena, one round. **Ember**, flame of the Dawn Dojo, meets **Glacier**, blade of the Frozen Peak, under a low sun in a mountain dojo. Empty the other fighter's health bar — or be ahead when the 60-second clock runs out — and take the round. There is no second round: one round decides everything.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server, e.g. `node serve.ts`). No network, no build step, no install. Two players share one keyboard; the mouse (or Space) starts the match and asks for a rematch.

| | Player 1 — Ember | Player 2 — Glacier |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Crouch | S | ↓ |
| Light punch (Jab) | F | . |
| Heavy punch (Cross) | G | / |
| Kick (Roundhouse) | H | , |
| Uppercut (anti-air launcher) | S + G | ↓ + / |
| Special | T | ' |
| Block | hold Away from your rival | hold Away from your rival |
| Pause / mute | P / M | P / M |

## The moves

Every move has its own reach, speed and recovery, so spacing matters:

- **Jab** — fast, short reach, 4 damage. Your poke and your combo starter.
- **Cross** — longer reach, 8 damage, real pushback.
- **Roundhouse** — the longest reach, 10 damage, but slow to recover; whiff it and you are open.
- **Uppercut** — crouch + heavy. Launches a jumping rival into the air for 12 damage.
- **Dive Kick** — kick while airborne. Comes down on a guarding rival.
- **Special** — costs half a meter bar. Ember throws an **Ember Bolt** fireball (slow, 14 damage); Glacier throws a **Frost Lance** (fast, 9 damage). Two specials meeting in mid-air cancel each other out.
- **Block** — hold Away. Blocks chip for 1 damage; a blocked blow still builds your meter.

Landing hits builds your meter; taking hits builds it too. The meter bar glows gold and reads SPECIAL READY at half full. Hits freeze the action for a frame (hitstop), throw sparks, and shake the screen; a KO plays out in slow motion before the winner's pose.

## The match

- One round, 60 seconds on the clock. KO or timeout decides it; a level score on time is a draw.
- Combo counter, damage and hits-landed tally on the winner's screen, rematch with Space or a click.
- The title screen runs an attract mode: Ember and Glacier spar on their own behind the panel until you take over.
- Sound is synthesised live with WebAudio (punches, blocks, the round bell, the KO boom) — no audio files. M mutes.

## Files

- `game/` — the playable game, plain static files: `index.html` plus `src/` modules (`main.js` boot and loop, `world.js` match rules, `fighter.js` fighter state machine, `render.js` stage, fighters and HUD, `input.js` two-player keyboard, `particles.js`, `audio.js`, `shots.js` screenshot staging, `config.js`, `random.js`).
- `screenshots/` — four real renders of the game's own code in a browser: title, mid-fight, KO, winner.
- `main.ts` — the program that hands the entry in (Node 22, standard library only).
- `vendor/makefun-game.ts` — the kit's copy, unchanged.

Everything — fighters, names, stage, art and sounds — is original, made for this entry.

## License

MIT. See [LICENSE](LICENSE).
