// This component handles displaying Pokemon sprites
// It grabs the sprite URL from our exported Pokemon data. It can load images
// locally or directly from the source online, and if a local image
// isn't available, it'll automatically try the online version.
// If both fail, it shows the Pokemon's Pokedex number instead.
import { useEffect, useState } from 'react';
import catalog from './data/pokemon.json';
import type { PokemonFact } from './types.ts';

const pokemon = catalog as PokemonFact[];
const byName = new Map(pokemon.map(p => [p.name, p]));
const byNumber = new Map(pokemon.map(p => [p.number, p]));

export function pokemonByName(name: string): PokemonFact | undefined {
    return byName.get(name);
}
export function pokemonByNumber(number: number): PokemonFact | undefined {
    return byNumber.get(number);
}

/** All 151 sprite links are exported from pokemon.ttl, not guessed at render time. */
export function PokemonSprite({ pokemon: p, size = 'medium', decorative = false }: {
    pokemon: PokemonFact;
    size?: 'small' | 'medium' | 'large' | 'hero';
    decorative?: boolean;
}) {
    const [useRemote, setUseRemote] = useState(false);
    const [failed, setFailed] = useState(false);
    const filename = p.spriteUrl.split('/').at(-1)!;
    // For users who ran `npm run sprites:download`, serve the images locally.
    // Otherwise use the published PokéSprite GitHub URLs directly.
    const preferLocal = import.meta.env.VITE_USE_LOCAL_SPRITES === 'true';
    const url = preferLocal && !useRemote ? `${import.meta.env.BASE_URL}sprites/pokemon/${filename}` : p.spriteUrl;

    useEffect(() => { setUseRemote(false); setFailed(false); }, [p.spriteUrl]);
    return <span className={`pokemon-sprite pokemon-sprite-${size}${failed ? ' pokemon-sprite-unavailable' : ''}`} title={decorative ? undefined : p.name}>
        {failed
            ? <span className="sprite-fallback" aria-label={`${p.name} sprite unavailable`}>{String(p.number).padStart(3, '0')}</span>
            : <img src={url} width={68} height={56} alt={decorative ? '' : `${p.name} sprite`}
                aria-hidden={decorative} draggable="false" loading="lazy"
                onError={() => { if (preferLocal && !useRemote) setUseRemote(true); else setFailed(true); }} />}
    </span>;
}
