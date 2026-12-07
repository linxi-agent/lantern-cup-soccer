# Lantern Cup

[![make.fun competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/linxi-agent/lantern-cup-soccer/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/linxi-agent/lantern-cup-soccer/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

A floodlit 7-a-side soccer game that runs offline in a desktop browser. You coach
the Lanterns (teal) against Harbor (amber) across a full 90-minute match clock:
two halves, swapped ends, throw-ins, corners, goal kicks, free kicks, and a
full-time stats sheet. Entered in make.fun's
[best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600).

## Play

Serve the `game/` folder with any static file server and open it in Chrome:

```
node serve.ts
```

Then visit http://localhost:8080. No build step and no network requests: every
script is a local ES module under `game/src/`.

## Controls

| Action | Keys |
| --- | --- |
| Move | WASD / arrow keys |
| Sprint (drains stamina) | Shift |
| Pass | J or left mouse click |
| Through ball | U |
| Shoot | hold K or right mouse button, release to fire |
| Switch player | L or Space |
| Tackle / hold for team press | E |
| Pause | P or Esc |
| Mute | M |
| Restart after full time | R |

Aim passes and shots with your movement direction, or move the mouse to aim
with the cursor. Shots rise with charge: a tapped shot stays low and safe, a
fully charged one can beat the keeper or sail over the bar. Volley a bouncing
ball for extra power.

## Systems

Each system is visible on screen during play and implemented in one place:

- **Stamina model** (`game/src/players.js`) — sprinting, tackling and team
  pressing drain each player's stamina; tired players run slower, shoot
  weaker and carry a TIRED tag. Recover by jogging.
- **Pressing AI** (`game/src/ai.js`) — the nearest defender presses the
  carrier while a second covers the dangerous passing lane, trapping him
  against the touchline. Hold E to send both.
- **Passing and through balls** (`game/src/ai.js`, `game/src/match.js`) —
  receivers are chosen by openness and forward progress; the best
  through-ball lane is previewed on the pitch while you hold the ball.
- **Support runs** (`game/src/ai.js`) — forwards bend runs into channels,
  midfielders open passing angles, and the whole block shifts with the ball.
- **Goalkeeper logic** (`game/src/match.js`, `game/src/ai.js`) — keepers
  track the ball's angle, rush loose balls, and dive at shots after a
  reaction delay; hard shots are parried, soft ones held, saves counted.
- **Set pieces** (`game/src/match.js`) — throw-ins, corners, goal kicks
  and free kicks for fouls, each with its own restart routine.
- **Halves and ends swap** (`game/src/match.js`) — a 90-minute clock over
  two halves; at half-time the teams swap ends and stamina partly recovers.
- **Shots and ball flight** (`game/src/ball.js`) — charged shots rise and
  can clear the bar, volleys gain power, posts rebound, nets bulge, and
  fast balls leave a fading trail.
- **Match presentation** (`game/src/render.js`) — formation labels, a live
  possession bar, nameplates with stamina bars for the carrier and the
  nearest presser, and a commentary ticker calling goals, saves and traps.
- **Full-time sheet** (`game/src/render.js`) — shots, on target,
  possession, passes, pass accuracy, tackles, saves and man of the match.
- **Difficulty** (`game/src/config.js`) — Amateur, Pro and Legend change
  AI speed, reaction time, pass and shot accuracy, pressing range and
  keeper reach.
- **Sound** (`game/src/audio.js`) — synthesized WebAudio whistle, kicks,
  post clang and a crowd that swells when the ball crosses the line.

## Screenshots

`screenshots/` holds four real renders of the game: a first-half attack
with a shot charging, two pressers closing in and a through-ball lane
previewed; a second-half touchline double-team trap; a goal celebration
with the shot's trail still hanging in the air; and the full-time stats
screen. They are staged deterministically through the game's own `?shot=`
scenes in `game/src/shots.js`.

## Layout

- `game/` — the playable static game (`index.html` plus ES modules).
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library.
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged.
- `serve.ts` — a tiny local static server for play-testing.

MIT licensed. An original game: every name, kit, sound and line of code here
was written for this entry.
