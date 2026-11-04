import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  buildQuiz, generateLevelDistractors, generateSpeciesDistractors,
  generateTypeDistractors, isCorrect,
} from '../src/lib/quizEngine.ts';
import type { PokemonFact, QuizConfig, TriviaCategory } from '../src/types.ts';

const catalog = JSON.parse(readFileSync(new URL('../src/data/pokemon.json', import.meta.url), 'utf8')) as PokemonFact[];
const byName = new Map(catalog.map(p => [p.name, p]));
const seeded = (initial: number) => {
  let seed = initial >>> 0;
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
};
const categories: TriviaCategory[] = ['all', 'types', 'species', 'evolution', 'inspiration'];

for (const category of categories) {
  for (const count of [5, 10, 15]) {
    for (const seed of [7, 31, 90210]) {
      test(`${category}, ${count} questions, seed ${seed}: valid competitive round`, () => {
        const config: QuizConfig = { category, count };
        const qs = buildQuiz(catalog, config, seeded(seed));
        assert.equal(qs.length, count);
        assert.equal(new Set(qs.map(q => q.prompt)).size, count, 'Duplicate question prompts');
        for (const q of qs) {
          assert.equal(q.options.length, 4);
          assert.equal(new Set(q.options).size, 4);
          assert.equal(q.options.filter(o => isCorrect(q, o)).length, 1);
          assert.ok(q.prompt && q.explanation && q.reference);
          if (category !== 'all') assert.equal(q.category, category);
          assert.ok(!('difficulty' in q));
          assert.ok(!['taxonomy', 'stats'].includes(q.category));

          if (q.category === 'types') {
            const name = q.prompt.match(/^What is (.*)'s exact Pokémon typing\?$/)?.[1];
            const target = byName.get(name ?? '');
            assert.ok(target, `Unrecognized type-question target: ${q.prompt}`);
            assert.equal(q.answer, target.types.join(' / '));
          }
          if (q.category === 'species') {
            const name = q.prompt.match(/^What is (.*)'s official Pokédex species category\?$/)?.[1];
            const target = byName.get(name ?? '');
            assert.ok(target, `Unrecognized category target: ${q.prompt}`);
            assert.equal(q.answer, target.species);
            assert.ok(q.options.every(o => catalog.some(p => p.species === o)), 'Distractor is not a real Pokédex species label');
          }
          if (q.category === 'evolution') {
            const level = q.prompt.match(/^Which of these Pokémon evolves at level (\d+)\?$/);
            if (level) {
              const targetLevel = Number(level[1]);
              for (const option of q.options) {
                const p = byName.get(option);
                assert.ok(p, `Evolution option is not a Pokémon: ${option}`);
                const matches = p.evolutions.some(e => e.method === 'Leveling' && e.level === targetLevel);
                assert.equal(matches, option === q.answer, `Ambiguous level-${targetLevel} answer: ${option}`);
                if (option !== q.answer) {
                  const levelFacts = p.evolutions.filter(e => e.method === 'Leveling' && e.level !== null);
                  assert.ok(levelFacts.some(e => Math.abs(e.level! - targetLevel) <= 7), 'Distractor is not a close evolution level');
                }
              }
            }
          }
          if (q.category === 'inspiration') {
            const name = q.prompt.match(/^Which real-world inspiration is recorded for (.*)\?$/)?.[1];
            const p = byName.get(name ?? '');
            assert.ok(p);
            assert.ok(p.inspirations.includes(q.answer));
            assert.ok(q.options.filter(o => p.inspirations.includes(o)).length === 1, 'Multiple valid inspirations among choices');
          }
        }
      });
    }
  }
}

test('catalog contains 151 Gen I base forms and all 72 evolution records', () => {
  assert.deepEqual(catalog.map(p => p.number), Array.from({ length: 151 }, (_, i) => i + 1));
  assert.equal(catalog.reduce((sum, p) => sum + p.evolutions.length, 0), 72);
  assert.ok(catalog.every(p => p.taxonomy.length > 0 && p.inspirations.length > 0));
});

test('Tree of Life supplies exactly 150 color labels, Mew stays unknown', () => {
  assert.equal(catalog.filter(p => p.colorCategory && p.colorHex).length, 150);
  assert.ok(catalog.every(p => Boolean(p.colorCategory) === Boolean(p.colorHex)));
  assert.equal(byName.get('Arbok')?.colorCategory, 'purple/grey');
  assert.equal(byName.get('Arbok')?.colorHex, '#E2D4E3');
  assert.equal(byName.get('Mew')?.colorCategory, null);
  assert.equal(byName.get('Mew')?.colorHex, null);
});

test('Arbok mono-Poison has psychic-themed and dual-typing distractors', () => {
  const p = byName.get('Arbok')!;
  const options = generateTypeDistractors(p, catalog, seeded(1));
  assert.equal(options.length, 3);
  assert.ok(options.includes('Psychic'));
  assert.ok(options.some(o => o.includes('Poison') && o.includes('Psychic')));
  assert.ok(options.some(o => o.includes(' / ')));
  assert.ok(options.every(o => o !== 'Poison'));
});

test('Charmander category distractors are other real, related categories', () => {
  const p = byName.get('Charmander')!;
  const options = generateSpeciesDistractors(p, catalog, seeded(1));
  assert.equal(options.length, 3);
  assert.ok(options.includes('Flame Pokémon'));
  assert.ok(options.every(o => o !== p.species));
  assert.ok(options.every(o => catalog.some(other => other.species === o)));
});

test('Ponyta level-40 distractors are near level 40 but never level 40', () => {
  const p = byName.get('Ponyta')!;
  const options = generateLevelDistractors(p, 40, catalog, seeded(19));
  assert.equal(options.length, 3);
  assert.ok(options.some(o => o.name === 'Grimer'));
  assert.ok(options.some(o => o.name === 'Rhyhorn'));
  assert.ok(options.every(o => o.evolutions.every(e => e.level !== 40)));
});

test('mixed 15-question rounds draw from all four active categories', () => {
  const qs = buildQuiz(catalog, { category: 'all', count: 15 }, seeded(187));
  assert.deepEqual(new Set(qs.map(q => q.category)), new Set(['types', 'species', 'evolution', 'inspiration']));
});

test('evolution rounds mostly ask which Pokémon evolves at a specific level', () => {
  const qs = buildQuiz(catalog, { category: 'evolution', count: 15 }, seeded(28));
  assert.ok(qs.filter(q => q.prompt.includes('evolves at level')).length >= 9);
});

test('PokéSprite Gen 8 collection is mapped to every standard Gen I Pokémon', () => {
  assert.equal(catalog.length, 151);
  assert.equal(new Set(catalog.map(p => p.spriteUrl)).size, 151);
  assert.ok(catalog.every(p => /^https:\/\/raw\.githubusercontent\.com\/msikma\/pokesprite\/master\/pokemon-gen8\/regular\/[a-z0-9-]+\.png$/.test(p.spriteUrl)));
  assert.ok(byName.get('Bulbasaur')!.spriteUrl.endsWith('/bulbasaur.png'));
  assert.ok(byName.get('Nidoran♀')!.spriteUrl.endsWith('/nidoran-f.png'));
  assert.ok(byName.get('Nidoran♂')!.spriteUrl.endsWith('/nidoran-m.png'));
  assert.ok(byName.get("Farfetch'd")!.spriteUrl.endsWith('/farfetchd.png'));
  assert.ok(byName.get('Mr. Mime')!.spriteUrl.endsWith('/mr-mime.png'));
  assert.ok(byName.get('Mew')!.spriteUrl.endsWith('/mew.png'));
});

test('Evolution questions use sprites on all answer choices, not on the correct subject alone', () => {
  const evolution = buildQuiz(catalog, { category: 'evolution', count: 15 }, seeded(2026));
  for (const question of evolution) {
    assert.equal(question.spriteMode, 'choices');
    assert.ok(question.options.every(option => byName.has(option)));
    assert.ok(question.subjectNumber && catalog.some(p => p.number === question.subjectNumber));
  }
});

test('Typing, species and inspiration questions display their subject Pokémon sprite', () => {
  for (const category of ['types','species','inspiration'] as const) {
    const questions = buildQuiz(catalog, { category, count: 10 }, seeded(301));
    assert.ok(questions.every(question => question.spriteMode === 'subject'));
    assert.ok(questions.every(question => catalog.some(p => p.number === question.subjectNumber)));
  }
});
