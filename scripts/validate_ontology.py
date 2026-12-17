#!/usr/bin/env python3
# This  goes through pokemon.ttl and makes sure everything is structured
# correctly, from Pokemon attributes to habitat relationships. It also
# catches things like missing habitat definitions, invalid references,
# or unexpected changes to the data. Overall just a quick check to keep our knowledge graph consistent and reliable.
from pathlib import Path
import json
import re
from rdflib import Graph, Namespace, RDF, RDFS, OWL
from rdflib.plugins.parsers.notation3 import BadSyntax

ROOT = Path(__file__).resolve().parents[1]
POKE = Namespace('https://example.org/pokemon/')
BASE = ROOT / 'ontology/pokemon.ttl'
DATA = ROOT / 'data/source/tree_colors_gen1.json'

#syntax checking of ttl file
try:
    g = Graph().parse(BASE, format='turtle')
except BadSyntax as e:
    print(f"Turtle syntax error near line {e.lines + 1}")
    print(f"Reason: {e._why}")
    raise SystemExit(1)
colors = json.loads(DATA.read_text(encoding='utf-8'))

#checking static counts of all our triples, helps with new additional data
assert len(g) >= 3871, f'Unexpected triple count: {len(g)}'
assert not list(g.triples((None, POKE.scienceNote, None)))
assert not list(g.triples((POKE.scienceNote, None, None)))
assert len(set(g.subjects(POKE.nationalPokedexNumber, None))) == 151
assert len(list(g.triples((None, POKE.hasEvolution, None)))) == 72
assert len(list(g.triples((None, POKE.classifiedUnder, None)))) == 151
assert len(list(g.triples((None, POKE.inspiredBy, None)))) == 207
assert len(list(g.triples((None, OWL.propertyChainAxiom, None)))) == 1
assert len(colors) == 150
assert all(re.fullmatch(r'#[0-9a-fA-F]{6}', row['hex']) for row in colors.values())
habitat_links = list(g.triples(
    (None, POKE.inhabits, None)
))

# Check all habitat references
missing_habitats = set()

for pokemon, _, habitat in habitat_links:
    assert (pokemon, POKE.nationalPokedexNumber, None) in g

    if (habitat, RDF.type, POKE.Habitat) not in g:
        missing_habitats.add(habitat)

# Report every missing habitat declaration
if missing_habitats:
    print("\nMissing habitat declarations:")

    for habitat in sorted(missing_habitats, key=str):
        print(f"  - {habitat.n3(g.namespace_manager)}")

    raise AssertionError(
        f"{len(missing_habitats)} habitats are not declared"
    )

# Check habitat labels
for _, _, habitat in habitat_links:
    assert (habitat, RDFS.label, None) in g

print(f"OK: {len(habitat_links)} habitat relationships validated")

#checking for any missing or invalid properties of pokemon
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
