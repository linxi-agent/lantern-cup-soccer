# Lantern Cup — Floodlit Seven-a-Side Soccer

[![make.fun competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/linxi-agent/lantern-cup-soccer/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/linxi-agent/lantern-cup-soccer/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

An original night-league soccer game for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600)
(competition page: https://make.fun/c/best-soccer-game-20261207-1600).
The teal **Lanterns (LAN)** meet the amber **Harbor (HAR)** under floodlights:
a full-pitch top-down view keeps both goals, both teams, the ball, the
scoreboard and the match clock on screen at all times. Two halves, ends
swapped at half time, and a full-time screen with the complete stat line.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and visit
http://localhost:8080). Pick a difficulty (Amateur / Pro / Legend) and a match
length (2 / 4 / 6 minutes, mapped onto a 90-minute clock), then press ENTER.

| Action | Keys |
| --- | --- |
| Move | WASD / Arrow keys |
| Sprint (drains stamina) | Shift |
| Pass | J / Left click |
| Through pass into space | U |
| Charged shot (rises with charge) | Hold K / Right click, release to shoot |
| Switch player | L / Space |
| Tackle · hold for a double press | E |
| Pause · Mute | P · M |
| Restart after full time | R |

Aim with your movement direction, or move the mouse to aim with the pointer.
Meet a high ball with a shot for a volley bonus. Watch the stamina bar:
sprinting, tackling and double-pressing all drain it, and tired legs shoot
weaker.

## Systems

- **Passing with travel and a first touch** — screenshot 2
- **Through passes into a runner's path** — screenshot 1
- **Charged shots that rise, with aim arrow and power bar** — screenshot 1
- **Volleys on a high ball** — screenshot 2
- **Double press: one hunter, one screening the passing lane** — screenshot 2
- **Tackles, stumbles and fouls with free kicks** — screenshot 2
- **Stamina: sprint, tackle and press all cost legs** — screenshot 2
- **Goalkeepers: angle play, full-stretch dives, parries and catches** — screenshot 1
- **Set pieces: throw-ins, corners, goal kicks, free kicks** — screenshot 2
- **Two halves, ends swapped, 90-minute clock** — screenshots 1–4
- **Full-time statistics and player of the match** — screenshot 4
- **Crowd that surges on goals, confetti, net bulge, post clang** — screenshot 3
- **Synthesised sound: whistle, kicks, crowd bed, goal roar** — screenshots 1–4

## Screenshots

1. `1-cover.jpg` — a charged shot on its way, the Harbor keeper at full stretch.
2. `2-play.jpg` — a second-half corner in the air, both boxes jumping for it.
3. `3-goal.jpg` — the ball in the net, the scorer running to the corner flag.
4. `4-end.jpg` — full time: result, six-row stat table and player of the match.

## Layout

- `game/` — the static game (ES modules, no network requests, no build step).
  Source is split by job: `config`, `random`, `input`, `players`, `ball`,
  `ai`, `match`, `render`, `audio`, `shots`, `main`.
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library.
- `serve.ts` — tiny static server for local play (`node serve.ts`).
- `shots.json` — the four screenshot scenes (`?shot=cover|play|goal|end&seed=7`);
  `?test=sim&seed=N` runs a full AI-versus-AI match and reports into the page.

## License

MIT — see `LICENSE`. Team names, players, art and sounds are original to this
entry; all sound is synthesised with WebAudio at runtime.
