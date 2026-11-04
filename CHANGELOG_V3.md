# DexDeck V3 — PokéSprite integration

- Linked 151 Gen I standard-form Pokémon to PokéSprite Gen 8 regular PNG sprites in Turtle (`poke:spriteUrl`).
- Exported URLs from the Turtle file into `src/data/pokemon.json`; all existing facts and OWL evolution rules retained.
- Added one reusable `<PokemonSprite>` UI component with pixel-sharp scaling and graceful image-failure fallback.
- Added Pokémon sprites to home hero, quiz category cards, subject-oriented questions and all four Pokémon-name choices on evolution questions.
- Added an optional collapsible Pokédex gallery displaying all 151 sprite assignments.
- Added an optional downloader for offline use (`npm run sprites:download`, then `VITE_USE_LOCAL_SPRITES=true`).
- The ZIP does not contain PNG binaries: remote GitHub image URLs work online; downloader saves assets locally.
- Sprite copyright acknowledged in README.
- OWL reasoning is still deferred.
