export type TriviaCategory = 'all' | 'types' | 'species' | 'evolution' | 'inspiration';

export interface EvolutionFact {
  to: string;
  method: string;
  level: number | null;
}

export interface PokemonFact {
  number: number;
  name: string;
  /** Normal-form box sprite from PokéSprite's latest (Gen 8) collection. */
  spriteUrl: string;
  types: string[];
  species: string;
  height: number;
  weight: number;
  taxonomy: string[];
  inspirations: string[];
  /** Verbatim visual grouping from the Tree of Life dataset; missing for Mew. */
  colorCategory: string | null;
  colorHex: string | null;
  legendary: boolean;
  mythical: boolean;
  evolutions: EvolutionFact[];
}

export interface QuizConfig {
  category: TriviaCategory;
  count: number;
}

export interface TriviaQuestion {
  id: string;
  category: Exclude<TriviaCategory, 'all'>;
  /** Pokédex number of the Pokémon used to create the question. */
  subjectNumber?: number;
  /** For questions where answers ARE Pokémon, show sprites beside all four choices. */
  spriteMode?: 'subject' | 'choices';
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
  reference: string;
}
