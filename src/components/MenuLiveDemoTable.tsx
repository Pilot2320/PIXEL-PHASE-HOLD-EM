import React, { useEffect, useMemo, useState } from 'react';
import { decideBotAction } from '../ai/botBrain';
import { buildBotObservation } from '../ai/botTypes';
import { computePlayerCardPhases } from '../engine/evaluator';
import {
  applyPlayerAction,
  confirmPlayerRebuy,
  createNewMatch,
  getLegalActions,
  startNextHand,
  stepAllInRunout,
} from '../engine/gameEngine';
import { GAME_MODES } from '../engine/modes';
import { DeckThemeId, GameState } from '../engine/types';
import { ChipStack } from './ChipStack';
import { PixelPhaseCard } from './PixelPhaseCard';

export interface MenuLiveDemoTableProps {
  deckTheme: DeckThemeId;
}

/**
 * Autonomous attract-mode poker simulation running in the center background
 * of the main menu so players immediately see live gameplay, chip motion,
 * and reactive card phase awakenings.
 */
export const MenuLiveDemoTable: React.FC<MenuLiveDemoTableProps> = ({
  deckTheme,
}) => {
  const [demoState, setDemoState] = useState<GameState>(() =>
    createNewMatch(GAME_MODES[0])
  );

  useEffect(() => {
    const delay = demoState.isHandComplete
      ? 1850
      : demoState.isAllInRunout
      ? 850
      : 680;

    const timer = window.setTimeout(() => {
      setDemoState((curr) => {
        if (
          curr.matchStatus === 'victory' ||
          curr.matchStatus === 'defeat' ||
          curr.handNumber > 40
        ) {
          return createNewMatch(GAME_MODES[0]);
        }
        if (curr.matchStatus === 'awaiting_player_rebuy') {
          return startNextHand(confirmPlayerRebuy(curr));
        }
        if (curr.isHandComplete) {
          return startNextHand(curr);
        }
        if (curr.isAllInRunout) {
          return stepAllInRunout(curr);
        }
        const actor = curr.actingSeat;
        if (actor === null) {
          return startNextHand(curr);
        }
        const legal = getLegalActions(curr, actor);
        const obs = buildBotObservation(curr, actor, legal);
        const decision = decideBotAction(obs);
        return applyPlayerAction(curr, actor, decision.action);
      });
    }, delay);

    return () => window.clearTimeout(timer);
  }, [demoState]);

  const showcaseHero = demoState.seats[0];
  const heroPhases = useMemo(() => {
    if (showcaseHero.folded || showcaseHero.holeCards.length === 0) {
      return {};
    }
    return computePlayerCardPhases(
      showcaseHero.holeCards,
      demoState.communityCards
    );
  }, [showcaseHero.folded, showcaseHero.holeCards, demoState.communityCards]);

  return (
    <div className="menu-demo-stage" aria-hidden="true">
      <div className="menu-demo-oval">
        <div className="felt-inner-ring" />

        {/* 5 Bot seats around the attract-mode table */}
        {demoState.seats.slice(1).map((seat) => {
          const isActing =
            demoState.actingSeat === seat.seatIndex && !demoState.isHandComplete;
          const reveal =
            demoState.revealAllActiveHands && !seat.folded && !seat.eliminated;
          return (
            <div
              key={seat.id}
              className={`demo-seat demo-seat-${seat.seatIndex} ${
                isActing ? 'demo-seat-acting' : ''
              } ${seat.folded ? 'seat-folded' : ''}`}
            >
              <div className="demo-seat-cards">
                {!seat.eliminated &&
                  seat.holeCards.map((c) => (
                  <PixelPhaseCard
                    key={c.id}
                    card={reveal ? c : undefined}
                    faceDown={!reveal}
                    deckTheme={deckTheme}
                    size="sm"
                  />
                  ))}
              </div>
              <div className="demo-seat-tag">
                <span>{seat.name}</span>
                <span className="gold-text">⬡{seat.chips}</span>
              </div>
              {seat.streetBet > 0 && (
                <div className="demo-seat-bet">
                  <ChipStack amount={seat.streetBet} size="sm" />
                </div>
              )}
            </div>
          );
        })}

        {/* Center Board & Pot */}
        <div className="demo-board-center">
          <div className="pot-banner">
            <span className="pot-label">LIVE-ПАРТИЯ • БАНК</span>
            <ChipStack
              amount={demoState.pot}
              size="sm"
              flying={demoState.isHandComplete}
            />
          </div>
          <div className="demo-community-row">
            {[0, 1, 2, 3, 4].map((idx) => {
              const card = demoState.communityCards[idx];
              if (!card) {
                return <div key={idx} className="demo-slot-empty" />;
              }
              return (
                <PixelPhaseCard
                  key={card.id}
                  card={card}
                  phase={heroPhases[card.id] ?? 1}
                  deckTheme={deckTheme}
                  size="sm"
                />
              );
            })}
          </div>
        </div>

        {/* Bottom open showcase hand so player sees reactive phase changes live */}
        <div
          className={`demo-hero-hand ${
            showcaseHero.folded ? 'seat-folded' : ''
          }`}
        >
          <div className="demo-seat-cards">
            {showcaseHero.holeCards.map((card) => (
              <PixelPhaseCard
                key={card.id}
                card={card}
                phase={heroPhases[card.id] ?? 1}
                deckTheme={deckTheme}
                size="md"
              />
            ))}
          </div>
        </div>
      </div>

      {/* Atmospheric vignette dimming so foreground corner HUDs stay crystal clear */}
      <div className="menu-demo-vignette" />
    </div>
  );
};
