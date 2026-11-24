#!/usr/bin/env python3
"""Validate the source-grounded DexDeck V2 RDF schema and trivia coverage.
Run: python scripts/validate_ontology.py
"""
from pathlib import Path
import json
import re
from rdflib import Graph, Namespace, RDF, OWL

ROOT = Path(__file__).resolve().parents[1]
POKE = Namespace('https://example.org/pokemon/')
BASE = ROOT / 'ontology/pokemon.ttl'
DATA = ROOT / 'data/source/tree_colors_gen1.json'
g = Graph().parse(BASE, format='turtle')
colors = json.loads(DATA.read_text(encoding='utf-8'))

assert len(g) == 3871, f'Unexpected triple count: {len(g)}'
assert not list(g.triples((None, POKE.scienceNote, None)))
assert not list(g.triples((POKE.scienceNote, None, None)))
assert len(set(g.subjects(POKE.nationalPokedexNumber, None))) == 151
assert len(list(g.triples((None, POKE.hasEvolution, None)))) == 72
assert len(list(g.triples((None, POKE.classifiedUnder, None)))) == 151
assert len(list(g.triples((None, POKE.inspiredBy, None)))) == 207
assert len(list(g.triples((None, OWL.propertyChainAxiom, None)))) == 1
assert len(colors) == 150
assert all(re.fullmatch(r'#[0-9a-fA-F]{6}', row['hex']) for row in colors.values())

for pokemon in set(g.subjects(POKE.nationalPokedexNumber, None)):
    number = int(g.value(pokemon, POKE.nationalPokedexNumber))
    color = g.value(pokemon, POKE.colorCategory)
    hexcode = g.value(pokemon, POKE.colorHex)
    if number == 151:
        assert color is None and hexcode is None, 'Mew has no color in the source tree'
    else:
        source = colors[str(number).zfill(4)]
        assert str(color) == source['colour'], number
        assert str(hexcode) == source['hex'], number

print(f'OK: {len(g):,} RDF triples; 151 Pokémon; 72 evolution records; 150 source colors')
print('OK: 151 taxonomy links; 207 inspiration links; scienceNote removed')
print('OK: OWL evolvesTo property-chain axiom preserved')
