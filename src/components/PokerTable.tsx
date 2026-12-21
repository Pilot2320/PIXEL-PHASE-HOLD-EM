import React, { useEffect, useMemo, useRef, useState } from 'react';
import { decideBotAction } from '../ai/botBrain';
import { buildBotObservation } from '../ai/botTypes';
import { DECK_THEMES } from '../art/deckThemes';
import { AudioSettings, computeMusicIntensity } from '../audio/audioConfig';
import { musicEngine } from '../audio/musicEngine';
import { soundEngine } from '../audio/soundEngine';
import { computePlayerCardPhases } from '../engine/evaluator';
import {
  applyPlayerAction,
  confirmPlayerRebuy,
  createNewMatch,
  declinePlayerRebuy,
  getLegalActions,
  startNextHand,
  stepAllInRunout,
} from '../engine/gameEngine';
import {
  DeckThemeId,
  GameModeConfig,
  GameState,
  LastActionBadge,
  PlayerAction,
  SeatPlayer,
  Street,
} from '../engine/types';
import { AudioControlPanel } from './AudioControlPanel';
import { ChipStack } from './ChipStack';
import { EndGameModal } from './EndGameModal';
import { PixelPhaseCard } from './PixelPhaseCard';

export interface PokerTableProps {
  mode: GameModeConfig;
  deckTheme: DeckThemeId;
  onChangeDeckTheme: (deck: DeckThemeId) => void;
  audioSettings: AudioSettings;
  onChangeAudioSettings: (next: AudioSettings) => void;
  onExitToMenu: () => void;
}

const STREET_LABELS_RU: Record<Street, string> = {
  preflop: 'ПРЕФЛОП',
  flop: 'ФЛОП',
  turn: 'ТЁРН',
  river: 'РИВЕР',
  showdown: 'ВСКРЫТИЕ',
};

function formatActionBadge(badge?: LastActionBadge): string | null {
  if (!badge) return null;
  switch (badge.type) {
    case 'sb':
      return `МБ ${badge.amount ?? ''}`;
    case 'bb':
      return `ББ ${badge.amount ?? ''}`;
    case 'fold':
      return 'ПАС';
    case 'check':
      return 'ЧЕК';
    case 'call':
      return `КОЛЛ ${badge.amount ?? ''}`;
    case 'raise':
      return `РЕЙЗ ${badge.amount ?? ''}`;
    case 'allin':
      return `ОЛЛ-ИН ${badge.amount ?? ''}`;
    case 'rebuy':
      return `ДОКУП +${badge.amount ?? 1000}`;
  }
}

function renderRebuyHearts(left: number, max: number): string {
  if (max <= 0) return 'БЕЗ ДОКУПОВ';
  let out = '';
  for (let i = 0; i < max; i++) {
    out += i < left ? '♥' : '♡';
  }
  return out;
}

function playPokerActionSfx(
  currentState: GameState,
  seatIdx: number,
  action: PlayerAction
): void {
  const actor = currentState.seats[seatIdx];
  if (!actor) return;
  const rawToCall = Math.max(0, currentState.currentBet - actor.streetBet);

  if (action.type === 'fold') {
    soundEngine.playCardFold();
  } else if (action.type === 'check') {
    soundEngine.playTableCheck();
  } else if (action.type === 'allin') {
    soundEngine.playAllIn();
  } else if (action.type === 'call') {
    if (rawToCall === 0) {
      soundEngine.playTableCheck();
    } else if (actor.chips <= rawToCall) {
      soundEngine.playAllIn();
    } else {
      soundEngine.playChipsBet(false);
    }
  } else if (action.type === 'raise') {
    const maxTarget = actor.streetBet + actor.chips;
    if ((action.amount ?? 0) >= maxTarget) {
      soundEngine.playAllIn();
    } else {
      soundEngine.playChipsBet(true);
    }
  }
}

export const PokerTable: React.FC<PokerTableProps> = ({
  mode,
  deckTheme,
  onChangeDeckTheme,
  audioSettings,
  onChangeAudioSettings,
  onExitToMenu,
}) => {
  const [state, setState] = useState<GameState>(() => createNewMatch(mode));
  const [raiseAmount, setRaiseAmount] = useState<number>(mode.bigBlind * 2);

  const human = state.seats[0];
  const legal = useMemo(() => getLegalActions(state, 0), [state]);

  useEffect(() => {
    if (legal.canRaise) {
      setRaiseAmount((prev) =>
        Math.max(legal.minRaiseTo, Math.min(legal.maxRaiseTo, prev))
      );
    }
  }, [
    legal.canRaise,
    legal.minRaiseTo,
    legal.maxRaiseTo,
    state.handNumber,
    state.street,
  ]);

  const playerCardPhases = useMemo(() => {
    if (human.folded || human.holeCards.length === 0) {
      return {};
    }
    return computePlayerCardPhases(human.holeCards, state.communityCards);
  }, [human.folded, human.holeCards, state.communityCards]);

  // Adaptive soundtrack intensity tied to pot threshold (600 / 2000), tournament level & all-ins
  useEffect(() => {
    musicEngine.setIntensity(computeMusicIntensity(state));
  }, [state]);

  // Track hand/board transitions & card phase awakenings for physical SFX
  const prevHandRef = useRef<number>(0);
  const prevBoardLenRef = useRef<number>(0);
  const prevCompleteRef = useRef<boolean>(false);
  const prevMatchStatusRef = useRef(state.matchStatus);
  const prevPhaseSignatureRef = useRef<{ hand: number; maxPhase: number; energizedCount: number }>({
    hand: 0,
    maxPhase: 1,
    energizedCount: 0,
  });

  useEffect(() => {
    if (state.handNumber !== prevHandRef.current) {
      prevHandRef.current = state.handNumber;
      prevBoardLenRef.current = state.communityCards.length;
      prevCompleteRef.current = state.isHandComplete;
      soundEngine.playCardDeal(0);
      soundEngine.playCardDeal(0.085);
      soundEngine.playCardDeal(0.17);
    } else if (state.communityCards.length > prevBoardLenRef.current) {
      const added = state.communityCards.length - prevBoardLenRef.current;
      prevBoardLenRef.current = state.communityCards.length;
      for (let i = 0; i < added; i++) {
        soundEngine.playCardDeal(i * 0.085);
      }
    }

    if (state.isHandComplete && !prevCompleteRef.current) {
      prevCompleteRef.current = true;
      if (state.awards.length > 0) {
        soundEngine.playPotWin();
      }
    } else if (!state.isHandComplete) {
      prevCompleteRef.current = false;
    }

    if (state.matchStatus !== prevMatchStatusRef.current) {
      prevMatchStatusRef.current = state.matchStatus;
      if (state.matchStatus === 'victory') {
        window.setTimeout(() => soundEngine.playVictoryJingle(), 260);
      } else if (state.matchStatus === 'defeat') {
        window.setTimeout(() => soundEngine.playDefeatJingle(), 260);
      }
    }
  }, [
    state.handNumber,
    state.communityCards.length,
    state.isHandComplete,
    state.awards.length,
    state.matchStatus,
  ]);

  useEffect(() => {
    const phases = Object.values(playerCardPhases);
    const maxPhase = phases.reduce((m, p) => (p > m ? p : m), 1);
    const energizedCount = phases.filter((p) => p >= 2).length;
    const prev = prevPhaseSignatureRef.current;

    const isNewHand = state.handNumber !== prev.hand;
    const escalated =
      maxPhase >= 2 &&
      (isNewHand ||
        maxPhase > prev.maxPhase ||
        (maxPhase === prev.maxPhase && energizedCount > prev.energizedCount));

    prevPhaseSignatureRef.current = {
      hand: state.handNumber,
      maxPhase,
      energizedCount,
    };

    if (escalated && !human.folded) {
      const timer = window.setTimeout(() => {
        soundEngine.playPhaseAwaken(maxPhase as 2 | 3);
      }, 150);
      return () => window.clearTimeout(timer);
    }
  }, [playerCardPhases, state.handNumber, human.folded]);

  const winningCardIdSet = useMemo(() => {
    const ids = new Set<string>();
    for (const award of state.awards) {
      for (const cid of award.winningCardIds ?? []) {
        ids.add(cid);
      }
    }
    return ids;
  }, [state.awards]);

  const winnerSeatsSet = useMemo(
    () => new Set(state.awards.map((a) => a.seatIndex)),
    [state.awards]
  );

  useEffect(() => {
    if (
      state.isHandComplete ||
      state.isAllInRunout ||
      state.matchStatus !== 'playing' ||
      state.actingSeat === null ||
      state.actingSeat === 0
    ) {
      return;
    }

    const botSeatIdx = state.actingSeat;
    const botLegal = getLegalActions(state, botSeatIdx);
    const observation = buildBotObservation(state, botSeatIdx, botLegal);
    const decision = decideBotAction(observation);

    const timer = window.setTimeout(() => {
      setState((current) => {
        if (current.actingSeat !== botSeatIdx || current.isHandComplete) {
          return current;
        }
        playPokerActionSfx(current, botSeatIdx, decision.action);
        return applyPlayerAction(current, botSeatIdx, decision.action);
      });
    }, decision.thinkMs);

    return () => window.clearTimeout(timer);
  }, [
    state.actingSeat,
    state.isHandComplete,
    state.isAllInRunout,
    state.matchStatus,
    state.street,
    state.pot,
    state.currentBet,
  ]);

  useEffect(() => {
    if (!state.isAllInRunout || state.isHandComplete) {
      return;
    }
    const timer = window.setTimeout(() => {
      setState((current) => stepAllInRunout(current));
    }, 1050);
    return () => window.clearTimeout(timer);
  }, [state.isAllInRunout, state.isHandComplete, state.street]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        (e.code === 'Space' || e.code === 'Enter') &&
        state.isHandComplete &&
        state.matchStatus === 'playing'
      ) {
        e.preventDefault();
        setState((curr) => startNextHand(curr));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state.isHandComplete, state.matchStatus]);

  const handleHumanAction = (action: PlayerAction) => {
    if (state.actingSeat !== 0 || state.isHandComplete) return;
    playPokerActionSfx(state, 0, action);
    setState((curr) => applyPlayerAction(curr, 0, action));
  };

  const betStep = Math.max(5, state.activeSmallBlind);

  const setPresetRaise = (target: number) => {
    if (!legal.canRaise) return;
    const clamped = Math.max(
      legal.minRaiseTo,
      Math.min(legal.maxRaiseTo, Math.round(target / betStep) * betStep)
    );
    setRaiseAmount(clamped);
  };

  const aliveBotsCount = state.seats.filter(
    (s) => !s.isHuman && !s.eliminated
  ).length;

  const isBloodMoon = Boolean(state.mode.blindDoubleEveryHands);
  const isThroneCarnage = state.mode.id === 'throne_carnage';

  const renderBotSeat = (seat: SeatPlayer) => {
    const isActing = state.actingSeat === seat.seatIndex && !state.isHandComplete;
    const isWinner = state.isHandComplete && winnerSeatsSet.has(seat.seatIndex);
    const badgeText = formatActionBadge(seat.lastAction);
    const showBotCards =
      state.revealAllActiveHands && !seat.folded && seat.holeCards.length === 2;
    // Symmetrical top-left & top-right seating when playing 3-handed (1 human + 2 bots)
    const visualPos =
      state.seats.length === 3
        ? seat.seatIndex === 1
          ? 2
          : 4
        : seat.seatIndex;

    return (
      <div
        key={seat.id}
        className={`seat-pod seat-pos-${visualPos} ${
          isActing ? 'seat-acting' : ''
        } ${seat.folded && !seat.eliminated ? 'seat-folded' : ''} ${
          seat.eliminated ? 'seat-eliminated' : ''
        } ${isWinner ? 'seat-winner' : ''}`}
      >
        <div className="seat-cards-row">
          {!seat.eliminated &&
            seat.holeCards.map((c, idx) => (
              <PixelPhaseCard
                key={c.id}
                card={showBotCards ? c : undefined}
                faceDown={!showBotCards}
                phase={1}
                deckTheme={deckTheme}
                size="sm"
                highlighted={showBotCards && winningCardIdSet.has(c.id)}
                dealDelayMs={idx * 70}
              />
            ))}
        </div>

        <div className="seat-plate">
          <div className="seat-plate-header">
            <span
              className="seat-avatar-dot"
              style={{ backgroundColor: seat.avatarColor }}
            />
            <div className="seat-identity">
              <span className="seat-name">{seat.name}</span>
              <span className="seat-role">{seat.title}</span>
            </div>
            {state.dealerSeat === seat.seatIndex && !seat.eliminated && (
              <span className="dealer-puck" title="Дилер">
                D
              </span>
            )}
          </div>

          {seat.eliminated ? (
            <div className="seat-busted-banner">ВЫБЫЛ</div>
          ) : (
            <div className="seat-stats-row">
              <span className="seat-chips-val">⬡ {seat.chips}</span>
              <span
                className="seat-rebuys"
                title={
                  state.mode.maxRebuys > 0
                    ? `Осталось докупов: ${seat.rebuysLeft}`
                    : 'Турнир без докупов'
                }
              >
                {renderRebuyHearts(seat.rebuysLeft, state.mode.maxRebuys)}
              </span>
            </div>
          )}

          {isActing && (
            <div className="bot-thinking-bar">
              <span>думает...</span>
            </div>
          )}

          {badgeText && !seat.eliminated && (
            <div className={`action-pill pill-${seat.lastAction?.type}`}>
              {badgeText}
            </div>
          )}
        </div>

        {seat.streetBet > 0 && (
          <div className="seat-bet-chips">
            <ChipStack amount={seat.streetBet} size="sm" />
          </div>
        )}
      </div>
    );
  };

  const humanIsActing = state.actingSeat === 0 && !state.isHandComplete;
  const humanIsWinner = state.isHandComplete && winnerSeatsSet.has(0);
  const humanBadge = formatActionBadge(human.lastAction);

  return (
    <div
      className={`table-screen ${isBloodMoon ? 'table-blood-moon' : ''} ${
        isThroneCarnage ? 'table-throne-carnage' : ''
      }`}
    >
      <header className="table-topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="pixel-btn pixel-btn-ghost pixel-btn-sm"
            onClick={onExitToMenu}
          >
            ← МЕНЮ
          </button>
          <span className="topbar-mode-name">{state.mode.title}</span>
          <span className="topbar-pill">Раздача #{state.handNumber}</span>
          <span
            className={`topbar-pill ${
              isBloodMoon ? 'pill-blood-moon' : ''
            }`}
          >
            {isBloodMoon
              ? `Ур.${state.blindLevel} • Блайнды ${state.activeSmallBlind}/${state.activeBigBlind}${
                  state.handsUntilBlindUp !== null
                    ? ` (×2 через ${state.handsUntilBlindUp})`
                    : ''
                }`
              : `Блайнды ${state.activeSmallBlind}/${state.activeBigBlind}`}
          </span>
        </div>

        <div className="topbar-right">
          <div className="topbar-deck-switch">
            {DECK_THEMES.map((d) => (
              <button
                key={d.id}
                type="button"
                className={`topbar-deck-btn ${
                  deckTheme === d.id ? 'topbar-deck-active' : ''
                }`}
                onClick={() => onChangeDeckTheme(d.id)}
              >
                {d.name}
              </button>
            ))}
          </div>
          <span className="topbar-pill pill-street">
            {STREET_LABELS_RU[state.street]}
          </span>
          <span className="topbar-pill">
            Ботов: {aliveBotsCount}/{state.mode.botCount}
          </span>
          <AudioControlPanel
            settings={audioSettings}
            onChange={onChangeAudioSettings}
          />
        </div>
      </header>

      <main className="arena-stage">
        <div className="poker-felt-oval">
          <div className="felt-inner-ring" />

          <div className="board-center">
            <div className="pot-banner">
              <span className="pot-label">БАНК</span>
              <ChipStack
                amount={state.pot}
                size="md"
                flying={state.isHandComplete}
              />
            </div>

            <div className="community-row">
              {[0, 1, 2, 3, 4].map((slotIdx) => {
                const card = state.communityCards[slotIdx];
                if (!card) {
                  return <div key={slotIdx} className="community-slot-empty" />;
                }
                return (
                  <PixelPhaseCard
                    key={card.id}
                    card={card}
                    phase={playerCardPhases[card.id] ?? 1}
                    deckTheme={deckTheme}
                    size="md"
                    highlighted={
                      state.isHandComplete && winningCardIdSet.has(card.id)
                    }
                    dealDelayMs={(slotIdx % 3) * 85}
                  />
                );
              })}
            </div>

            {state.isHandComplete && state.awards.length > 0 && (
              <div className="showdown-banner">
                <div className="showdown-awards">
                  {state.awards.map((award) => (
                    <div key={award.seatIndex} className="award-line">
                      <strong>{award.playerName}</strong> забирает{' '}
                      <span className="gold-text">{award.amount}</span> фишек
                      {award.handNameRu
                        ? ` — ${award.handNameRu}`
                        : ' (без вскрытия)'}
                    </div>
                  ))}
                </div>
                {state.rebuyNotices.length > 0 && (
                  <div className="rebuy-notices">
                    {state.rebuyNotices.map((note, idx) => (
                      <div key={idx} className="rebuy-note-line">
                        {note}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {state.seats.slice(1).map(renderBotSeat)}

          <div
            className={`human-seat-zone ${humanIsActing ? 'seat-acting' : ''} ${
              human.folded ? 'seat-folded' : ''
            } ${humanIsWinner ? 'seat-winner' : ''}`}
          >
            {human.streetBet > 0 && (
              <div className="human-bet-chips">
                <ChipStack amount={human.streetBet} size="sm" />
              </div>
            )}

            <div className="human-cards-fan">
              {human.holeCards.map((card, idx) => (
                <PixelPhaseCard
                  key={card.id}
                  card={card}
                  phase={playerCardPhases[card.id] ?? 1}
                  deckTheme={deckTheme}
                  size="lg"
                  highlighted={
                    state.isHandComplete && winningCardIdSet.has(card.id)
                  }
                  dealDelayMs={idx * 90}
                />
              ))}
            </div>

            <div className="human-hud-plate">
              <div className="seat-plate-header">
                <span
                  className="seat-avatar-dot"
                  style={{ backgroundColor: human.avatarColor }}
                />
                <div className="seat-identity">
                  <span className="seat-name">{human.name}</span>
                  <span className="seat-role">{human.title}</span>
                </div>
                {state.dealerSeat === 0 && (
                  <span className="dealer-puck" title="Дилер">
                    D
                  </span>
                )}
              </div>
              <div className="seat-stats-row">
                <span className="seat-chips-val">⬡ {human.chips}</span>
                <span className="seat-rebuys">
                  {state.mode.maxRebuys > 0
                    ? `Докупы: ${renderRebuyHearts(
                        human.rebuysLeft,
                        state.mode.maxRebuys
                      )}`
                    : 'БЕЗ ДОКУПОВ'}
                </span>
              </div>
              {humanBadge && (
                <div className={`action-pill pill-${human.lastAction?.type}`}>
                  {humanBadge}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="action-dock">
        {state.isHandComplete && state.matchStatus === 'playing' ? (
          <div className="next-hand-bar">
            <button
              type="button"
              className="pixel-btn pixel-btn-primary pixel-btn-lg"
              onClick={() => setState((curr) => startNextHand(curr))}
            >
              СЛЕДУЮЩАЯ РАЗДАЧА (ПРОБЕЛ) →
            </button>
          </div>
        ) : humanIsActing ? (
          <div className="controls-grid">
            <div className="primary-actions">
              <button
                type="button"
                className="pixel-btn pixel-btn-danger"
                onClick={() => handleHumanAction({ type: 'fold' })}
              >
                ПАС
              </button>

              {legal.canCheck ? (
                <button
                  type="button"
                  className="pixel-btn pixel-btn-secondary"
                  onClick={() => handleHumanAction({ type: 'check' })}
                >
                  ЧЕК
                </button>
              ) : (
                <button
                  type="button"
                  className="pixel-btn pixel-btn-secondary"
                  onClick={() => handleHumanAction({ type: 'call' })}
                >
                  {legal.callAmount >= human.chips
                    ? `КОЛЛ ОЛЛ-ИН (${legal.callAmount})`
                    : `УРАВНЯТЬ ${legal.callAmount}`}
                </button>
              )}

              {legal.canRaise && (
                <button
                  type="button"
                  className="pixel-btn pixel-btn-primary"
                  onClick={() =>
                    handleHumanAction(
                      raiseAmount >= legal.maxRaiseTo
                        ? { type: 'allin' }
                        : { type: 'raise', amount: raiseAmount }
                    )
                  }
                >
                  {raiseAmount >= legal.maxRaiseTo
                    ? `ОЛЛ-ИН (${legal.maxRaiseTo})`
                    : state.currentBet === 0
                    ? `СТАВКА ${raiseAmount}`
                    : `РЕЙЗ ДО ${raiseAmount}`}
                </button>
              )}
            </div>

            {legal.canRaise && (
              <div className="raise-controls">
                <input
                  type="range"
                  className="pixel-slider"
                  min={legal.minRaiseTo}
                  max={legal.maxRaiseTo}
                  step={betStep}
                  value={raiseAmount}
                  onChange={(e) => setRaiseAmount(Number(e.target.value))}
                />
                <div className="raise-presets">
                  <button
                    type="button"
                    className="preset-chip-btn"
                    onClick={() => setPresetRaise(legal.minRaiseTo)}
                  >
                    Мин ({legal.minRaiseTo})
                  </button>
                  <button
                    type="button"
                    className="preset-chip-btn"
                    onClick={() =>
                      setPresetRaise(
                        state.currentBet + Math.floor(state.pot * 0.5)
                      )
                    }
                  >
                    1/2 Банка
                  </button>
                  <button
                    type="button"
                    className="preset-chip-btn"
                    onClick={() => setPresetRaise(state.currentBet + state.pot)}
                  >
                    Банк
                  </button>
                  <button
                    type="button"
                    className="preset-chip-btn preset-allin"
                    onClick={() => setRaiseAmount(legal.maxRaiseTo)}
                  >
                    ОЛЛ-ИН ({legal.maxRaiseTo})
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="waiting-turn-status">
            {state.isAllInRunout
              ? 'Олл-ин! Открываем оставшиеся карты на столе...'
              : state.actingSeat !== null
              ? `Ходит ${state.seats[state.actingSeat]?.name} (${state.seats[state.actingSeat]?.title})...`
              : 'Ожидание...'}
          </div>
        )}
      </footer>

      <EndGameModal
        state={state}
        onConfirmRebuy={() =>
          setState((curr) => startNextHand(confirmPlayerRebuy(curr)))
        }
        onDeclineRebuy={() => setState((curr) => declinePlayerRebuy(curr))}
        onRestartMatch={() => setState(createNewMatch(mode))}
        onExitToMenu={onExitToMenu}
      />
    </div>
  );
};
