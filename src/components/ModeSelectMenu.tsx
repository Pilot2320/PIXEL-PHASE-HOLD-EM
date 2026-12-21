import React, { useState } from 'react';
import { DECK_THEMES, SUIT_VISUALS } from '../art/deckThemes';
import { suitSymbol } from '../engine/cards';
import { GAME_MODES, GAME_TITLE } from '../engine/modes';
import {
  Card,
  DeckThemeId,
  GameModeConfig,
  Rank,
  Suit,
} from '../engine/types';
import { AudioSettings } from '../audio/audioConfig';
import { AudioControlPanel } from './AudioControlPanel';
import { MenuLiveDemoTable } from './MenuLiveDemoTable';
import { PixelPhaseCard } from './PixelPhaseCard';

export interface ModeSelectMenuProps {
  deckTheme: DeckThemeId;
  onChangeDeckTheme: (deck: DeckThemeId) => void;
  audioSettings: AudioSettings;
  onChangeAudioSettings: (next: AudioSettings) => void;
  onStartMode: (mode: GameModeConfig) => void;
}

const PREVIEW_RANKS: { rank: Rank; label: string }[] = [
  { rank: 11, label: 'J' },
  { rank: 12, label: 'Q' },
  { rank: 13, label: 'K' },
  { rank: 14, label: 'A' },
];

const PREVIEW_SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export const ModeSelectMenu: React.FC<ModeSelectMenuProps> = ({
  deckTheme,
  onChangeDeckTheme,
  audioSettings,
  onChangeAudioSettings,
  onStartMode,
}) => {
  const [selectedId, setSelectedId] = useState<string>(GAME_MODES[0].id);
  const [previewRank, setPreviewRank] = useState<Rank>(11);
  const [previewSuit, setPreviewSuit] = useState<Suit>('hearts');

  const selectedMode =
    GAME_MODES.find((m) => m.id === selectedId) ?? GAME_MODES[0];

  const previewCard: Card = {
    id: `${previewRank}_${previewSuit}`,
    rank: previewRank,
    suit: previewSuit,
  };

  return (
    <div className="menu-screen-v2">
      {/* Live attract-mode poker match running in center background */}
      <MenuLiveDemoTable deckTheme={deckTheme} />

      {/* TOP RIGHT: Quick Audio Mixer */}
      <div className="menu-audio-corner">
        <AudioControlPanel
          settings={audioSettings}
          onChange={onChangeAudioSettings}
        />
      </div>

      {/* TOP CENTER: Brand Title & Pixel Deck Universe Switcher */}
      <header className="menu-top-bar">
        <div className="menu-brand-block">
          <span className="menu-kicker">
            ПИКСЕЛЬНЫЙ ПОКЕР • ЖИВЫЕ ФАЗЫ КАРТ • БЕЗ ИСТОРИИ РАЗДАЧ
          </span>
          <h1 className="menu-brand-title">{GAME_TITLE}</h1>
        </div>

        <div className="deck-selector-strip">
          <span className="deck-strip-label">ВСЕЛЕННАЯ КОЛОДЫ:</span>
          <div className="deck-pills-row">
            {DECK_THEMES.map((d) => {
              const active = d.id === deckTheme;
              return (
                <button
                  key={d.id}
                  type="button"
                  className={`deck-theme-pill ${active ? 'deck-pill-active' : ''}`}
                  style={
                    active
                      ? {
                          borderColor: d.accentColor,
                          boxShadow: `0 0 14px ${d.accentColor}55`,
                        }
                      : undefined
                  }
                  onClick={() => onChangeDeckTheme(d.id)}
                >
                  <strong>{d.name}</strong>
                  <span>{d.tag}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* BOTTOM LEFT CORNER: Compact Mode Selector & Start CTA */}
      <section className="menu-corner-modes">
        <div className="panel-corner-header">
          <span className="section-heading">РЕЖИМ ИГРЫ</span>
        </div>

        <div className="compact-modes-tabs">
          {GAME_MODES.map((mode) => {
            const isSelected = mode.id === selectedMode.id;
            return (
              <button
                key={mode.id}
                type="button"
                className={`compact-mode-item ${
                  isSelected ? 'compact-mode-active' : ''
                } ${!mode.available ? 'mode-locked' : ''}`}
                onClick={() => setSelectedId(mode.id)}
              >
                <div className="compact-mode-row">
                  <span className="compact-mode-name">{mode.title}</span>
                  <span
                    className={`mode-badge ${
                      mode.available ? 'badge-ready' : 'badge-soon'
                    }`}
                  >
                    {mode.badgeText}
                  </span>
                </div>
                <div className="compact-mode-meta">
                  <span>{mode.botCount + 1} игр.</span>
                  <span>•</span>
                  <span>Стек {mode.startingChips}</span>
                  <span>•</span>
                  <span>
                    Блайнды {mode.smallBlind}/{mode.bigBlind}
                    {mode.blindDoubleEveryHands
                      ? ` (×2/${mode.blindDoubleEveryHands}р)`
                      : ''}
                  </span>
                  <span>•</span>
                  <span>
                    {mode.maxRebuys > 0
                      ? `Докупы: ${mode.maxRebuys}×`
                      : '0 докупов'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <p className="selected-mode-summary">{selectedMode.description}</p>

        <button
          type="button"
          className="pixel-btn pixel-btn-primary pixel-btn-block"
          disabled={!selectedMode.available}
          onClick={() => selectedMode.available && onStartMode(selectedMode)}
        >
          {selectedMode.available
            ? `СЕСТЬ ЗА СТОЛ — ${selectedMode.title.toUpperCase()} ▶`
            : 'РЕЖИМ В РАЗРАБОТКЕ'}
        </button>
      </section>

      {/* BOTTOM RIGHT CORNER: Interactive Live Card Phase & 4-Color Suit Showcase */}
      <aside className="menu-corner-showcase">
        <div className="showcase-top-controls">
          <div>
            <span className="section-heading">ФАЗЫ ЖИВЫХ КАРТ</span>
            <div className="showcase-mini-hint">
              Меняются на руке и столе только для тебя
            </div>
          </div>

          <div className="preview-toggles">
            <div className="mini-btn-group">
              {PREVIEW_RANKS.map((r) => (
                <button
                  key={r.rank}
                  type="button"
                  className={`mini-toggle-btn ${
                    previewRank === r.rank ? 'mini-active' : ''
                  }`}
                  onClick={() => setPreviewRank(r.rank)}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <div className="mini-btn-group">
              {PREVIEW_SUITS.map((s) => {
                const sv = SUIT_VISUALS[s];
                return (
                  <button
                    key={s}
                    type="button"
                    className={`mini-toggle-btn ${
                      previewSuit === s ? 'mini-active' : ''
                    }`}
                    style={{
                      color: sv.stripeColor,
                      borderColor:
                        previewSuit === s ? sv.stripeColor : undefined,
                    }}
                    title={sv.labelRu}
                    onClick={() => setPreviewSuit(s)}
                  >
                    {suitSymbol(s)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="phase-trio-compact">
          <div className="phase-demo-item">
            <PixelPhaseCard
              card={previewCard}
              phase={1}
              deckTheme={deckTheme}
              size="md"
            />
            <div className="phase-caption">
              <strong>Фаза I</strong>
              <span>Спокойно</span>
            </div>
          </div>
          <div className="phase-demo-item">
            <PixelPhaseCard
              card={previewCard}
              phase={2}
              deckTheme={deckTheme}
              size="md"
            />
            <div className="phase-caption">
              <strong>Фаза II</strong>
              <span>Пара / 2 пары</span>
            </div>
          </div>
          <div className="phase-demo-item">
            <PixelPhaseCard
              card={previewCard}
              phase={3}
              deckTheme={deckTheme}
              size="md"
            />
            <div className="phase-caption">
              <strong>Фаза III</strong>
              <span>Сет и выше</span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
