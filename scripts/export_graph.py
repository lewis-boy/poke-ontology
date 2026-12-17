#!/usr/bin/env python3
# This script basically acts as a bridge between our Pokemon ontology
# and the React app. It reads pokemon.ttl, uses SPARQL to grab Pokemon
# information like types, species, evolutions, and inspirations, and
# organizes everything into a JSON file that the quiz engine can use.
# It also runs a few checks to make sure important information isn't
# missing or messed up before exporting.
from __future__ import annotations

import json
from pathlib import Path
from rdflib import Graph, Namespace, RDF, RDFS
from rdflib.namespace import SKOS

# Where to read the ontology from and where to place the resultant json file
ROOT = Path(__file__).resolve().parents[1]
TTL = ROOT / "ontology" / "pokemon.ttl"
OUTPUT = ROOT / "src" / "data" / "pokemon.json"
POKE = Namespace("https://example.org/pokemon/")

#Take name at the end of an URI: https://example.org/pokemon/Bulbasaur
def local_name(node):
    return str(node).split("/")[-1].split("#")[-1]

#Finds the nicest available name for this entity, else return URI name
def label(graph, node):
    if node is None:
        return ""
    return str(graph.value(node, RDFS.label) or graph.value(node, SKOS.prefLabel) or local_name(node))

#returns array of full family tree for a taxonomy path [Animals, Vertebrates, Amphibians, Frogs]
def taxonomy_path(graph, node):
    if not node:
        return []
    path = [label(graph, node)]
    seen = {node}
    parent = graph.value(node, SKOS.broader)
    while parent and parent not in seen:
        path.append(label(graph, parent))
        seen.add(parent)
        parent = graph.value(parent, SKOS.broader)
    return list(reversed(path))


def main():
    #Grab all pokemon info from ontology and start building Pokemon entries for each one based on the info we extract from the ontology
    graph = Graph().parse(TTL, format="turtle")
    rows = graph.query("""
    PREFIX poke: <https://example.org/pokemon/>
    PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
    SELECT ?pokemon ?number ?name ?height ?weight WHERE {
      ?pokemon poke:nationalPokedexNumber ?number ;
               rdfs:label ?name ;
               poke:heightMeters ?height ;
               poke:weightKilograms ?weight .
    } ORDER BY ?number
    """)

    catalog = []
    for pokemon, number, name, height, weight in rows:
        species = graph.value(pokemon, POKE.partOfSpecies)
        taxon = graph.value(pokemon, POKE.classifiedUnder)
        types = sorted(label(graph, x) for x in graph.objects(pokemon, POKE.hasType))
        motifs = sorted({label(graph, x) for x in graph.objects(pokemon, POKE.inspiredBy)})
        #FOR EVOLUTION INFO ONLY############################################
        evolutions = []
        for event in graph.objects(pokemon, POKE.hasEvolution):
            target = graph.value(event, POKE.toPokemon)
            source = graph.value(event, POKE.fromPokemon)
            if source != pokemon or target is None:
                raise ValueError(f"Broken evolution: {event}")
            method = graph.value(event, POKE.evolvesVia)
            lvl = graph.value(event, POKE.minimumLevel)
            evolutions.append({
                "to": label(graph, target),
                "method": label(graph, method),
                "level": int(lvl) if lvl is not None else None,
            })
        evolutions.sort(key=lambda e: (e["to"], e["method"]))
        ##################################################################
        path = taxonomy_path(graph, taxon)
        color = graph.value(pokemon, POKE.colorCategory)
        color_hex = graph.value(pokemon, POKE.colorHex)
        if (color is None) != (color_hex is None):
            raise ValueError(f"Missing color partner for {name}")
        sprite_url = graph.value(pokemon, POKE.spriteUrl)
        if sprite_url is None:
            raise ValueError(f"No PokéSprite link for {name}")
        catalog.append({
            "spriteUrl": str(sprite_url),
            "number": int(number),
            "name": str(name),
            "types": types,
            "species": label(graph, species),
            "height": float(height),
            "weight": float(weight),
            "taxonomy": path,
            "inspirations": motifs,
            "colorCategory": str(color) if color is not None else None,
            "colorHex": str(color_hex) if color_hex is not None else None,
            "legendary": (pokemon, RDF.type, POKE.LegendaryPokemon) in graph,
            "mythical": (pokemon, RDF.type, POKE.MythicalPokemon) in graph,
            "evolutions": evolutions,
        })
    #MAKING SURE WE EXTRACTED ALL INFO WE WANTED
    assert len(catalog) == 151, f"Expected 151 Pokemon, found {len(catalog)}"
    assert len({p["spriteUrl"] for p in catalog}) == 151
    assert all(p["spriteUrl"].startswith("https://raw.githubusercontent.com/msikma/pokesprite/master/pokemon-gen8/regular/") and p["spriteUrl"].endswith(".png") for p in catalog)
    assert [p["number"] for p in catalog] == list(range(1, 152))
    assert all(p["types"] and p["species"] and p["taxonomy"] and p["inspirations"] for p in catalog)
    assert sum(len(p["evolutions"]) for p in catalog) == 72
    assert sum(p["legendary"] for p in catalog) == 4
    assert sum(p["mythical"] for p in catalog) == 1
    assert sum(p["colorCategory"] is not None for p in catalog) == 150
    assert next(p for p in catalog if p["number"] == 151)["colorCategory"] is None
    #FINALLY CONVERT CATALOG TO JSON AND SAVE IT
    OUTPUT.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Parsed {len(graph):,} source RDF triples")
    print(f"Exported {len(catalog)} Pokemon, {sum(len(p['evolutions']) for p in catalog)} evolution records")
    print(f"Wrote {OUTPUT} ({OUTPUT.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
