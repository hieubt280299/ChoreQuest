import { Clock, Trophy } from 'pixelarticons/react';
import { useEffect, useRef, useState } from 'react';
import { SOCK_LETTERS, SOCKS } from '../../assets/sockSprites';
import { useSfx } from '../../context/AudioContext';
import { useGame } from '../../context/GameContext';
import { useLanguage } from '../../context/LanguageContext';
import type { CharacterId } from '../../types';
import { beatsBest, formatMatchTime, SOCK_MISMATCH_MS, SOCK_PAIRS, sockDeck } from '../../utils/sockMatch';
import { Button } from '../ui/Button';
import { CharacterName } from '../ui/CharacterName';
import { Icon } from '../ui/Icon';
import { CARD_FLIP_MS, MatchCard } from '../ui/MatchCard';
import { Modal } from '../ui/Modal';
import { PixelSprite } from '../ui/pixel/PixelSprite';

const IDS: CharacterId[] = ['husband', 'wife'];

/** Each player's best Sock Match, for the Break card and the game's own header. */
export function SockMatchBests({ className = '' }: { className?: string }) {
  const { t } = useLanguage();
  const { state } = useGame();
  return (
    <p className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-base font-bold ${className}`}>
      <Icon as={Trophy} size={24} className="text-brick-600" />
      <span className="uppercase">{t('sock.best')}:</span>
      {IDS.map((id) => {
        const best = state.sockMatch?.[id];
        return (
          <span key={id} className="flex items-baseline gap-1">
            <CharacterName id={id} />
            <span className="font-extrabold text-brick-600">{best ? formatMatchTime(best.bestMs) : '—'}</span>
          </span>
        );
      })}
    </p>
  );
}

/**
 * Sock Match: flip two cards at a time to find the 8 pairs of socks, against the clock. Played during a break between
 * chronicles, for bragging rights only (no rewards); each player's best time is saved.
 */
export function SockMatchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLanguage();
  const { state, activeCharacter, saveSockMatch } = useGame();
  const { playClickSFX, playTaskCompleteSFX, playLevelUpSFX } = useSfx();
  const [deck, setDeck] = useState(() => sockDeck());
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(() => new Set());
  const [moves, setMoves] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [finish, setFinish] = useState<{ ms: number; moves: number; newBest: boolean } | null>(null);
  const turnBack = useRef<number | undefined>(undefined);
  // True while the cards turn face down for a new game: the new socks go on only once none can be seen.
  const [shuffling, setShuffling] = useState(false);

  /** A new game: every card turns face down first, then the deck is reshuffled (never while a face shows). */
  const newGame = () => {
    window.clearTimeout(turnBack.current);
    const anyFaceUp = flipped.length > 0 || matched.size > 0;
    setFlipped([]);
    setMatched(new Set());
    setMoves(0);
    setStartedAt(null);
    setElapsed(0);
    setFinish(null);
    if (!anyFaceUp) {
      setDeck(sockDeck());
      return;
    }
    setShuffling(true);
    turnBack.current = window.setTimeout(() => {
      setDeck(sockDeck());
      setShuffling(false);
    }, CARD_FLIP_MS + 50);
  };

  // Closing ends the game, so the next opening starts a fresh one with every card already face down.
  const close = () => {
    newGame();
    onClose();
  };
  useEffect(() => () => window.clearTimeout(turnBack.current), []);

  // The clock runs from the first flip until the last pair is found.
  useEffect(() => {
    if (startedAt === null || finish) return;
    const id = window.setInterval(() => setElapsed(Date.now() - startedAt), 250);
    return () => window.clearInterval(id);
  }, [startedAt, finish]);

  const flip = (index: number) => {
    if (finish || shuffling || flipped.length === 2 || flipped.includes(index) || matched.has(index)) return;
    const start = startedAt ?? Date.now();
    if (startedAt === null) setStartedAt(start);
    playClickSFX();
    const open2 = [...flipped, index];
    if (open2.length < 2) {
      setFlipped(open2);
      return;
    }
    const madeMoves = moves + 1;
    setMoves(madeMoves);
    const [first, second] = open2;
    if (deck[first] !== deck[second]) {
      setFlipped(open2);
      turnBack.current = window.setTimeout(() => setFlipped([]), SOCK_MISMATCH_MS);
      return;
    }
    const found = new Set(matched).add(first).add(second);
    setMatched(found);
    setFlipped([]);
    if (found.size < SOCK_PAIRS * 2) {
      playTaskCompleteSFX();
      return;
    }
    const ms = Date.now() - start;
    const newBest = beatsBest(state.sockMatch?.[activeCharacter], Math.round(ms), madeMoves);
    setElapsed(ms);
    setFinish({ ms, moves: madeMoves, newBest });
    playLevelUpSFX();
    saveSockMatch(ms, madeMoves);
  };

  const mine = state.sockMatch?.[activeCharacter];

  return (
    <Modal open={open} onClose={close} title={t('sock.title')}>
      <div className="space-y-4">
        <p className="text-base leading-snug">{t('sock.hint')}</p>
        <div className="flex flex-wrap items-center justify-between gap-3 text-lg font-extrabold">
          <span className="flex items-center gap-2" role="timer" aria-label={t('sock.time')}>
            <Icon as={Clock} size={24} className="text-brick-600" />
            {formatMatchTime(elapsed)}
          </span>
          <span>
            {t('sock.moves')}: {moves}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2" role="group" aria-label={t('sock.title')}>
          {deck.map((kind, index) => {
            const up = flipped.includes(index) || matched.has(index);
            return (
              <MatchCard
                key={index}
                faceUp={up}
                matched={matched.has(index)}
                disabled={!!finish || shuffling || matched.has(index)}
                label={up ? t('sock.cardUp', { n: index + 1, kind: SOCK_LETTERS[kind] }) : t('sock.cardDown', { n: index + 1 })}
                onClick={() => flip(index)}
              >
                <PixelSprite frames={[SOCKS[kind]]} scale={3} />
              </MatchCard>
            );
          })}
        </div>
        {finish ? (
          <div className="px-slot space-y-1 p-3 text-center" role="status">
            <p className="text-xl font-extrabold uppercase text-brick-600">{finish.newBest ? t('sock.newBest') : t('sock.done')}</p>
            <p className="text-base font-bold">{t('sock.bestOf', { time: formatMatchTime(finish.ms), moves: finish.moves })}</p>
          </div>
        ) : (
          <p className="text-sm font-bold text-wood-600">
            {t('sock.best')}: {mine ? t('sock.bestOf', { time: formatMatchTime(mine.bestMs), moves: mine.moves }) : t('sock.noBest')}
          </p>
        )}
        <SockMatchBests />
        <div className="flex gap-3">
          <Button className="flex-1" onClick={newGame} disabled={shuffling}>
            {t('sock.again')}
          </Button>
          <Button className="flex-1" variant="secondary" onClick={close}>
            {t('common.close')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
