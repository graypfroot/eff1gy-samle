# Contributing

The most useful thing you can send is a good bug report. [Open an issue](https://github.com/graypfroot/eff1gy-samle/issues/new/choose), say which game and which Pokémon. Wrong or missing places are the most likely thing to find. Attaching a save helps, but it has your trainer name and ID in it, so only if you're ok with that.

Something wrong with how a save gets read? That code lives in Eff1gy, so it goes [over there](https://github.com/graypfroot/eff1gy/issues/new/choose).

## Code

```
git clone --recursive https://github.com/graypfroot/eff1gy-samle
cd eff1gy-samle
npm install
npm run dev
npm test
```

- Small pull requests are easier to say yes to. For something big, open an issue first so you don't do it for nothing.
- `npm test` and `npm run typecheck` have to pass.
- The places are in `src/data/where.json`, which comes out of `scripts/build-where.mjs`. Change the script, not the file.
- Changes to `eff1gy/` belong in the Eff1gy repo, it's only a submodule here.

## What won't get merged

- anything that writes to a save
- code or data copied from another save editor or tracker
- anything that talks to Nintendo's servers, or helps someone get around a ban
- ROMs, game dumps, console keys, or code that decrypts games
- ads, tracking, accounts, or anything you have to pay for

## License

Samle is GPLv3, and so is whatever you add to it.
