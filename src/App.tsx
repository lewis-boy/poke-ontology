// This is the main component for our Pokemon trivia app.
// It handles what the user sees,
// It also keeps track of quiz progress, loads questions from our
// question source, and connects everything to the React interface.
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import type { PokemonFact, QuizConfig, TriviaCategory, TriviaQuestion } from './types.ts';
import spriteCatalog from './data/pokemon.json';
import { isCorrect } from './lib/quizEngine.ts';
import { requestQuestions } from './lib/questionSource.ts';
import { PokemonSprite, pokemonByName, pokemonByNumber } from './PokemonSprite.tsx';
import './styles.css';

type Screen = 'home' | 'playing' | 'results';
const gen1Catalog = spriteCatalog as PokemonFact[];
type IconName = 'arrow' | 'left' | 'check' | 'close' | 'refresh' | 'trophy' | 'layers' | 'sparkle' | 'flag' | 'bolt' | 'github';

// Instead of importing a bunch of separate icons, we keep our
// commonly used SVG icons in one reusable component.
// We just pass in the icon name and size whenever we need one.
function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
    const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true as const };
    switch (name) {
        case 'arrow': return <svg {...common}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
        case 'left': return <svg {...common}><path d="M19 12H5m6 6-6-6 6-6" /></svg>;
        case 'check': return <svg {...common}><path d="m5 12 4 4L19 6" /></svg>;
        case 'close': return <svg {...common}><path d="M6 6l12 12M18 6 6 18" /></svg>;
        case 'refresh': return <svg {...common}><path d="M3 12a9 9 0 0 1 15.4-6.4L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.4 6.4L3 16M3 21v-5h5" /></svg>;
        case 'trophy': return <svg {...common}><path d="M8 21h8M12 17v4M7 3h10v6a5 5 0 0 1-10 0V3ZM7 5H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4" /></svg>;
        case 'layers': return <svg {...common}><path d="m12 2 9 5-9 5-9-5 9-5Zm-9 10 9 5 9-5M3 17l9 5 9-5" /></svg>;
        case 'sparkle': return <svg {...common}><path d="m12 2 2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3L12 2Z" /></svg>;
        case 'flag': return <svg {...common}><path d="M5 21V4m0 1q5-3 9 0t6 0v10q-3 3-6 0t-9 0" /></svg>;
        case 'bolt': return <svg {...common}><path d="m13 2-9 12h7l-1 8 10-12h-7l0-8Z" /></svg>;
        case 'github': return <svg {...common}><path d="M9 19c-4 1-4-2-6-2m12 4v-3.9a3.4 3.4 0 0 0-.9-2.6c3-.3 6.2-1.5 6.2-6.8a5.3 5.3 0 0 0-1.5-3.7 4.9 4.9 0 0 0-.1-3.7S17.5 0 15 2a13 13 0 0 0-6 0C6.5 0 5.3.3 5.3.3a4.9 4.9 0 0 0-.1 3.7A5.3 5.3 0 0 0 3.7 7.7c0 5.3 3.2 6.5 6.2 6.8a3.4 3.4 0 0 0-.9 2.6V21" /></svg>;
    }
}

const CATEGORY_OPTIONS: { id: TriviaCategory; title: string; description: string; icon: string; tone: string }[] = [
    { id: 'all', title: 'Mixed Adventure', description: 'A mixed bag of questions', icon: '✦', tone: 'violet' },
    { id: 'types', title: 'Pokémon Typing', description: 'The colors of Pokemon will not save you', icon: 'ϟ', tone: 'yellow' },
    { id: 'evolution', title: 'Evolutions', description: 'No one ever remembers the exact level a mon evolves at', icon: '↗', tone: 'coral' },
    { id: 'inspiration', title: 'Hidden Origins', description: 'You need to think outside the box a little here', icon: '◈', tone: 'blue' },
    { id: 'species', title: 'Pokédex Species', description: 'You ever been bored and just read every entry top to bottom?', icon: '◎', tone: 'pink' },
];

function Pokeball({ small = false }: { small?: boolean }) {
    return <span className={`pokeball ${small ? 'pokeball-small' : ''}`} aria-hidden="true"><span className="pokeball-button" /></span>;
}

function categoryName(category: TriviaCategory) {
    return CATEGORY_OPTIONS.find(x => x.id === category)?.title ?? category;
}

function categorySymbol(category: TriviaCategory) {
    return CATEGORY_OPTIONS.find(x => x.id === category)?.icon ?? '✦';
}

// A couple of helper functions for keeping track of player performance.
// loadBest() grabs the player's best score saved in their browser,
// while getCurrentStreak() counts how many questions they've gotten
// right in a row during the current quiz.
function loadBest(): number {
    try { return Number(window.localStorage.getItem('dexdeck.bestPercentage') || 0); }
    catch { return 0; }
}

function getCurrentStreak(answers: { correct: boolean }[]): number {
    let streak = 0;
    for (let i = answers.length - 1; i >= 0; i--) {
        if (!answers[i].correct) break;
        streak++;
    }
    return streak;
}

function App() {
    const [screen, setScreen] = useState<Screen>('home');
    const [config, setConfig] = useState<QuizConfig>({ category: 'all', count: 10 });
    const [questions, setQuestions] = useState<TriviaQuestion[]>([]);
    const [index, setIndex] = useState(0);
    const [selected, setSelected] = useState<string | null>(null);
    const [answers, setAnswers] = useState<{ selected: string; correct: boolean }[]>([]);
    const [best, setBest] = useState(loadBest);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const question = questions[index];
    const correctCount = answers.filter(x => x.correct).length;
    const percentage = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;

    // When someone starts a quiz, we request a fresh set of questions
    // based on their chosen category and round length
    // We also reset their previous answers and progress so every
    // new session starts clean. If something goes wrong while loading,
    // we catch the error and show a message instead of crashing
    const startQuiz = useCallback(async () => {
        if (isLoading) return;
        setIsLoading(true);
        setError(null);
        try {
            const nextQuestions = await requestQuestions(config);
            if (nextQuestions.length < 1) throw new Error('No questions were returned.');
            setQuestions(nextQuestions);
            setIndex(0);
            setSelected(null);
            setAnswers([]);
            setScreen('playing');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not load questions.');
        } finally {
            setIsLoading(false);
        }
    }, [config, isLoading]);

    // This handles what happens when the player picks an answer.
    // We check whether it's correct, save their choice, and prevent
    // them from answering the same question more than once.
    const pickAnswer = useCallback((choice: string) => {
        if (screen !== 'playing' || selected !== null || !question) return;
        setSelected(choice);
        setAnswers(prev => [...prev, { selected: choice, correct: isCorrect(question, choice) }]);
    }, [screen, selected, question]);

    // Once the player finishes a question, this moves them to the next one.
    // If they've reached the end, we calculate their final results,
    // update their personal best if they beat it, and show the results screen.
    const nextQuestion = useCallback(() => {
        if (screen !== 'playing' || selected === null) return;
        if (index + 1 >= questions.length) {
            if (percentage > best) {
                setBest(percentage);
                try { window.localStorage.setItem('dexdeck.bestPercentage', String(percentage)); } catch { /* private browsing */ }
            }
            setScreen('results');
        } else {
            setIndex(i => i + 1);
            setSelected(null);
        }
    }, [screen, selected, index, questions.length, percentage, best]);

    // This adds keyboard shortcuts so players don't have to use the mouse.
    // They can press A, B, C, or D to choose an answer, then Enter to
    // continue. We also remove the keyboard listener when it's no longer
    // needed so it doesn't interfere with other parts of the app.
    useEffect(() => {
        if (screen !== 'playing') return;
        const handleKey = (event: KeyboardEvent) => {
            if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
            if (event.key === 'Enter' && selected !== null) {
                event.preventDefault();
                nextQuestion();
                return;
            }
            if (selected === null && question) {
                const position = ['a', 'b', 'c', 'd'].indexOf(event.key.toLowerCase());
                if (position >= 0 && question.options[position]) {
                    event.preventDefault();
                    pickAnswer(question.options[position]);
                }
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [screen, selected, question, nextQuestion, pickAnswer]);

    const toHome = () => { setScreen('home'); setError(null); window.scrollTo({ top: 0, behavior: 'smooth' }); };

    //What actually gets shown to the user
    return <div className="app-shell">
        {/* The navigation bar at the top of the app.*/}
        <header className="site-header">
            <div className="page-container header-row">
                <button className="brand" type="button" onClick={toHome} aria-label="DexDeck home">
                    <span className="brand-logo"><Pokeball small /></span>
                    <span className="brand-name">dex<span>deck</span><span className="brand-dot">.</span></span>
                </button>
                <div className="header-actions">
                    <span className="generation-chip"><span className="live-dot" /> GEN I / 151</span>
                    <button type="button" className="text-button header-home" onClick={toHome}>
                    </button>
                </div>
            </div>
        </header>

        <main>
            {/* Everything inside here makes up our homepage.
             This is what players see before starting a quiz */}
            {screen === 'home' && <>
                {/* The big welcome section at the top of the homepage aka the hero sections*/}
                <section className="hero page-container">
                    <div className="hero-copy">
                        <h1>Think you<br /><em>know ’em</em><br /><span>all?</span></h1>
                        <p className="hero-description">Harder than your average Pokédex quiz. Roll up those sleeves!</p>
                        <div className="hero-buttons">
                            <button type="button" className="primary-button" disabled={isLoading} onClick={startQuiz}>{isLoading ? 'Preparing quiz...' : 'Start a quiz'} <Icon name="arrow" size={19} /></button>
                            <a className="secondary-button" href="#choose-adventure">Explore categories <span>↓</span></a>
                        </div>
                    </div>
                    <div className="hero-art" aria-hidden="true">
                        <div className="hero-grid" />
                        <span className="decor-spark decor-spark-one">✳</span><span className="decor-spark decor-spark-two">+</span>
                        <div className="hero-orbit hero-orbit-one" /><div className="hero-orbit hero-orbit-two" />
                        <div className="hero-pokeball"><Pokeball /></div>
                        <div className="hero-pokemon hero-pokemon-one"><PokemonSprite pokemon={pokemonByName('Pikachu')!} size="hero" decorative /></div>
                        <div className="hero-pokemon hero-pokemon-two"><PokemonSprite pokemon={pokemonByName('Bulbasaur')!} size="hero" decorative /></div>
                        <div className="hero-pokemon hero-pokemon-three"><PokemonSprite pokemon={pokemonByName('Eevee')!} size="large" decorative /></div>
                        <div className="hero-floating hero-floating-top"><span className="floating-icon">↗</span><span><strong>72 evolutions</strong><small>Waiting to be discovered</small></span></div>
                        <div className="hero-floating hero-floating-bottom"><span className="floating-icon floating-icon-violet">◈</span><span><strong>Hidden origins</strong><small>What inspired their designs?</small></span></div>
                        <div className="hero-sticker">100%<span>GRAPH<br />POWERED</span></div>
                        <div className="hero-bottom-caption"><span>FIELD GUIDE // 001</span><span>KNOWLEDGE IS YOUR SUPERPOWER ↗</span></div>
                    </div>
                </section>

                <section className="stats-band"><div className="page-container stats-row">

                </div></section>

                <section className="setup-section page-container" id="choose-adventure">
                    <div className="section-heading"><div><h2>Pick your <em>challenge.</em></h2></div><span className="section-doodle" aria-hidden="true">✱</span></div>
                    <div className="category-grid">
                        {CATEGORY_OPTIONS.map(category => <button type="button" key={category.id}
                            aria-pressed={config.category === category.id}
                            className={`category-card tone-${category.tone} ${config.category === category.id ? 'category-selected' : ''}`}
                            onClick={() => setConfig(current => ({ ...current, category: category.id }))}>
                            <div className="category-top"><span className="category-icon">{category.icon}</span><span className="category-sprite">{(() => {
                                const exampleName: Record<TriviaCategory, string> = { all: 'Pikachu', types: 'Arbok', species: 'Charmander', evolution: 'Ponyta', inspiration: 'Bulbasaur' };
                                return <PokemonSprite pokemon={pokemonByName(exampleName[category.id])!} size="medium" decorative />;
                            })()}</span><span className="category-radio">{config.category === category.id && <Icon name="check" size={13} />}</span></div>
                            <div><h3>{category.title}</h3><p>{category.description}</p></div>
                            <div className="category-footer"><span>{category.id === 'all' ? 'ALL TOPICS' : 'FOCUSED MODE'}</span><Icon name="arrow" size={16} /></div>
                        </button>)}
                    </div>

                    {/* The quiz customization panel sits right below the categories.
                        It lets players choose between 5, 10, or 15 questions
                          before hitting the Let's Play button. */}
                    <div className="customization-panel">
                        <div className="customization-heading"><h3>Choose how many questions you want!</h3></div>
                        <div className="customization-controls">
                            <div className="length-control"><span className="control-label">QUESTIONS PER ROUND</span><div className="length-options" role="group" aria-label="Number of questions">
                                {[5, 10, 15].map(length => <button key={length} type="button" aria-pressed={config.count === length} className={config.count === length ? 'active' : ''} onClick={() => setConfig(c => ({ ...c, count: length }))}>{length}</button>)}
                            </div></div>

                        </div>
                    </div>
                    <div className="start-row"><div className="start-summary"></div><button type="button" className="primary-button start-bottom" onClick={startQuiz} disabled={isLoading}>{isLoading ? 'Loading...' : 'Let’s play'} <Icon name="arrow" size={19} /></button></div>
                    {error && <div className="error-note" role="alert">Could not start the quiz: {error}</div>}
                </section>

                {/* An optional sprite gallery*/}
                <section className="sprite-atlas page-container" aria-label="Generation I Pokémon sprite collection">
                    <div className="sprite-atlas-intro"><h2>View all 151 Pokemon sprites if you want...</h2>
                    </div>
                    <details className="sprite-atlas-details">
                        <summary>Browse all 151 Pokémon sprites <span>+</span></summary>
                        <div className="sprite-atlas-grid">
                            {gen1Catalog.map(p => <div className="sprite-atlas-entry" key={p.number}>
                                <PokemonSprite pokemon={p} size="small" />
                                <span className="sprite-atlas-number">#{String(p.number).padStart(3, '0')}</span>
                                <strong>{p.name}</strong>
                            </div>)}
                        </div>
                    </details>
                    <p className="sprite-credit">Pokémon sprite art © Nintendo/Creatures Inc./GAME FREAK Inc. · Assets via <a href="https://github.com/msikma/pokesprite" target="_blank" rel="noreferrer">PokéSprite</a>.</p>
                </section>

                <section className="how-it-works"><div className="page-container how-inner"><div><h2>Not just another<br /><em>Pokédex quiz.</em></h2></div><div><p>Our simplified pipeline is a turtle file with all the triples created from pokedex entries. Then in our python file we use RDFLib + SPARQL to load the onotology and transform it into a json object. Lastly our React app uses that json to quickly and efficiently produce trivia questions that are quite challenging, if we do say so ourselves.</p><div className="pipeline"><span>ONTOLOGY</span><Icon name="arrow" size={16} /><span>RDFLib + SPARQL EXPORT</span><Icon name="arrow" size={16} /><span>REACT GAME</span></div></div></div></section>
            </>}

            {/* main quiz screen that appears once a game starts */}
            {screen === 'playing' && question && <section className="quiz-section page-container">
                <div className="quiz-upper"><button type="button" className="back-link" onClick={toHome}><Icon name="left" size={17} /> End session</button><div className="quiz-session-name"><span className="live-dot" /> {categoryName(config.category)}</div></div>
                <div className="quiz-status"><div><span className="quiz-index">QUESTION <strong>{String(index + 1).padStart(2, '0')}</strong> <span>/ {String(questions.length).padStart(2, '0')}</span></span><h2>Stay sharp, trainer.</h2></div><div className="quiz-scores"><div><span>SCORE</span><strong>{correctCount * 100}</strong></div><div><span>STREAK</span><strong>⚡ {getCurrentStreak(answers)}</strong></div></div></div>
                <div className="progress-rail" role="progressbar" aria-label="Quiz progress" aria-valuenow={index + 1} aria-valuemin={0} aria-valuemax={questions.length}><span style={{ width: `${((index + 1) / questions.length) * 100}%` }} /></div>

                <div className="question-panel">
                    <div className="question-panel-head"><span className={`question-tag tone-${CATEGORY_OPTIONS.find(c => c.id === question.category)?.tone ?? 'violet'}`}><span>{categorySymbol(question.category)}</span>{categoryName(question.category)}</span><span className="question-tag-secondary">CLOSE-CALL QUESTIONS</span></div>
                    <span className="question-eyebrow">HERE'S YOUR CHALLENGE</span>
                    {question.spriteMode !== 'choices' && question.subjectNumber && pokemonByNumber(question.subjectNumber) &&
                        <div className="question-pokemon" aria-label="Pokémon in this question">
                            <PokemonSprite pokemon={pokemonByNumber(question.subjectNumber)!} size="large" />
                            <span><small>POKÉDEX ENTRY</small><strong>#{String(question.subjectNumber).padStart(3, '0')} · {pokemonByNumber(question.subjectNumber)!.name}</strong></span>
                        </div>}
                    <h3>{question.prompt}</h3>
                    <p className="question-instructions">Choose the best answer below.</p>
                    <div className="answer-grid">
                        {question.options.map((option, i) => {
                            const answered = selected !== null;
                            const correct = option === question.answer;
                            const chosen = selected === option;
                            const answerClass = answered ? correct ? 'answer-correct' : chosen ? 'answer-wrong' : 'answer-muted' : '';
                            return <button type="button" key={`${question.id}-${option}`} disabled={answered} onClick={() => pickAnswer(option)} className={`answer-option ${answerClass}`} aria-label={`Option ${String.fromCharCode(65 + i)}: ${option}`}>
                                <span className="answer-letter">{String.fromCharCode(65 + i)}</span>
                                {question.spriteMode === 'choices' && pokemonByName(option) &&
                                    <PokemonSprite pokemon={pokemonByName(option)!} size="medium" />}
                                <span className="answer-text">{option}</span>
                                {answered && correct && <span className="answer-status"><Icon name="check" size={17} /></span>}
                                {answered && chosen && !correct && <span className="answer-status"><Icon name="close" size={17} /></span>}
                            </button>;
                        })}
                    </div>
                    {selected !== null && <div className={`feedback-panel ${selected === question.answer ? 'feedback-correct' : 'feedback-wrong'}`} role="status" aria-live="polite">
                        <div className="feedback-top"><span className="feedback-icon">{selected === question.answer ? <Icon name="check" size={18} /> : <Icon name="close" size={18} />}</span><div><strong>{selected === question.answer ? 'Nailed it!' : 'Not quite, trainer.'}</strong><p>{question.explanation}</p><small>{question.reference}</small></div></div>
                        <button type="button" className="next-button" onClick={nextQuestion}>{index === questions.length - 1 ? 'See results' : 'Next question'} <Icon name="arrow" size={18} /></button>
                    </div>}
                    {selected === null && <div className="quiz-footnote"><span><kbd>A</kbd> <kbd>B</kbd> <kbd>C</kbd> <kbd>D</kbd> to answer</span><span>Powered by the knowledge graph <Icon name="sparkle" size={14} /></span></div>}
                </div>
            </section>}

            {/* This is the final results screen after finishing a quiz */}
            {screen === 'results' && <section className="results-section page-container">
                <div className="results-wrap">
                    <div className="results-spark">✦</div>
                    <div className="eyebrow eyebrow-green">SESSION COMPLETE / GEN I</div>
                    <h1>{percentage >= 90 ? 'Pokémon professor!' : percentage >= 60 ? 'Nice work, trainer!' : 'Your journey starts here.'}</h1>
                    <p>Every answer adds another page to your field guide.</p>
                    <div className="score-ring" style={{ '--score-progress': `${percentage}%` } as CSSProperties}><div><strong>{percentage}<span>%</span></strong><small>ACCURACY</small></div></div>
                    <div className="result-stat-row"><div><span>CORRECT ANSWERS</span><strong>{correctCount} / {questions.length}</strong></div><div><span>POINTS EARNED</span><strong>{correctCount * 100}</strong></div><div><span>PERSONAL BEST</span><strong>{best}%</strong></div></div>
                    <div className="result-actions"><button type="button" className="primary-button" onClick={startQuiz} disabled={isLoading}><Icon name="refresh" size={18} /> {isLoading ? 'Preparing...' : 'Play again'}</button><button type="button" className="secondary-button secondary-light" onClick={toHome}>Change category <Icon name="arrow" size={17} /></button></div>
                    {error && <div className="error-note" role="alert">{error}</div>}
                    <span className="results-note">No OWL inference was needed for these questions — that's our next phase.</span>
                </div>
            </section>}
        </main>

        <footer className="site-footer"><div className="page-container footer-row"><div><span className="footer-brand">dexdeck.</span></div></div></footer>
    </div>;
}

export default App;
