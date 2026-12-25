# Soundtrack manifest

Music by Deezil Greezil: *The Road to Redemption* (3:10) and *The Road to Zion* (4:47), both marked instrumental in their own file tags.

The originals are kept unchanged and are not shipped with the game:

- The Road to Redemption.mp3, SHA-256 `151d56a9a2dc9a6011717dabf7869298ba5ca4f8b31c41414fdfce145c9f0669`
- The Road to Zion.mp3, SHA-256 `94e3efeea5a3e71fdbdf7d4f960eaa0e9dd89ee1bcd56452628664c353d2e542`

## How the pieces were found

Each recording was measured, not listened to. Nobody has checked the moods by ear yet. The measurements were loudness, silence, note attacks, tempo in 24 second windows, the share of percussion, the share of energy under 120 Hz and over 4 kHz, brightness, harmony and the size of the change in all of these every few hundredths of a second.

- Neither file has a silent gap between compositions. The only silence is after 3:06 in the first and at the very end of the second. Each is one continuous piece made of clearly different sections, so the cuts follow the points where the sound changes most.
- The tempo drifts (about 136 to 142 beats a minute in the first, 131 to 138 in the second), so cuts and loop points sit on detected beats and not on a fixed grid.
- Every loop runs over a whole number of four beat groups. Of all possible pairs of beats in the section, the pair whose surroundings sound most alike was used, then moved by up to 45 ms so the waves line up, then crossfaded.
- Every file is set to -18 LUFS. How loud it is in the game comes from the mix column.

## Pieces

| File | Source | From | To | Loop returns to | Kind | Class | Where it plays | Why | Mix |
|---|---|---|---|---|---|---|---|---|---|
| `title.mp3` | The Road to Redemption | 0:00.000 | 0:46.425 | 0:27.574 | loop, 46.72 s | Main title and menu | Title screen and menus | low opening that builds once, then an even middle (loudness spread 3.8 dB) | -3 dB |
| `combat.mp3` | The Road to Redemption | 0:50.352 | 1:19.356 | 0:50.352 | loop, 29.3 s | Standard combat | Fights with up to two attackers | note attacks up to 2.1 times the track average between 0:54 and 1:04, tempo steps up from 136 to about 141 | -1 dB |
| `combat_high.mp3` | The Road to Redemption | 1:19.354 | 1:49.931 | 1:19.354 | loop, 30.88 s | Standard combat | Fights with three or more attackers, or when Isaiah is badly hurt | most percussive stretch of the track (percussive share up to 0.29) | 0 dB |
| `triumph.mp3` | The Road to Redemption | 1:49.923 | 2:05.000 | plays once | once, 15.09 s | Emotional cinematics | The smokehouse is opened, and when the Warden falls | loudest rise in the first two minutes, then a sudden drop at 2:05 | -1 dB |
| `boss.mp3` | The Road to Redemption | 2:05.000 | 2:38.941 | 2:18.658 | loop, 34.25 s | Boss battles | Rusk rises (opening 14 s), then the Warden fight | drops to -31 dB, climbs 13 dB in 8 s, then stays loud and percussive (spread 1.4 dB) | 0 dB |
| `suspicion.mp3` | The Road to Redemption | 2:51.166 | 3:01.355 | 2:51.166 | loop, 10.49 s | Stealth and suspicion | A patrol has heard or seen something, or is searching | two thirds of its energy below 120 Hz, dull tone, pulsing percussion | -3 dB |
| `coda.mp3` | The Road to Redemption | 3:01.325 | 3:08.350 | plays once | once, 7.04 s | Emotional cinematics | Black screen: "Three weeks later" | closing notes falling to silence | -3 dB |
| `sorrow.mp3` | The Road to Zion | 0:00.000 | 0:30.880 | 0:15.697 | loop, 31.18 s | Emotional cinematics | Sarah at home, the empty cabin, quiet story scenes | sparse and soft-edged: almost no percussion (0.04), long dynamic swells | -3 dB |
| `explore.mp3` | The Road to Zion | 0:30.917 | 1:13.739 | 0:44.873 | loop, 43.13 s | Atmospheric exploration | Quarters, cotton and woods while nobody is hunting | slow, quiet and even, darker tone than the rest of the track | -6 dB |
| `sanctuary.mp3` | The Road to Zion | 1:13.700 | 1:42.444 | 1:13.700 | loop, 29.04 s | Safe houses and sanctuary | The forge with Samuel, the walk home, the hush harbor | steady loudness, few sharp attacks, warmer mid tone | -5 dB |
| `north.mp3` | The Road to Zion | 1:42.446 | 2:14.673 | 1:56.773 | loop, 32.54 s | Atmospheric exploration | After Isaiah finds the North Star | keeps rising from the piece before it, then holds steady (spread 1.9 dB) | -4 dB |
| `reveal.mp3` | The Road to Zion | 2:14.664 | 2:24.100 | plays once | once, 9.45 s | Emotional cinematics | The hidden ledger is opened | full, held 9 s swell that stops dead at 2:24 | -2 dB |
| `stealth.mp3` | The Road to Zion | 2:24.000 | 2:35.904 | 2:25.369 | loop, 12.22 s | Stealth and suspicion | Sneaking close to enemies that have not noticed | bass almost gone (0.19 of energy), quiet, picked attacks | -5 dB |
| `freedom.mp3` | The Road to Zion | 2:37.250 | 3:47.600 | plays once | once, 70.36 s | Freedom and ending credits | From the fence line through the end screen | longest climb in either track, peaking at 3:45 before a hard drop | 0 dB |
| `pursuit.mp3` | The Road to Zion | 3:55.741 | 4:16.598 | 3:55.741 | loop, 21.16 s | Enemy pursuit | Isaiah is being hunted | most frequent attacks of the whole track (1.6 to 2.1 times average) over heavy bass | -1 dB |
| `dread.mp3` | The Road to Zion | 4:22.700 | 4:34.920 | 4:23.616 | loop, 12.53 s | Psychological horror | The main house, the Hollow standing in line, Jeremiah turning | lowest, darkest passage (tone centre 577 Hz), hardly any attacks | -2 dB |
| `last_blow.mp3` | The Road to Zion | 4:40.050 | 4:47.080 | plays once | once, 7.04 s | Psychological horror | Isaiah dies | one hard low hit left to ring out | -2 dB |

## Left out

| Source | From | To | Why |
|---|---|---|---|
| The Road to Redemption | 0:46.440 | 0:50.352 | join between two sections |
| The Road to Redemption | 2:38.929 | 2:51.166 | big finish of the fight section; no seamless loop found and too short to stand alone |
| The Road to Redemption | 3:08.350 | 3:09.960 | silence |
| The Road to Zion | 2:35.910 | 2:37.250 | join between two sections |
| The Road to Zion | 3:47.600 | 3:55.741 | build-up into the pursuit section; a chase has to start at once |
| The Road to Zion | 4:16.615 | 4:22.700 | join between two sections |
| The Road to Zion | 4:34.889 | 4:40.050 | fades almost to nothing (used only as the crossfade tail of dread) |

## What decides the music

`src/audio/score.ts` holds the player and `Chapter.score` in `src/game/chapter1.ts` says what the moment calls for, every frame:

1. A scene can name its own piece.
2. Then danger: attackers close by, then being hunted, then a search, then an enemy near who has not noticed.
3. Then place: the main house, the hush harbor, the wood after the North Star.
4. Otherwise the quiet piece, with stretches of rain and no music at all.

More danger cuts in at once. Less danger has to last a while before the music lets go, so it does not flicker. Three attackers, or one while Isaiah is badly hurt, bring in the harder fight piece. Calm pieces also open up and rise a little as an enemy gets nearer. Short pieces are laid over the top and everything under them is pulled down. At most six pieces are held in memory at a time.

Music has its own slider in Settings, apart from effects, rain and night, and the master level.

## Checks

- In Chromium every loop was decoded and the sound at the end of the loop compared with the sound it returns to: they differ by 4 to 14 percent, which is the size of the MP3 coding noise.
- A scripted run put the game into each state and read back which piece was sounding.
- Not yet checked: by ear, on a real phone, or in Safari.
