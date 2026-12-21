import React from 'react';

export interface ChipStackProps {
  amount: number;
  size?: 'sm' | 'md';
  flying?: boolean;
}

interface ChipTier {
  value: number;
  color: string;
  edge: string;
}

const CHIP_TIERS: ChipTier[] = [
  { value: 5000, color: '#d90429', edge: '#ffd166' },
  { value: 1000, color: '#ffb703', edge: '#fff3b0' },
  { value: 500, color: '#9d4edd', edge: '#e0aaff' },
  { value: 100, color: '#212529', edge: '#ffd166' },
  { value: 25, color: '#2d6a4f', edge: '#95d5b2' },
  { value: 10, color: '#1d3557', edge: '#a8dadc' },
  { value: 5, color: '#c1121f', edge: '#ffd6dd' },
  { value: 1, color: '#adb5bd', edge: '#ffffff' },
];

function decomposeChips(amount: number): ChipTier[] {
  let rem = Math.max(0, Math.floor(amount));
  const chips: ChipTier[] = [];
  for (const tier of CHIP_TIERS) {
    while (rem >= tier.value && chips.length < 7) {
      chips.push(tier);
      rem -= tier.value;
    }
  }
  if (chips.length === 0 && amount > 0) {
    chips.push(CHIP_TIERS[CHIP_TIERS.length - 1]);
  }
  return chips;
}

export const ChipStack: React.FC<ChipStackProps> = ({
  amount,
  size = 'sm',
  flying = false,
}) => {
  if (amount <= 0) return null;
  const discs = decomposeChips(amount);

  return (
    <div className={`chip-stack chip-stack-${size} ${flying ? 'chip-flying' : ''}`}>
      <div className="chip-tower">
        {discs.map((disc, idx) => (
          <span
            key={idx}
            className="chip-disc"
            style={{
              backgroundColor: disc.color,
              borderColor: disc.edge,
              transform: `translateY(${-idx * 3}px)`,
              zIndex: idx + 1,
            }}
          />
        ))}
      </div>
      <span className="chip-amount-label">{amount}</span>
    </div>
  );
};
