import React, { useState } from 'react';
import { AudioSettings } from '../audio/audioConfig';

export interface AudioControlPanelProps {
  settings: AudioSettings;
  onChange: (next: AudioSettings) => void;
}

export const AudioControlPanel: React.FC<AudioControlPanelProps> = ({
  settings,
  onChange,
}) => {
  const [open, setOpen] = useState(false);

  const toggleMute = () => {
    onChange({ ...settings, muted: !settings.muted });
  };

  return (
    <div className="audio-control-wrap">
      <div className="audio-pill-group">
        <button
          type="button"
          className={`audio-icon-btn ${settings.muted ? 'audio-muted' : ''}`}
          title={settings.muted ? 'Включить звук' : 'Выключить звук'}
          onClick={toggleMute}
        >
          {settings.muted ? '🔇 БЕЗ ЗВУКА' : '🔊 ЗВУК'}
        </button>
        <button
          type="button"
          className="audio-expand-btn"
          title="Настройки громкости"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? '▴' : '▾'}
        </button>
      </div>

      {open && (
        <div className="audio-mixer-popover">
          <div className="mixer-row">
            <div className="mixer-label-line">
              <span>МУЗЫКА</span>
              <strong>
                {settings.muted ? '0%' : `${Math.round(settings.musicVolume * 100)}%`}
              </strong>
            </div>
            <input
              type="range"
              className="pixel-slider"
              min={0}
              max={100}
              step={2}
              value={Math.round(settings.musicVolume * 100)}
              onChange={(e) =>
                onChange({
                  ...settings,
                  muted: false,
                  musicVolume: Number(e.target.value) / 100,
                })
              }
            />
          </div>

          <div className="mixer-row">
            <div className="mixer-label-line">
              <span>ЭФФЕКТЫ</span>
              <strong>
                {settings.muted ? '0%' : `${Math.round(settings.sfxVolume * 100)}%`}
              </strong>
            </div>
            <input
              type="range"
              className="pixel-slider"
              min={0}
              max={100}
              step={2}
              value={Math.round(settings.sfxVolume * 100)}
              onChange={(e) =>
                onChange({
                  ...settings,
                  muted: false,
                  sfxVolume: Number(e.target.value) / 100,
                })
              }
            />
          </div>
        </div>
      )}
    </div>
  );
};
