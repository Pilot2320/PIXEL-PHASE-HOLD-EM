import React, { useState } from 'react';
import { ModeSelectMenu } from './components/ModeSelectMenu';
import { PokerTable } from './components/PokerTable';
import { DeckThemeId, GameModeConfig } from './engine/types';

export const App: React.FC = () => {
  const [activeMode, setActiveMode] = useState<GameModeConfig | null>(null);
  const [deckTheme, setDeckTheme] = useState<DeckThemeId>('crimson_biome');

  if (!activeMode) {
    return (
      <ModeSelectMenu
        deckTheme={deckTheme}
        onChangeDeckTheme={setDeckTheme}
        onStartMode={(mode) => setActiveMode(mode)}
      />
    );
  }

  return (
    <PokerTable
      mode={activeMode}
      deckTheme={deckTheme}
      onChangeDeckTheme={setDeckTheme}
      onExitToMenu={() => setActiveMode(null)}
    />
  );
};
