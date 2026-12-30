# The Unbound: Northbound

**Freedom is worth surviving for.**

A survival horror game, in first or third person, for desktop and phone browsers, set in Louisiana, Mississippi and Tennessee in 1857. Isaiah Freeman, 32, an enslaved blacksmith, breaks out of Ashcroft Plantation on the night something under it wakes. By Deezil Greezil Entertainment.

This repository holds Chapter 1, *The Breaking*, from the forge to the fence line, with a playable prologue, Chapter 2, *Blood in the Bayou*, from the wet wood to the far bank, Chapter 3, *Follow the North Star*, from a hungry road in Mississippi to the last hill before Tennessee, Chapter 4, *Sanctuary*, a day and a night at Ruth Bell's church, Chapter 5, *The Auction*, one night in the river town of Mercy Landing, Chapter 6, *The Congregation*, a day and a night in a Tennessee settlement where nobody dies, Chapter 7, *The Crossing*, one night at a landing on the Ohio River, Chapter 8, *The Foundry*, one night in a Kentucky ironworks, Chapter 9, *The Last Master*, the old workings underneath it, Chapter 10, *Unbound*, the doctor's rooms, a house in a boy's head and the way out to the river, and the epilogue, *A Name of His Own*, a day in Canada West. The story of Northbound is complete. Every finished place stays open afterwards, from one map of the whole road. Current version: **0.16.0**.

The game is for mature players. It shows slavery, violence and body horror. The monsters are invented; slavery was not, and the game never offers the monsters as its reason.

## Run it

```
npm install
npm run dev      # play while editing
npm run build    # writes the finished game to dist/
```

`dist/` is plain files. Any static host works.

## Controls

| | Keyboard and mouse | Gamepad | Phone |
|---|---|---|---|
| Move, look | WASD, mouse | sticks | left thumb, drag on the right |
| Sprint | Shift | left stick press | push the stick past its ring |
| Strike or fire | left mouse | right trigger | hammer button |
| Heavy blow, finish | V | right bumper | split hammer button |
| Aim a gun, guard with the hammer | right mouse | left trigger | crosshair or shield |
| Step aside, roll or vault | Space | B | curved arrow |
| First or third person | X | pad left | eye button |
| Crouch | C | right stick press | chevron |
| Use, break a grip | E | A | hand |

Every key can be changed in Settings. Press F3, or add `?debug` to the address, for frame rate, enemy states and collision counts.

## Where things are

- `src/core` settings, saves, loading, debug
- `src/render` renderer, sky, fog, light, rain, particles
- `src/world` terrain, buildings, plants, collision, pathfinding
- `src/actors` player, camera, animation, enemies, the Warden
- `src/game` items, pursuit, story, scenes, chapter flow
- `src/input`, `src/audio`, `src/ui`
- `tests/bot.js` the automatic player
- `tools` the scripts that build the characters, props, music and sounds

More: [checklist](docs/CHECKLIST.md) · [release notes](docs/RELEASE_NOTES.md) · [testing and limits](docs/TESTING.md) · [assets and licences](docs/ASSETS.md) · [soundtrack](docs/SOUNDTRACK.md) · [franchise bible](docs/BIBLE.md)
