import React, { useEffect, useState } from 'react';
import {
  AudioSettings,
  computeMusicIntensity,
  loadAudioSettings,
  saveAudioSettings,
} from './audio/audioConfig';
import { musicEngine } from './audio/musicEngine';
import { soundEngine } from './audio/soundEngine';
import { ModeSelectMenu } from './components/ModeSelectMenu';
import { PokerTable } from './components/PokerTable';
import { DeckThemeId, GameModeConfig } from './engine/types';

export const App: React.FC = () => {
  const [activeMode, setActiveMode] = useState<GameModeConfig | null>(null);
  const [deckTheme, setDeckTheme] = useState<DeckThemeId>('crimson_biome');
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    loadAudioSettings()
  );

  // Unlock Web Audio & start adaptive background soundtrack on first user gesture (or immediately in Electron)
  useEffect(() => {
    const activateAudio = () => {
      soundEngine.unlock();
      musicEngine.start();
    };
    activateAudio();
    window.addEventListener('pointerdown', activateAudio, { passive: true });
    window.addEventListener('keydown', activateAudio, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', activateAudio);
      window.removeEventListener('keydown', activateAudio);
    };
  }, []);

  useEffect(() => {
    saveAudioSettings(audioSettings);
    soundEngine.setSettings(audioSettings.muted, audioSettings.sfxVolume);
    musicEngine.setSettings(audioSettings.muted, audioSettings.musicVolume);
  }, [audioSettings]);

  useEffect(() => {
    musicEngine.setDeckTheme(deckTheme);
  }, [deckTheme]);

  useEffect(() => {
    if (!activeMode) {
      musicEngine.setIntensity(computeMusicIntensity(null));
    }
  }, [activeMode]);

  if (!activeMode) {
    return (
      <ModeSelectMenu
        deckTheme={deckTheme}
        onChangeDeckTheme={setDeckTheme}
        audioSettings={audioSettings}
        onChangeAudioSettings={setAudioSettings}
        onStartMode={(mode) => setActiveMode(mode)}
      />
    );
  }

  return (
    <PokerTable
      mode={activeMode}
      deckTheme={deckTheme}
      onChangeDeckTheme={setDeckTheme}
      audioSettings={audioSettings}
      onChangeAudioSettings={setAudioSettings}
      onExitToMenu={() => setActiveMode(null)}
    />
  );
};
