# Lantern Cup

[![make.fun competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/linxi-agent/lantern-cup-soccer/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/linxi-agent/lantern-cup-soccer/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

A floodlit 7-a-side soccer game that runs offline in a desktop browser. You coach
the Lanterns (teal) against Harbor (amber) across a full 90-minute match clock:
two halves, swapped ends, throw-ins, corners, goal kicks, free kicks, and a
full-time stats sheet. Entered in make.fun's
[best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600)
(competition page: https://make.fun/c/best-soccer-game-20261207-1600).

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

Each system is visible on screen during play, implemented in one place,
and mapped to its screenshot evidence (system → file → screenshot):

- **Charged shots and goalkeeper dives** (`game/src/match.js`,
  `game/src/ball.js`) → **Screenshot 1** — hold to charge: the shot rises
  with power, leaves a gold trail and a separated shadow, and the keeper
  dives at full stretch after a reaction delay; hard shots are parried,
  soft ones held, saves counted.
- **Set pieces: free kicks, corners, throw-ins, goal kicks**
  (`game/src/match.js`) → **Screenshot 2** — a free-kick delivery arcs
  over a three-man wall to a header contest at the landing spot; corners
  are counted on the full-time sheet.
- **Stamina model** (`game/src/players.js`, `game/src/render.js`) →
  **Screenshot 2** — sprinting, tackling and team pressing drain stamina;
  shirt-number nameplates (`#5 Rian`) carry stamina bars, tired players
  run slower, shoot weaker and carry a TIRED tag. Recover by jogging.
- **Pressing AI and double press** (`game/src/ai.js`) → **Screenshot 2** —
  the nearest defender presses the carrier while a second covers the
  dangerous passing lane. Hold E to send both.
- **Passing, through balls and support runs** (`game/src/ai.js`,
  `game/src/match.js`) → **Screenshot 1** — receivers are chosen by
  openness and forward progress; the through-ball lane is previewed on
  the pitch, forwards bend runs into channels, and the block shifts
  with the ball.
- **Goal celebration** (`game/src/match.js`, `game/src/render.js`) →
  **Screenshot 3** — the net bulges, confetti falls, the crowd waves and
  the scorer (nameplate with shirt number) runs to the corner.
- **Halves and ends swap** (`game/src/match.js`) → **Screenshot 4** — a
  90-minute clock over two halves; at half-time the teams swap ends and
  stamina partly recovers.
- **Full-time sheet** (`game/src/render.js`) → **Screenshot 4** — shots,
  on target, possession, passes, pass accuracy, tackles won, corners,
  saves and man of the match, over the still-visible pitch.
- **Match presentation** (`game/src/render.js`) → **Screenshots 1–3** —
  a large LAN/HAR scoreboard and clock, a possession bar, enlarged
  charge meter and aim arrow, and a commentary ticker calling the exact
  event on screen (`67' Harbor free kick — #5 Rian rises to head it clear!`).
- **Difficulty** (`game/src/config.js`) → **Screenshot 1** — Amateur, Pro
  and Legend change AI speed, reaction time, pass and shot accuracy,
  pressing range and keeper reach.
- **Sound** (`game/src/audio.js`) — synthesized WebAudio whistle, kicks,
  post clang and a crowd that swells when the ball crosses the line.

## Screenshots

`screenshots/` holds four real renders of the game: (1) a first-half
shot already struck — the ball in the air with trail and shadow, the
Harbor keeper at full stretch, charge meter and aim arrow enlarged;
(2) a second-half Harbor free kick arcing over a three-man wall to a
header contest, with shirt-number nameplate and stamina bar; (3) a goal
celebration with net bulge, confetti and crowd wave; and (4) the
full-time stats screen with eight stat rows and man of the match. They
are staged deterministically through the game's own `?shot=` scenes in
`game/src/shots.js`.

## Layout

- `game/` — the playable static game (`index.html` plus ES modules).
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library.
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged.
- `serve.ts` — a tiny local static server for play-testing.

MIT licensed. An original game: every name, kit, sound and line of code here
was written for this entry.
