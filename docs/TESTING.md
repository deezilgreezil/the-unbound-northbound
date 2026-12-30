# Testing and known limits

## How it was tested

An automatic player (`tests/bot.js`) moves only by stick, look and buttons, the same as a person. It ran in Chromium in a cloud container with 4 CPU cores and **no graphics card**.

| Check | Result |
|---|---|
| New game to ending with the prologue, Moses beside Isaiah | reached the ending, no deaths |
| New game to ending with the prologue, Moses ahead | reached the ending, no deaths |
| Finished build, phone-sized window with touch, new game to ending | reached the ending, no deaths, no missing files |
| Chapter 2, start to ending, telling Moses about the voice (finished build) | reached the ending, no deaths |
| Chapter 2, start to ending, keeping it from him, story difficulty (finished build) | reached the ending, no deaths |
| Chapter 2, start to ending, Harrowing | reached the ending, three deaths |
| Chapter 3, start to ending, Caleb beside him, Survival (finished build) | reached the ending, one death |
| Chapter 3, start to ending, Caleb in front, locks broken, Story (finished build) | reached the ending, no deaths |
| Chapter 3, every wrong road and the wrong answer at the door | all come back to the right road |
| Gideon Crowe, Harrowing | beaten after five deaths |
| Chapter 3, save and load at eleven points, both halves of the fight included | all correct |
| Chapter 2 ending, continue to Chapter 3 | gear and choice carried over |
| Chapter 3 triangles drawn, medium quality | 290,000 to 655,000 |
| Chapter 5, start to ending (finished build, Survival) | reached the ending; the script died twice on the way |
| Chapter 5, start to ending, the other choice about the names | reached the ending, no deaths |
| Madame Beaumont, Story / Survival / Harrowing | beaten with no deaths / none / one |
| Being stopped in the street four times | caught, and the checkpoint comes back clean |
| Chapter 5, save and load at every stage | all correct |
| Chapter 4 gear and choices into Chapter 5 | carried over |
| Chapter 6, start to ending, staying with Moses (finished build, Survival) | reached the ending; no deaths in one run, one in another |
| Chapter 6, start to ending, the other choice, two wrong doors opened first | reached the ending |
| The Shepherd, Story / Survival / Harrowing | beaten with no deaths / none or one / five |
| Walking on the green while the singing has stopped | caught, and the checkpoint comes back clean |
| Chapter 6, save and load at nine points | all correct |
| Chapter 5 gear and choices into Chapter 6 | carried over |
| Chapter 6 triangles drawn, High | 318,000 to 646,000 in the places measured |
| Chapter 7, start to ending, books sent over (finished build, Survival) | reached the ending; one death, at The Drowned |
| Chapter 7, start to ending, books buried (finished build, Survival) | reached the ending; two deaths, at The Drowned |
| Chapter 7, start to ending, Story (finished build) | reached the ending; one death |
| The Drowned, Harrowing (finished build) | beaten after four deaths |
| Chapter 7, save and load at nine points | all correct |
| Chapter 6 gear and choices into Chapter 7 | carried over |
| Chapter 7, edges of the bank, the slip and the coal flats, sprinting and dodging | no way into the river |
| Chapter 7 triangles drawn, High | 236,000 to 632,000 in the places measured |
| Chapter 8, start to ending, both choices (finished build, Survival) | reached the ending; one to four deaths, at the Ironbound |
| Chapter 8, start to ending, Story | reached the ending |
| Chapter 8, Harrowing | reached the Ironbound; the Ironbound beaten after five deaths |
| Chapter 8, load at every stage and between its choices | all correct |
| Chapter 9, start to ending, both choices (finished build, Survival) | reached the ending |
| Chapter 9, Story and Harrowing | reached the ending; five deaths on Harrowing, in the mine and the ward |
| Chapter 9, calling nobody back | reached the ending |
| Chapter 9, load at every stage and part of the fight, and from the end of Chapter 8 | all correct |
| Chapter 9, simulated controller: calling back, name plate, breaking a hold, the islands | all worked |
| Chapter 10, start to ending, on Story, Survival and Harrowing (finished build) | reached the ending; no deaths on Story, four to eight on Survival, all in the way out |
| Chapter 10, both choices about the Root, and with a wrong door opened each time | reached the ending |
| Chapter 10, Harrowing | the way out took eleven deaths by script, after it was made easier |
| Chapter 10 and the epilogue, load at 23 points, and from the end of the chapter before | all correct |
| The epilogue, start to the scene after the credits | reached the ending |
| Chapter 10 and the epilogue, simulated controller: jars, goodbyes, the wall, the wheel, the boat, bellows, anvil, lettering, skipping a scene | all worked |
| Both new places, walked from the whole road map | every name, paper and person can be reached |
| Chapter 10 and epilogue triangles drawn, medium quality | 199,000 to 607,000 |
| Chapters 1 to 9 again on the 0.15.0 build | all reached their endings. Chapter 2 did on a second run; on the first the script stood under the edge of the dock and kept trying to climb it, where a person can walk away |
| End of Chapter 7 into Chapter 8, a new save and one made in 0.12.0 | gear and choice carried over |
| A simulated controller: title, settings and its sliders, new game, skipping a scene, walking, every action, satchel, journal, map, whole road, unplugging | all work |
| Chapter 4, start to ending, telling Ruth (finished build, Survival) | reached the ending, no deaths; other runs died once in the siege |
| Chapter 4, start to ending, keeping it from her, four other jobs (finished build, Story) | reached the ending, no deaths |
| The Yoke, Harrowing | beaten after one death |
| Chapter 4, save and load at every stage | all correct |
| Chapter 3 gear and choices into Chapter 4 | carried over |
| Triangles drawn, a full room in the siege | 770,000 on High, was 1,130,000 before outlines and shadows were lightened |
| Cover: low, tall, leaning out, a ball stopped, leaving | works; places to take it found in all four chapters |
| Mud: put on, lie still, a man standing within four paces who is not told | he does not notice; tried in Chapters 2 and 4, offered in 1 and 3 |
| Auto aim on touch: Fire tapped without looking | one Hollow at 8 and at 14 paces and three at once all put down; 13 of 17 pistol shots hit |
| Chapter 1 ending, continue to Chapter 2, die, get up, quit, continue | all correct |
| Going back and forth between chapters | memory stays level |
| New game to ending in first person | reached the ending, one death, at the Warden |
| Every situation the music answers to | the right piece each time; loops join within the size of the coding noise |
| Music slider | changes music only |
| Save, page reload, continue, death, get up, quit | all correct |
| Touch: stick, look, buttons, three fingers, cancelled touch, lost focus, fast re-grabs | nothing stuck on |
| Finished build with a file dropped mid-load | retried and started |
| Finished build under strict page security rules | loads, no errors |
| Doorways of every open building | passable |
| Edges of every area, sprinting and vaulting in all directions | no way out, no falls |
| Gate shut: ways round it | none found |
| Simulated standard gamepad: move, look, strike, dodge, pause | works |

## Not tested yet

- Chapters 2 to 10 and the epilogue have not been played by hand, and nothing has been measured on a real phone or a real graphics card.
- **No frame rate is claimed.** The container draws in software, so its speed says nothing about a phone. The game lowers its own resolution to protect frame rate, and F3 shows the real number.
- A physical gamepad.

## Known limits

- Dialogue is subtitles only; there are no recorded voices.
- Collision is the game's own (upright boxes and cylinders), not Rapier. It is smaller, repeatable and fast on phones, but nothing in the world tumbles freely.
- Faces move simply. Cloth does not simulate.
- The automatic player skips exploring, so its time (about 10 minutes) is shorter than a person's will be.

## 0.15.1 (29 December 2026)

On the finished build, by script: Chapter 1, Chapter 9 and the epilogue to their endings, a Chapter 10 scene shot by shot, first person, a fight. Forge at the start: 526,542 triangles a frame against 510,428 before, 291 draw calls both times. Not checked: Chapters 2 to 8 and the rest of 10 again, a real phone, a physical controller, play by hand, frame rate.

## 0.15.2 (30 December 2026)

On the finished build, by script: Chapter 1 and the epilogue to their endings, a Chapter 10 scene shot by shot, first person. Blink, talk, shout, anger and fear looked at one by one, in daylight and at dusk. Not checked: Chapters 2 to 10 again from start to finish, a real phone, a physical controller, play by hand, frame rate.

## 0.16.0 (30 December 2026)

On the finished build, by script: the prologue, Chapter 1 and the epilogue to their endings, no errors. The eighteen new heads looked at one by one in the game's light: calm, talking with the mouth wide, blinking, angry and afraid. Not checked yet: Chapters 2 to 10 again (they are replayed when everybody is redrawn), a real phone, a physical controller, play by hand, frame rate.

## 0.17.0 (30 December 2026)

On the finished build, by script, with everybody redrawn: the prologue and Chapters 1 to 10 and the epilogue, each played to its ending with no errors. Then Chapters 1, 4, 6, 10 once more after the change to how people are loaded. Every face looked at in the game's light, close; kill scenes with the knife, from behind, and the release of a Hollow; hats and headwraps; groups in Chapters 3, 4 and 6. Dearest view among the most people, old heads against new: Chapter 4 934,000 triangles against 948,000 and 405 draw calls against 475, Chapter 6 504,000 against 549,000 and 274 against 295, the epilogue 518,000 against 515,000 and 311 against 353. Not checked: a real phone, a physical controller, play by hand, frame rate.
