import type { PokemonFact, QuizConfig, TriviaCategory, TriviaQuestion } from '../types.ts';

type Category = Exclude<TriviaCategory, 'all'>;
type QuestionKind = 'typing' | 'species' | 'levelChoice' | 'methodChoice' | 'origins';

interface DraftQuestion {
  kind: QuestionKind;
  category: Category;
  subject: number;
  prompt: string;
  answer: string;
  distractors: string[];
  explanation: string;
  reference: string;
}

const ALL_CATEGORIES: Category[] = ['types', 'species', 'evolution', 'inspiration'];
const OPTION_COUNT = 4;
const unique = <T,>(items: T[]) => [...new Set(items)];
const typeDisplay = (pokemon: PokemonFact) => pokemon.types.join(' / ');
/** Gameplay heuristics only: colour-to-type associations are NOT ontology facts. */
const COLOR_TYPE_PRIORS: Record<string, string[]> = {
  purple: ['Psychic', 'Ghost', 'Poison', 'Fairy', 'Dark'],
  lavender: ['Psychic', 'Fairy', 'Ghost', 'Poison'],
  pink: ['Fairy', 'Psychic', 'Normal', 'Poison'],
  red: ['Fire', 'Fighting', 'Dragon', 'Dark'],
  orange: ['Fire', 'Ground', 'Fighting', 'Electric'],
  yellow: ['Electric', 'Psychic', 'Fairy', 'Ground'],
  green: ['Grass', 'Bug', 'Poison', 'Dragon'],
  teal: ['Water', 'Grass', 'Ice', 'Psychic'],
  blue: ['Water', 'Ice', 'Flying', 'Dragon'],
  black: ['Dark', 'Ghost', 'Poison', 'Steel'],
  white: ['Ice', 'Normal', 'Fairy', 'Steel'],
  grey: ['Steel', 'Rock', 'Ground', 'Psychic'],
  ash: ['Steel', 'Rock', 'Ghost'],
  brown: ['Ground', 'Rock', 'Normal', 'Fighting'],
  beige: ['Normal', 'Ground', 'Fairy'],
  mud: ['Ground', 'Rock', 'Poison'],
};

function colorTypePriors(p: PokemonFact): Map<string, number> {
  const weights = new Map<string, number>();
  const tokens = p.colorCategory?.toLowerCase().split('/').map(x => x.trim()) ?? [];
  tokens.forEach((token, index) => {
    const types = COLOR_TYPE_PRIORS[token] ?? [];
    types.forEach((type, i) => {
      weights.set(type, Math.max(weights.get(type) ?? 0, (types.length - i) * (index === 0 ? 3.5 : 1.5)));
    });
  });
  return weights;
}
const classNameOf = (method: string): string => ({
  Leveling: 'leveling up', Trading: 'trading', Firestone: 'a Fire Stone',
  Waterstone: 'a Water Stone', ThunderStone: 'a Thunder Stone',
  LeafStone: 'a Leaf Stone', MoonStone: 'a Moon Stone',
} as Record<string, string>)[method] ?? method;

/** Fisher–Yates shuffle. RNG injection keeps gameplay tests reproducible. */
export function shuffled<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function colorOverlap(a: PokemonFact, b: PokemonFact): number {
  if (!a.colorCategory || !b.colorCategory) return 0;
  if (a.colorCategory === b.colorCategory) return 2;
  const aTokens = new Set(a.colorCategory.toLowerCase().split('/').map(x => x.trim()));
  return b.colorCategory.toLowerCase().split('/').some(x => aTokens.has(x.trim())) ? 1 : 0;
}

function sharedTypes(a: PokemonFact, b: PokemonFact): number {
  return a.types.filter(t => b.types.includes(t)).length;
}

function sharedTaxonomy(a: PokemonFact, b: PokemonFact): number {
  let depth = 0;
  for (let i = 0; i < Math.min(a.taxonomy.length, b.taxonomy.length); i++) {
    if (a.taxonomy[i] !== b.taxonomy[i]) break;
    depth++;
  }
  return depth;
}

function sharedInspiration(a: PokemonFact, b: PokemonFact): boolean {
  return a.inspirations.some(x => b.inspirations.includes(x));
}

/** Loose Pokédex-word associations used ONLY to rank wrong answer choices. */
const SPECIES_TYPE_THEMES: Record<string, string[]> = {
  Fire: ['flame', 'spitfire', 'dragon', 'fire horse'],
  Water: ['fish', 'sea', 'turtle', 'shell', 'bubble', 'crab', 'duck', 'goldfish'],
  Grass: ['seed', 'weed', 'flower', 'vine', 'flycatcher', 'coconut'],
  Poison: ['poison', 'snake', 'cobra', 'gas', 'sludge', 'mushroom'],
  Electric: ['lightning', 'electric', 'magnet', 'mouse'],
  Psychic: ['psi', 'hypnosis', 'barrier', 'mysterious', 'genetic'],
  Dragon: ['dragon', 'lizard', 'flame', 'snake'],
  Bug: ['insect', 'bug', 'cocoon', 'butterfly', 'bee', 'moth', 'mantis', 'beetle'],
  Rock: ['rock', 'fossil', 'megaton', 'stone'],
  Ground: ['mole', 'rock', 'snake', 'drill', 'megaton'],
  Ghost: ['shadow', 'gas', 'mysterious'],
  Ice: ['freeze', 'sea', 'sea lion'],
  Fighting: ['punching', 'kicking', 'superpower', 'pig monkey'],
  Flying: ['bird', 'beak', 'butterfly', 'bat', 'twin bird', 'triple bird'],
  Fairy: ['fairy', 'balloon', 'mysterious'],
  Normal: ['mouse', 'ball', 'classy cat', 'puppy', 'wild bull'],
};

function levenshtein(a: string, b: string): number {
  const previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous.splice(0, previous.length, ...current);
  }
  return previous[b.length];
}

function pickRanked(
  candidates: { value: string; score: number }[],
  count: number,
  random: () => number,
  selected: string[] = [],
): string[] {
  const seen = new Set(selected);
  const ranked = unique(candidates.map(x => x.value)).map(value => ({
    value,
    score: Math.max(...candidates.filter(x => x.value === value).map(x => x.score)) + random() * 1.3,
  })).filter(c => !seen.has(c.value)).sort((a, b) => b.score - a.score);
  for (const item of ranked) {
    if (selected.length >= count) break;
    selected.push(item.value);
    seen.add(item.value);
  }
  return selected.length === count ? selected : [];
}

/**
 * Color-aware, type-aware alternative answers.
 * Potential combinations may be plausible but unrepresented among Gen I
 * Pokémon; they are distractors, NEVER asserted facts about any Pokémon.
 */
export function generateTypeDistractors(p: PokemonFact, all: PokemonFact[], random: () => number = Math.random): string[] {
  const answer = typeDisplay(p);
  const others = all.filter(x => x.number !== p.number);
  const actual = new Set(others.map(typeDisplay));
  const palettePeers = others.filter(x => colorOverlap(p, x) > 0);
  const peers = palettePeers.length >= 3 ? palettePeers : others.filter(x => sharedTaxonomy(p, x) >= 2 || sharedTypes(p, x) > 0);
  const typeUniverse = unique(all.flatMap(x => x.types));
  const colorFrequency = new Map<string, number>();
  const colorPriors = colorTypePriors(p);
  for (const peer of peers) {
    for (const type of peer.types) colorFrequency.set(type, (colorFrequency.get(type) ?? 0) + colorOverlap(p, peer) + 1);
  }
  const popular = typeUniverse.sort((a, b) => ((colorPriors.get(b) ?? 0) + Math.log2(1 + (colorFrequency.get(b) ?? 0)) * 2) - ((colorPriors.get(a) ?? 0) + Math.log2(1 + (colorFrequency.get(a) ?? 0)) * 2));
  const sourceCombos = new Set<string>([...actual, ...popular]);
  for (const existingType of p.types) {
    for (const candidateType of popular.slice(0, 13)) {
      if (existingType === candidateType) continue;
      sourceCombos.add([existingType, candidateType].sort().join(' / '));
    }
  }
  // Confusing combinations among colors common to the depicted Pokémon.
  for (const a of popular.slice(0, 7)) {
    for (const b of popular.slice(0, 7)) {
      if (a !== b) sourceCombos.add([a, b].sort().join(' / '));
    }
  }
  const candidates = [...sourceCombos].filter(x => x !== answer).map(value => {
    const types = value.split(' / ');
    const overlap = types.filter(t => p.types.includes(t)).length;
    const nColor = types.reduce((total, t) => total + (colorFrequency.get(t) ?? 0), 0);
    const nActual = actual.has(value) ? 1 : 0;
    const nColorPrior = types.reduce((total, t) => total + (colorPriors.get(t) ?? 0), 0);
    const score = overlap * 8 + Math.log2(1 + nColor) * 1.7 + nColorPrior * 1.25 + nActual * 2 + (types.length === p.types.length ? 1 : 0);
    return { value, score };
  });
  if (p.types.length === 1) {
    // A mono-type question mixes a deceptive alternate mono-type with convincing duals.
    const mono = pickRanked(candidates.filter(c => !c.value.includes(' / ')), 1, random);
    const dualWithCorrect = pickRanked(candidates.filter(c => c.value.includes(' / ') && c.value.split(' / ').includes(p.types[0])), 1, random, [...mono]);
    return pickRanked(candidates.filter(c => c.value.includes(' / ')), 3, random, [...dualWithCorrect]);
  }
  const overlapping = pickRanked(candidates.filter(c => c.value.split(' / ').some(t => p.types.includes(t))), 2, random);
  return pickRanked(candidates, 3, random, [...overlapping]);
}

export function generateSpeciesDistractors(p: PokemonFact, all: PokemonFact[], random: () => number = Math.random): string[] {
  const scored = all.filter(x => x.species !== p.species).map(x => {
    const a = p.species.replace(/ Pokémon$/, '').toLowerCase();
    const b = x.species.replace(/ Pokémon$/, '').toLowerCase();
    const edit = levenshtein(a, b);
    const lexical = edit <= 3 ? 5 - edit : (a.includes(b) || b.includes(a) ? 3 : 0);
    const sameFamily = p.evolutions.some(e => e.to === x.name) || x.evolutions.some(e => e.to === p.name);
    const thematic = p.types.flatMap(type => SPECIES_TYPE_THEMES[type] ?? [])
      .some(theme => b.includes(theme)) ? 8 : 0;
    const score = sharedTypes(p, x) * 6
      + thematic
      + Math.min(sharedTaxonomy(p, x), 4) * 1.6
      + colorOverlap(p, x) * 1.5
      + (sharedInspiration(p, x) ? 3 : 0)
      + (sameFamily ? 4 : 0)
      + lexical;
    return { value: x.species, score };
  });
  return pickRanked(scored, 3, random);
}

function generateOriginDistractors(p: PokemonFact, all: PokemonFact[], random: () => number, answer: string): string[] {
  const scored = all.filter(x => x.number !== p.number).flatMap(x => x.inspirations.map(inspiration => ({
    value: inspiration,
    score: sharedTaxonomy(p, x) * 3 + sharedTypes(p, x) * 3 + colorOverlap(p, x) * 2,
  }))).filter(x => !p.inspirations.includes(x.value) && x.value !== answer);
  return pickRanked(scored, 3, random);
}

/** Returns nearby LEVELING evolutions, excluding every candidate that evolves at the answer level. */
export function generateLevelDistractors(p: PokemonFact, level: number, all: PokemonFact[], random: () => number = Math.random): PokemonFact[] {
  const candidates = all.filter(x => x.number !== p.number)
    .map(x => ({
      pokemon: x,
      levels: x.evolutions.filter(e => e.method === 'Leveling' && e.level !== null).map(e => e.level!),
    }))
    .filter(x => x.levels.length > 0 && !x.levels.includes(level))
    .map(x => ({
      pokemon: x.pokemon,
      nearest: Math.min(...x.levels.map(n => Math.abs(n - level))),
      level: x.levels.reduce((best, n) => Math.abs(n - level) < Math.abs(best - level) ? n : best),
    }))
    // Avoid an easy question with vastly different evolution levels (e.g. 55 vs 16).
    .filter(x => x.nearest <= 7)
    .sort((a, b) => (a.nearest - b.nearest) || (sharedTypes(p, b.pokemon) - sharedTypes(p, a.pokemon)) || (random() - 0.5));
  return candidates.slice(0, 3).map(x => x.pokemon);
}

function makeDraft(kind: QuestionKind, p: PokemonFact, all: PokemonFact[], random: () => number): DraftQuestion | null {
  const others = all.filter(x => x.number !== p.number);
  const reference = `National Pokédex #${String(p.number).padStart(3, '0')}`;
  switch (kind) {
    case 'typing': {
      const distractors = generateTypeDistractors(p, all, random);
      if (distractors.length !== 3) return null;
      return {
        kind, category: 'types', subject: p.number,
        prompt: `What is ${p.name}'s exact Pokémon typing?`,
        answer: typeDisplay(p), distractors,
        explanation: `${p.name} is ${typeDisplay(p)}. The other combinations were selected to resemble its actual typing or the typings of similarly colored Pokémon.`,
        reference,
      };
    }
    case 'species': {
      const distractors = generateSpeciesDistractors(p, all, random);
      if (distractors.length !== 3) return null;
      return {
        kind, category: 'species', subject: p.number,
        prompt: `What is ${p.name}'s official Pokédex species category?`,
        answer: p.species, distractors,
        explanation: `${p.name} is called the “${p.species}” in the Pokédex. All four answer choices are real Pokédex categories.`,
        reference,
      };
    }
    case 'levelChoice': {
      const events = p.evolutions.filter(e => e.method === 'Leveling' && e.level !== null);
      if (!events.length) return null;
      const event = shuffled(events, random)[0];
      const distractors = generateLevelDistractors(p, event.level!, all, random);
      if (distractors.length !== 3) return null;
      const correctTarget = event.to;
      const nearLevels = distractors.map(x => {
        const levels = x.evolutions.filter(e => e.method === 'Leveling' && e.level !== null).map(e => e.level!);
        return `${x.name} (level ${levels.join(' / ')})`;
      });
      return {
        kind, category: 'evolution', subject: p.number,
        prompt: `Which of these Pokémon evolves at level ${event.level}?`,
        answer: p.name, distractors: distractors.map(x => x.name),
        explanation: `${p.name} evolves into ${correctTarget} at level ${event.level}. The others evolve at nearby levels: ${nearLevels.join(', ')}.`,
        reference: 'Ontology · Evolution.minimumLevel',
      };
    }
    case 'methodChoice': {
      const events = p.evolutions.filter(e => e.method !== 'Leveling');
      if (!events.length) return null;
      const event = shuffled(events, random)[0];
      const candidates = others.filter(x => x.evolutions.length > 0 && !x.evolutions.some(e => e.method === event.method))
        .map(x => ({ value: x.name, score: sharedTypes(p, x) * 5 + colorOverlap(p, x) * 2 + sharedTaxonomy(p, x) }));
      const distractors = pickRanked(candidates, 3, random);
      if (distractors.length !== 3) return null;
      const methodPhrase = event.method === 'Trading' ? 'by trading' : `using ${classNameOf(event.method)}`;
      return {
        kind, category: 'evolution', subject: p.number,
        prompt: `Which of these Pokémon evolves ${methodPhrase}?`,
        answer: p.name, distractors,
        explanation: `${p.name} evolves into ${event.to} ${methodPhrase}. The other options do not evolve via that method in the Gen I ontology.`,
        reference: 'Ontology · Evolution.evolvesVia',
      };
    }
    case 'origins': {
      if (!p.inspirations.length) return null;
      const answer = shuffled(p.inspirations, random)[0];
      const distractors = generateOriginDistractors(p, all, random, answer);
      if (distractors.length !== 3) return null;
      return {
        kind, category: 'inspiration', subject: p.number,
        prompt: `Which real-world inspiration is recorded for ${p.name}?`,
        answer, distractors,
        explanation: `The Straits Times dataset lists ${p.inspirations.join(', ')} for ${p.name}. These are design interpretations, not official Pokédex species labels.`,
        reference: 'Straits Times · Pokémon Tree of Life bulk data',
      };
    }
  }
}

function groupForCategory(category: Category, all: PokemonFact[], random: () => number): DraftQuestion[] {
  if (category === 'evolution') {
    const levels = shuffled(all, random).map(p => makeDraft('levelChoice', p, all, random)).filter((x): x is DraftQuestion => x !== null);
    const methods = shuffled(all, random).map(p => makeDraft('methodChoice', p, all, random)).filter((x): x is DraftQuestion => x !== null);
    // Prefer exact-level questions while still varying the format with stone/trade methods.
    const mixed: DraftQuestion[] = [];
    let i = 0;
    let j = 0;
    while (i < levels.length || j < methods.length) {
      for (let k = 0; k < 3 && i < levels.length; k++) mixed.push(levels[i++]);
      if (j < methods.length) mixed.push(methods[j++]);
      if (i >= levels.length && j < methods.length) mixed.push(methods[j++]);
    }
    return mixed;
  }
  const kind: QuestionKind = category === 'types' ? 'typing' : category === 'species' ? 'species' : 'origins';
  return shuffled(all, random).map(p => makeDraft(kind, p, all, random)).filter((x): x is DraftQuestion => x !== null);
}

/** Generate fresh multiple-choice rounds from verified facts in the SPARQL-exported catalog. */
export function buildQuiz(all: PokemonFact[], config: QuizConfig, random: () => number = Math.random): TriviaQuestion[] {
  if (!Number.isInteger(config.count) || config.count < 1 || config.count > 30) throw new Error('Question count must be 1–30.');
  const categories = config.category === 'all' ? ALL_CATEGORIES : [config.category];
  const groups = new Map<Category, DraftQuestion[]>(categories.map(cat => [cat, groupForCategory(cat, all, random)]));
  const selected: DraftQuestion[] = [];
  const prompts = new Set<string>();
  const subjects = new Set<number>();
  let passes = 0;

  while (selected.length < config.count && passes < config.count * 4) {
    passes++;
    let progressed = false;
    const rotation = shuffled(categories, random);
    for (const category of rotation) {
      const group = groups.get(category)!;
      // Avoid reusing a Pokémon within a round whenever possible.
      let index = group.findIndex(q => !prompts.has(q.prompt) && !subjects.has(q.subject));
      if (index === -1 && passes > 2) index = group.findIndex(q => !prompts.has(q.prompt));
      if (index === -1) continue;
      const [draft] = group.splice(index, 1);
      selected.push(draft);
      prompts.add(draft.prompt);
      subjects.add(draft.subject);
      progressed = true;
      if (selected.length >= config.count) break;
    }
    if (!progressed) break;
  }
  if (selected.length < config.count) {
    throw new Error(`Could only generate ${selected.length} of ${config.count} ${config.category} questions.`);
  }
  return selected.map((draft, index) => {
    const options = shuffled([draft.answer, ...draft.distractors], random);
    if (options.length !== OPTION_COUNT || new Set(options).size !== OPTION_COUNT || options.filter(o => o === draft.answer).length !== 1) {
      throw new Error(`Invalid multiple-choice options for ${draft.prompt}`);
    }
    return {
      id: `q-${index + 1}`,
      category: draft.category,
      subjectNumber: draft.subject,
      spriteMode: draft.kind === 'levelChoice' || draft.kind === 'methodChoice' ? 'choices' : 'subject',
      prompt: draft.prompt,
      options,
      answer: draft.answer,
      explanation: draft.explanation,
      reference: draft.reference,
    };
  });
}

export function isCorrect(question: TriviaQuestion, selected: string): boolean {
  return question.answer === selected;
}
