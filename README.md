# eff1gy samle

*the collection.* (samle is norwegian for collect)

point it at all your saves and it shows you your whole living dex in one place. what you have, which game and box it's in, and what's still missing. nothing to tick off by hand, it just reads your games.

> **Not for competitive play.** Eff1gy does not approve of cheating in competitive games. Do not use genned pokemon in competitive play.

## what it does

- reads every main game from red and blue to legends: z-a. from files, your emulators, or straight off your 3ds and switch with [eff1gy link](https://github.com/graypfroot/eff1gy/wiki/Eff1gy-Link)
- your [arca](https://github.com/graypfroot/eff1gy-arca) bank shows up by itself
- for everything you're missing it tells you how to get it. evolve the haunter you left in x, catch it in wayward cave, breed the one you have, or which game it's in if you don't own one that has it
- play a bit, come back, and it already knows what's new
- shinies only, missing only, and search
- swap lists with a friend and it tells you when they've got a spare
- it can only read. there's no code in here that writes to a save

## keys

arrows walk around, page up and page down go to the next region, home and end go to the ends. ctrl + and - zoom, ctrl 0 puts it back.

## running it

```
git clone --recursive https://github.com/graypfroot/eff1gy-samle
cd eff1gy-samle
npm install
node scripts/fetch-hd.mjs
npm run dev
```

fetch-hd gets the animations, they're about 500 mb so they're not in here. without them you get still pictures. for the desktop app leave that running and run `npm run app:dev` next to it.

## the other apps

- [eff1gy](https://github.com/graypfroot/eff1gy) is the save editor all of this is built on
- [eff1gy arca](https://github.com/graypfroot/eff1gy-arca) is the bank
- [eff1gy bytte](https://github.com/graypfroot/eff1gy-bytte) does the trades

## credits

the pictures and animations are from pokémon home, © nintendo, creatures and game freak, by way of [pokeapi](https://github.com/PokeAPI/sprites) and [wikidex](https://www.wikidex.net). evolutions are from [@pkmn/dex](https://github.com/pkmn/ps), and the gen 1 and 2 places are out of [pret](https://github.com/pret)'s disassemblies. she's from bob's burgers, © fox. fan project, nothing here is for sale.

gpl-3.0, same as eff1gy.
