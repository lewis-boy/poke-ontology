# PokeChannel — Gen I Pokémon Trivia

A React + Vite + TypeScript interactive trivia game powered by a Pokemon Generation I RDF knowledge graph. This version contains information about all 151 original Generation I Pokémon.

Unlike traditional trivia games that rely on predefined questions and answers, PokeChannel dynamically generates questions from structured Pokémon knowledge.

The goal of this project is to demonstrate how RDF, OWL, SPARQL and LLM-generated triples can be used alongside knowledge-based algorithms to develop an interactive and entertaining application.

## PokeChannel Project Features

- Knowledge graph representing all 151 Generation I Pokémon.
- Approximately > 3,800 RDF triples and 72 evolution records.
- Five different playable trivia modes. One in progress habitat game mode.
- Customizable quiz lengths of 5, 10, or 15 questions.
- Dynamic question generation with challenging distractors as incorrect answers.
- Immediate answer feedback and explanations.
- Score, streak, and personal best tracking.
- Pokémon sprite illustrations.
- Automated ontology validation and trivia engine testing.

## Run locally

Clone the repository:

```bash
git clone https://github.com/lewis-boy/poke-ontology.git
cd poke-ontology
```
Install dependencies and start the application:
Requires Node.js **22.6.0+** and npm.

```bash
npm install
npm run dev
```

Open the Vite address in your terminal, usually **http://localhost:5173**.

For a production build and test run:

```bash
npm run build
npm run test:engine
```

Python and RDFLib are only required when modifying, validating, or re-exporting the ontology.

## How to Play

1. Select a trivia category from the homepage.
2. Choose 5, 10, or 15 questions for the current round.
3. Click **Let's play** to begin the quiz.
4. Select one of the four available answers.
5. Review the answer explanation and move on to the next question.
6. View your final score and performance at the end of the quiz round.

Your personal best score is stored locally in your browser.

### Trivia Categories

| Category | Description |
| --- | --- |
| Mixed Adventure | A combination of questions from all four specialist categories. |
| Pokémon Typing | Identify a Pokémon's elemental/physical type. |
| Pokédex Species | Identify official Pokédex species categories. |
| Evolutions | Identify evolution levels, stones, and trading requirements. |
| Hidden Origins | Identify real world inspirations behind Pokémon designs. |
|Pokemon Habitats | Work In Progress |

## How It Works

The application transforms structured Pokémon knowledge into dynamically generated trivia questions through the following steps:

1. **Data Collection:** Pokémon facts are collected from external sources, while the LLM assists with extracting additional relationships from Pokédex descriptions and using schema-guided generation of triples.

2. **Knowledge Representation:** The collected information is organized into an RDF/OWL ontology, with SKOS used to represent hierarchical taxonomy relationships.

3. **Knowledge Extraction:** Python, RDFLib, and SPARQL are used to retrieve information from the ontology and export it into a structured JSON dataset.

4. **Question Generation:** The TypeScript trivia engine uses question templates, heuristic algorithms, similarity scoring, and constraint based filtering to generate questions and fake answer distractors.

5. **Frontend Application:** React, TypeScript, and Vite provide an interactive interface for selecting categories, answering questions, receiving feedback, and tracking scores.

## Pokémon Habitat Knowledge (Work in Progress)


## Pokémon Habitat Knowledge (Work in Progress)

We're expanding the ontology with Pokémon habitat
relationships extracted from Pokédex descriptions.

An LLM helps identify possible `poke:inhabits`
triples from source entries.

Before adding them to the main ontology, we review
the evidence and normalize habitat names to keep
the vocabulary consistent.

For example, "deep jungles" and "humid forests"
can be grouped under the canonical habitat
`Rainforests`

The updated validator checks that habitat references
point to existing Pokémon and properly defined
habitat resources.

Habitat-based trivia is planned for a future update.
The current quiz engine does not yet generate
habitat questions.


## Current look at the ontology

![PokeChannel Gameplay](images/ontology-vis.png)

## What's changed since V1

| Area                    | V2 implementation                                                                                                                                         |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Difficulty              | Removed the Casual/Trainer/Professor switch; all questions use stronger distractors                                                                       |
| Categories              | **Mixed**, **Pokémon Typing**, **Pokédex Species**, **Evolution Lab**, **Hidden Origins**                                                                 |
| Tree of Life game mode  | Removed from the menu/question engine (taxonomy data **retained** for related-answer selection)                                                           |
| Size Matters            | Removed from the menu/question engine (height and weight **retained** in RDF)                                                                             |
| Typing choices          | Type overlap + source color + common color/type gameplay associations; includes believable mono/dual alternatives                                         |
| Pokédex Species choices | Ranks **real** Pokédex categories by shared types, taxonomy, inspirations, color, evolutionary family, similar labels, and topic-word gameplay heuristics |
| Evolution Lab           | Primarily asks **"Which of these Pokémon evolves at level N?"**; distractors evolve at other levels within 7 of N. Also includes stones/trading questions |
| Hidden Origins          | Uses source-documented motifs and picks alternatives from related taxonomy branches                                                                       |
| Source colors           | Adds `poke:colorCategory` and `poke:colorHex` for **150** base Gen I Pokémon                                                                              |
| Science notes           | Entire `poke:scienceNote` property and all **51** annotations removed from TTL                                                                            |

### Sample questions

**Typing** — What is Arbok's exact Pokémon typing?

- Psychic
- Poison / Psychic
- Ghost / Poison
- **Poison**

The first three are _gameplay distractors_, not facts asserted in the ontology. They reflect the source's `purple/grey` color label and plausible type associations.

**Pokédex Species** — What is Charmander's official Pokédex species category?

- **Lizard Pokémon**
- Flame Pokémon
- Spitfire Pokémon
- Fire Horse Pokémon

All choices are real Pokédex category labels in the graph.

**Evolution Lab** — Which of these Pokémon evolves at level 40?

- **Ponyta** (40)
- Grimer (38)
- Rhyhorn (42)
- Slowpoke (37)

The game does not show the levels before answering; these are given to illustrate why the choices are difficult. Other Pokémon also evolve at level 40, but the engine **never includes more than one correct option**.

## Data structure

```text
ontology/pokemon.ttl               RDF graph (> 3800 triples)
        │
        ├── source taxonomy, 151 Pokémon, 72 evolution records
        ├── type, species, evolutionary method, height / weight
        ├── source-backed colorCategory and colorHex (150 Pokémon)
        └── OWL evolvesTo property chain (defined, not executed)
        │
        ▼
scripts/export_graph.py             RDFLib + SPARQL export
        │
        ▼
src/data/pokemon.json              151 typed records
        │
        ▼
src/lib/quizEngine.ts              Question + plausible distractor selection
        │
        ▼
src/lib/questionSource.ts          Swappable local / API question source
        │
        ▼
src/App.tsx                       React frontend
```

Additional files:

- `data/source/tree_colors_gen1.json`: verbatim color labels and swatches extracted from the first Straits Times JSON dataset (150 standard forms, keyed by four-digit Pokédex ID).
- `scripts/validate_ontology.py`: checks source-color fidelity, the evolution axiom, and science-note removal.
- `tests/quizEngine.test.ts`: validates quiz modes, answer uniqueness, source coverage, and near-level choices.

Re-export the catalog whenever you change the TTL:

```bash
python -m pip install rdflib
python scripts/validate_ontology.py
python scripts/export_graph.py
npm run test:engine
```

The RDF graph is the data authority. The question generator currently runs in the browser over the structured JSON snapshot exported via RDFLib and SPARQL; it **does not perform live SPARQL requests yet**.

## Using the Straits Times data responsibly

The first dataset contained `colour` and `hex` values for **150 / 151 original Gen I Pokémon**. Mew did not have its own source entry, so it remains `null` for both fields. These values represent the article's **illustrative color grouping and hex swatch**, not measured or canonical dominant pixel colors. They are used _only for selecting gameplay distractors_. The game additionally applies transparent, subjective **color-to-type association heuristics** (e.g. purple may suggest Psychic or Ghost) to make choices deceptive. These heuristics are **not added to the RDF as facts**.

The species-category facts and evolution records remain separate from the newspaper's interpretive taxonomy. No new biological interpretations were invented for the graph.

Source: [Straits Times — Pokémon Tree of Life](https://www.straitstimes.com/multimedia/graphics/2026/02/pokemon-tree-of-life/index.html).

## Later: FastAPI / OWL reasoning

`src/lib/questionSource.ts` is the API boundary. To connect a future FastAPI backend, set `VITE_API_BASE_URL` in `.env.local` and provide:

```http
GET /api/quiz/questions?category=evolution&count=10
```

The endpoint should return `{ "questions": TriviaQuestion[] }` with fields `id`, `category`, `prompt`, `options`, `answer`, `explanation`, and `reference`. **FastAPI is not implemented here.** For production multiplayer scoring, answers should be checked server-side rather than shipped with questions.

OWL-RL reasoning remains a **later milestone**. The evolution property-chain axiom is preserved but not yet materialized by the local quiz generator. This will enable a demonstration of inferred vs asserted facts once we add the backend.

## Acknowledgments

This is an independent educational fan project. Pokémon is owned by its respective rights holders. No official Pokémon sprites are bundled: the hero art uses CSS geometric illustration.

## Pokémon sprite illustrations (PokéSprite)

Every original Gen I Pokémon now has a `poke:spriteUrl` literal in `ontology/pokemon.ttl` and a corresponding `spriteUrl` property in `src/data/pokemon.json`. These point to the **regular/normal-form Gen 8-style box sprites** in [msikma/pokesprite](https://github.com/msikma/pokesprite). Images are 68×56 PNG and are displayed pixel-sharp in the UI. The Gen 8 directory includes reused Gen 7 art where there is no newer sprite, according to the repository's metadata. The linked repository's Gen 8 set is its newest sprite collection; it is not a claim to include sprite artwork from newer Pokémon games.

Sprites show in the homepage, category cards, and trivia questions. For evolution questions, each Pokémon _answer option_ gets a sprite (instead of a sprite revealing the correct option in the question). Other questions show the subject Pokémon's sprite.

By default, images load from PokéSprite's raw GitHub URLs, so **internet access is required** while playing. You can store them locally instead:

```bash
python scripts/download_sprites.py
python scripts/download_sprites.py --verify
```

Copy `.env.example` to `.env` and set:

```env
VITE_USE_LOCAL_SPRITES=true
```

Restart `npm run dev` and images will load from `public/sprites/pokemon/`, falling back to GitHub if a local file is missing. The project ZIP does **not** include the PNG binaries; they can be downloaded with the script when you have an internet connection. The manifest `data/source/pokesprite_gen1_manifest.json` maps Pokédex numbers and names to the exact requested filenames.

**Image rights:** The sprite images are © Nintendo/Creatures Inc./GAME FREAK Inc. The PokéSprite repository's non-image code is MIT-licensed. These sprites should be credited and used appropriately; they are not MIT-licensed artwork. See [the repository](https://github.com/msikma/pokesprite#license).
