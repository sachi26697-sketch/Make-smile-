'use client';

import { useEffect, useState } from 'react';
import { Icon, type IconName } from '@/components/ui/icon';
import { Confetti, DemoCard, DemoImage, type DemoProps } from './demo-shared';

type GameCard = { id: number; symbol: IconName; label: string };

const cards: GameCard[] = [
  { id: 0, symbol: 'heart', label: 'Heart' },
  { id: 1, symbol: 'star', label: 'Star' },
  { id: 2, symbol: 'gift', label: 'Gift' },
  { id: 3, symbol: 'smile', label: 'Smile' },
  { id: 4, symbol: 'smile', label: 'Smile' },
  { id: 5, symbol: 'gift', label: 'Gift' },
  { id: 6, symbol: 'star', label: 'Star' },
  { id: 7, symbol: 'heart', label: 'Heart' },
];

export function MemoryGameDemo({ content, accent }: DemoProps) {
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const won = matched.length === 4;

  useEffect(() => {
    if (flipped.length !== 2) return;
    const [first, second] = flipped;
    const firstCard = cards[first]!;
    const secondCard = cards[second]!;
    setMoves((value) => value + 1);

    if (firstCard.symbol === secondCard.symbol) {
      setMatched((current) => current.includes(firstCard.symbol) ? current : [...current, firstCard.symbol]);
      setFlipped([]);
      return;
    }

    const timeout = window.setTimeout(() => setFlipped([]), 700);
    return () => window.clearTimeout(timeout);
  }, [flipped]);

  function flipCard(index: number) {
    const card = cards[index]!;
    if (flipped.length === 2 || flipped.includes(index) || matched.includes(card.symbol)) return;
    setFlipped((current) => [...current, index]);
  }

  function reset() {
    setFlipped([]);
    setMatched([]);
    setMoves(0);
  }

  return (
    <DemoCard accent={accent} className="memory-game-demo">
      <div className="game-visual">
        <DemoImage src="/images/template-memory-game.jpg" alt="A table of face-down memory cards" />
        <span className="game-visual-icon" aria-hidden="true"><Icon name="sparkles" /></span>
      </div>
      <div className="demo-copy game-copy">
        <p className="eyebrow">A little game for {content.recipient}</p>
        <h2>{content.title}</h2>
        <p>{content.message}</p>
        <div className="game-status" aria-label="Game progress">
          <span>Pairs <strong>{matched.length}/4</strong></span>
          <span>Moves <strong>{moves}</strong></span>
        </div>
        <div className="memory-grid" aria-label="Memory cards">
          {cards.map((card, index) => {
            const isMatched = matched.includes(card.symbol);
            const isFaceUp = isMatched || flipped.includes(index);
            return (
              <button
                type="button"
                key={card.id}
                className={`memory-card ${isFaceUp ? 'is-face-up' : ''} ${isMatched ? 'is-matched' : ''}`}
                aria-label={isFaceUp ? `${card.label}${isMatched ? ', matched' : ', face up'}` : `Card ${index + 1}, face down`}
                aria-pressed={isFaceUp}
                aria-disabled={isMatched}
                onClick={() => flipCard(index)}
              >
                {isFaceUp ? <Icon name={card.symbol} /> : <span className="memory-card-back" aria-hidden="true"><Icon name="heart" /></span>}
              </button>
            );
          })}
        </div>
        <div className="game-actions">
          <button type="button" className="button button-secondary button-sm" onClick={reset}>Reset game</button>
          {won ? <span className="game-win-label"><Icon name="check" /> All pairs found</span> : null}
        </div>
        {won ? <div id="memory-win" className="memory-win demo-disclosure"><Confetti count={20} /><p>{content.winMessage}</p></div> : null}
        <span className="sr-only" aria-live="polite">{won ? content.winMessage : `${matched.length} of 4 pairs matched. ${moves} moves.`}</span>
      </div>
    </DemoCard>
  );
}
