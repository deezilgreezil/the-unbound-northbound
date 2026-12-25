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

- Chapter 2 has not been played by hand, and nothing has been measured on a real phone or a real graphics card.
- **No frame rate is claimed.** The container draws in software, so its speed says nothing about a phone. The game lowers its own resolution to protect frame rate, and F3 shows the real number.
- A physical gamepad.

## Known limits

- Dialogue is subtitles only; there are no recorded voices.
- Collision is the game's own (upright boxes and cylinders), not Rapier. It is smaller, repeatable and fast on phones, but nothing in the world tumbles freely.
- Faces move simply. Cloth does not simulate.
- The automatic player skips exploring, so its time (about 10 minutes) is shorter than a person's will be.
