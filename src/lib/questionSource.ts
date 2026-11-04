import catalog from '../data/pokemon.json';
import type { PokemonFact, QuizConfig, TriviaQuestion } from '../types.ts';
import { buildQuiz } from './quizEngine.ts';

const pokemon = catalog as PokemonFact[];

/**
 * Data-source boundary. The local version builds questions from a SPARQL-exported
 * catalog; a future FastAPI implementation can use the same request/response shape.
 * There are no difficulty modes: all questions use competitive distractors.
 */
export async function requestQuestions(config: QuizConfig): Promise<TriviaQuestion[]> {
  const apiBase = import.meta.env.VITE_API_BASE_URL?.trim();
  if (!apiBase) return buildQuiz(pokemon, config);

  const query = new URLSearchParams({
    category: config.category,
    count: String(config.count),
  });
  const response = await fetch(`${apiBase.replace(/\/$/, '')}/api/quiz/questions?${query}`);
  if (!response.ok) throw new Error(`Quiz API returned HTTP ${response.status}`);
  const payload: unknown = await response.json();
  if (!payload || typeof payload !== 'object' || !('questions' in payload) || !Array.isArray(payload.questions)) {
    throw new Error('Quiz API response must contain a questions array');
  }
  return payload.questions as TriviaQuestion[];
}

export const sourceMode = import.meta.env.VITE_API_BASE_URL ? 'API' : 'LOCAL GRAPH';
