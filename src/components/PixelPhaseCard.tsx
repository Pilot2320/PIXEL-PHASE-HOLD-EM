import React, { useEffect, useRef, useState } from 'react';
import { getDeckThemeMeta, SUIT_VISUALS } from '../art/deckThemes';
import {
  PIXEL_H,
  PIXEL_W,
  renderCardBackToCanvas,
  renderCardSceneToCanvas,
} from '../art/pixelCardArt';
import { formatRank, suitSymbol } from '../engine/cards';
import { Card, CardPhase, DeckThemeId } from '../engine/types';

export interface PixelPhaseCardProps {
  card?: Card;
  faceDown?: boolean;
  phase?: CardPhase;
  deckTheme?: DeckThemeId;
  size?: 'sm' | 'md' | 'lg';
  highlighted?: boolean;
  dealDelayMs?: number;
}

export const PixelPhaseCard: React.FC<PixelPhaseCardProps> = ({
  card,
  faceDown = false,
  phase = 1,
  deckTheme = 'crimson_biome',
  size = 'md',
  highlighted = false,
  dealDelayMs = 0,
}) => {
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [displayedPhase, setDisplayedPhase] = useState<CardPhase>(phase);
  const [fadingFromPhase, setFadingFromPhase] = useState<CardPhase | null>(null);
  const [morphActive, setMorphActive] = useState(false);

  useEffect(() => {
    if (phase !== displayedPhase) {
      setFadingFromPhase(displayedPhase);
      setDisplayedPhase(phase);
      setMorphActive(true);
      const timer = window.setTimeout(() => {
        setFadingFromPhase(null);
        setMorphActive(false);
      }, 680);
      return () => window.clearTimeout(timer);
    }
  }, [phase, displayedPhase]);

  useEffect(() => {
    let tick = Math.floor(Math.random() * 12);
    const draw = () => {
      tick += 1;
      const canvas = baseCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          if (faceDown || !card) {
            renderCardBackToCanvas(ctx, tick, deckTheme);
          } else {
            renderCardSceneToCanvas(
              ctx,
              card.rank,
              card.suit,
              displayedPhase,
              tick,
              deckTheme
            );
          }
        }
      }

      if (fadingFromPhase !== null && !faceDown && card) {
        const prevCanvas = prevCanvasRef.current;
        if (prevCanvas) {
          const pCtx = prevCanvas.getContext('2d');
          if (pCtx) {
            renderCardSceneToCanvas(
              pCtx,
              card.rank,
              card.suit,
              fadingFromPhase,
              tick,
              deckTheme
            );
          }
        }
      }
    };

    draw();
    const interval = window.setInterval(draw, 115);
    return () => window.clearInterval(interval);
  }, [card, faceDown, displayedPhase, fadingFromPhase, deckTheme]);

  const suitVis = card ? SUIT_VISUALS[card.suit] : null;
  const deckMeta = getDeckThemeMeta(deckTheme);
  const phaseClass = faceDown ? 'phase-back' : `phase-${displayedPhase}`;
  const morphClass = morphActive ? 'phase-morphing' : '';
  const highlightClass = highlighted ? 'card-winner-glow' : '';

  return (
    <div
      className={`pixel-phase-card card-${size} ${phaseClass} ${morphClass} ${highlightClass}`}
      style={{ animationDelay: `${dealDelayMs}ms` }}
    >
      <div className="card-pixel-viewport">
        <canvas
          ref={baseCanvasRef}
          width={PIXEL_W}
          height={PIXEL_H}
          className="card-pixel-canvas"
        />
        {fadingFromPhase !== null && !faceDown && (
          <canvas
            ref={prevCanvasRef}
            width={PIXEL_W}
            height={PIXEL_H}
            className="card-pixel-canvas card-pixel-prev-fade"
          />
        )}
        {morphActive && !faceDown && <div className="card-morph-flash" />}
      </div>

      {!faceDown && card && suitVis && (
        <>
          <div
            className="card-suit-ribbon"
            style={{ backgroundColor: suitVis.stripeColor }}
          />

          <div
            className="card-corner card-corner-top"
            style={{
              backgroundColor: suitVis.badgeBg,
              borderColor: suitVis.badgeBorder,
              color: suitVis.glyphColor,
            }}
          >
            <span className="card-rank">{formatRank(card.rank)}</span>
            <span
              className="card-suit"
              style={{ color: suitVis.stripeColor }}
            >
              {suitSymbol(card.suit)}
            </span>
          </div>

          <div className="card-boss-plate">
            <span>{deckMeta.rankTitles[card.rank]}</span>
          </div>

          <div
            className="card-corner card-corner-bottom"
            style={{
              backgroundColor: suitVis.badgeBg,
              borderColor: suitVis.badgeBorder,
              color: suitVis.glyphColor,
            }}
          >
            <span className="card-rank">{formatRank(card.rank)}</span>
            <span
              className="card-suit"
              style={{ color: suitVis.stripeColor }}
            >
              {suitSymbol(card.suit)}
            </span>
          </div>
        </>
      )}
    </div>
  );
};
