# eff1gy samle

[![downloads](https://img.shields.io/github/downloads/graypfroot/eff1gy-samle/total?label=downloads)](https://github.com/graypfroot/eff1gy-samle/releases) [![latest downloads](https://img.shields.io/github/downloads/graypfroot/eff1gy-samle/latest/total?label=latest%20release%20downloads)](https://github.com/graypfroot/eff1gy-samle/releases/latest) [![release](https://img.shields.io/github/v/release/graypfroot/eff1gy-samle?label=version)](https://github.com/graypfroot/eff1gy-samle/releases/latest) [![release date](https://img.shields.io/github/release-date/graypfroot/eff1gy-samle?label=released)](https://github.com/graypfroot/eff1gy-samle/releases/latest) [![stars](https://img.shields.io/github/stars/graypfroot/eff1gy-samle?style=flat)](https://github.com/graypfroot/eff1gy-samle/stargazers) [![forks](https://img.shields.io/github/forks/graypfroot/eff1gy-samle?style=flat)](https://github.com/graypfroot/eff1gy-samle/forks) [![watchers](https://img.shields.io/github/watchers/graypfroot/eff1gy-samle?style=flat)](https://github.com/graypfroot/eff1gy-samle/watchers) [![issues](https://img.shields.io/github/issues/graypfroot/eff1gy-samle)](https://github.com/graypfroot/eff1gy-samle/issues) [![closed issues](https://img.shields.io/github/issues-closed/graypfroot/eff1gy-samle)](https://github.com/graypfroot/eff1gy-samle/issues?q=is%3Aclosed) [![last commit](https://img.shields.io/github/last-commit/graypfroot/eff1gy-samle)](https://github.com/graypfroot/eff1gy-samle/commits/main) [![commits](https://img.shields.io/github/commit-activity/m/graypfroot/eff1gy-samle)](https://github.com/graypfroot/eff1gy-samle/commits/main) [![license](https://img.shields.io/github/license/graypfroot/eff1gy-samle)](https://github.com/graypfroot/eff1gy-samle/blob/main/LICENSE) [![language](https://img.shields.io/github/languages/top/graypfroot/eff1gy-samle)](https://github.com/graypfroot/eff1gy-samle) [![repo size](https://img.shields.io/github/repo-size/graypfroot/eff1gy-samle)](https://github.com/graypfroot/eff1gy-samle)

*the collection.* (samle is norwegian for collect)

point it at all your saves and it shows you your whole living dex in one place. what you have, which game and box it's in, and what's still missing. nothing to tick off by hand, it just reads your games.

## download

| | |
|-|-|
| windows | [Samle-Setup.exe](https://github.com/graypfroot/eff1gy-samle/releases/latest/download/Samle-Setup.exe) |
| mac (intel and apple silicon) | [Samle-mac.dmg](https://github.com/graypfroot/eff1gy-samle/releases/latest/download/Samle-mac.dmg) |
| ubuntu, debian, mint, pop!_os | [Samle-ubuntu.deb](https://github.com/graypfroot/eff1gy-samle/releases/latest/download/Samle-ubuntu.deb) |
| any other linux | [Samle-linux.AppImage](https://github.com/graypfroot/eff1gy-samle/releases/latest/download/Samle-linux.AppImage) |

windows and linux update themselves, samle shows a restart button when a new one's ready. mac just tells you there's a new version and links you here. the mac app isn't signed by apple, so the first time, right-click it and pick open.

> **Not for competitive play.** Eff1gy does not approve of cheating in competitive games. Do not use genned pokemon in competitive play.

## what it does

- reads every main game from red and blue to legends: z-a. from files, your emulators, or straight off your 3ds and switch with [eff1gy link](https://github.com/graypfroot/eff1gy/wiki/Eff1gy-Link)
- your [arca](https://github.com/graypfroot/eff1gy-arca) bank shows up by itself
- for everything you're missing it tells you how to get it. evolve the haunter you left in x, catch it in wayward cave, breed the one you have, or which game it's in if you don't own one that has it
- play a bit, come back, and it already knows what's new
- shinies only, missing only, and search
- swap lists with a friend and it tells you when they've got a spare
- it can only read. there's no code in here that writes to a save

the first time you open it, samle asks if you want the [animated sprites](https://github.com/graypfroot/eff1gy-samle-animations). that's about 520 mb, it restarts once they're in, and after that it never needs to get them again. say no and you get still pictures, the button to get them later is in the top right.

## keys

arrows walk around, page up and page down go to the next region, home and end go to the ends. ctrl + and - zoom, ctrl 0 puts it back.

## running it

```
git clone --recursive https://github.com/graypfroot/eff1gy-samle
cd eff1gy-samle
npm install
npm run dev
```

in the browser you get still pictures unless you run `node scripts/fetch-hd.mjs` first, which grabs about 500 mb of animations. for the desktop app leave that running and run `npm run app:dev` next to it.

## the other apps

- [eff1gy](https://github.com/graypfroot/eff1gy) is the save editor all of this is built on
- [eff1gy arca](https://github.com/graypfroot/eff1gy-arca) is the bank
- [eff1gy bytte](https://github.com/graypfroot/eff1gy-bytte) does the trades

## credits

the pictures and animations are from pokémon home, © nintendo, creatures and game freak, by way of [pokeapi](https://github.com/PokeAPI/sprites) and [wikidex](https://www.wikidex.net). evolutions are from [@pkmn/dex](https://github.com/pkmn/ps), and the gen 1 and 2 places are out of [pret](https://github.com/pret)'s disassemblies. she's from bob's burgers, © fox. fan project, nothing here is for sale.

gpl-3.0, same as eff1gy.
