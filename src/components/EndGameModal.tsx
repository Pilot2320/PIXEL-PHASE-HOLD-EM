import React from 'react';
import { GameState } from '../engine/types';

export interface EndGameModalProps {
  state: GameState;
  onConfirmRebuy: () => void;
  onDeclineRebuy: () => void;
  onRestartMatch: () => void;
  onExitToMenu: () => void;
}

export const EndGameModal: React.FC<EndGameModalProps> = ({
  state,
  onConfirmRebuy,
  onDeclineRebuy,
  onRestartMatch,
  onExitToMenu,
}) => {
  const human = state.seats[0];
  const eliminatedBots = state.seats.filter(
    (s) => !s.isHuman && s.eliminated
  ).length;
  const totalBots = state.seats.length - 1;

  if (state.matchStatus === 'awaiting_player_rebuy') {
    return (
      <div className="modal-overlay">
        <div className="pixel-modal modal-rebuy">
          <div className="modal-tag">СТЕК РАЗБИТ В 0</div>
          <h2 className="modal-title">ИСПОЛЬЗОВАТЬ ДОКУП?</h2>
          <p className="modal-text">
            Ты проиграл все фишки. По правилам стола доступен возврат в бой на{' '}
            <strong>{state.mode.startingChips} фишек</strong>.
          </p>
          <div className="modal-stats">
            <div>
              <span>Осталось докупов:</span>
              <strong>
                {human.rebuysLeft} из {state.mode.maxRebuys}
              </strong>
            </div>
            <div>
              <span>Выбито ботов:</span>
              <strong>
                {eliminatedBots} / {totalBots}
              </strong>
            </div>
          </div>
          <div className="modal-actions">
            <button
              type="button"
              className="pixel-btn pixel-btn-primary"
              onClick={onConfirmRebuy}
            >
              ДОКУПИТЬ {state.mode.startingChips} ФИШЕК
            </button>
            <button
              type="button"
              className="pixel-btn pixel-btn-danger"
              onClick={onDeclineRebuy}
            >
              СДАТЬСЯ
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (state.matchStatus === 'victory') {
    const usedRebuys = state.mode.maxRebuys - human.rebuysLeft;
    return (
      <div className="modal-overlay">
        <div className="pixel-modal modal-victory">
          <div className="modal-tag tag-victory">ВСЕ СОПЕРНИКИ ПОВЕРЖЕНЫ</div>
          <h2 className="modal-title title-victory">ПОБЕДА!</h2>
          <p className="modal-text">
            Ты обобрал до нитки всех пятерых соперников, лишив их стартовых
            стеков и всех докупов!
          </p>
          <div className="modal-stats">
            <div>
              <span>Итоговый стек:</span>
              <strong>{human.chips} фишек</strong>
            </div>
            <div>
              <span>Раздач сыграно:</span>
              <strong>{state.handNumber}</strong>
            </div>
            <div>
              <span>Потрачено докупов:</span>
              <strong>
                {usedRebuys} / {state.mode.maxRebuys}
              </strong>
            </div>
          </div>
          <div className="modal-actions">
            <button
              type="button"
              className="pixel-btn pixel-btn-primary"
              onClick={onRestartMatch}
            >
              НОВАЯ ПАРТИЯ
            </button>
            <button
              type="button"
              className="pixel-btn pixel-btn-ghost"
              onClick={onExitToMenu}
            >
              В МЕНЮ РЕЖИМОВ
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (state.matchStatus === 'defeat') {
    return (
      <div className="modal-overlay">
        <div className="pixel-modal modal-defeat">
          <div className="modal-tag tag-defeat">ФИШЕК БОЛЬШЕ НЕТ</div>
          <h2 className="modal-title title-defeat">ПОРАЖЕНИЕ</h2>
          <p className="modal-text">
            Ты вылетел из-за стола, не сумев разорить всех соперников. Боссы
            забрали золото себе.
          </p>
          <div className="modal-stats">
            <div>
              <span>Выбито соперников:</span>
              <strong>
                {eliminatedBots} / {totalBots}
              </strong>
            </div>
            <div>
              <span>Раздач продержался:</span>
              <strong>{state.handNumber}</strong>
            </div>
          </div>
          <div className="modal-actions">
            <button
              type="button"
              className="pixel-btn pixel-btn-primary"
              onClick={onRestartMatch}
            >
              РЕВАНШ
            </button>
            <button
              type="button"
              className="pixel-btn pixel-btn-ghost"
              onClick={onExitToMenu}
            >
              В МЕНЮ РЕЖИМОВ
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
