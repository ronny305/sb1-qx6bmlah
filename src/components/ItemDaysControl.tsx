import React from 'react';
import { Minus, Plus } from 'lucide-react';

interface ItemDaysControlProps {
  days: number;
  rentalDays: number;
  disabled: boolean;
  onChange: (days: number) => void;
}

const ItemDaysControl: React.FC<ItemDaysControlProps> = ({ days, rentalDays, disabled, onChange }) => {
  const isCustom = days < rentalDays;
  const set = (value: number) => onChange(Math.min(Math.max(1, value), rentalDays));

  return (
    <div>
      <span className="text-gray-600">Days:</span>
      <div className="flex items-center gap-1 mt-0.5">
        <button
          type="button"
          onClick={() => set(days - 1)}
          disabled={disabled || days <= 1}
          aria-label="Fewer days"
          className="w-6 h-6 bg-red-500 hover:bg-red-600 disabled:bg-gray-300 text-white rounded flex items-center justify-center transition-colors"
        >
          <Minus className="w-3 h-3" />
        </button>
        <input
          type="number"
          min={1}
          max={rentalDays}
          value={days}
          disabled={disabled}
          onChange={e => {
            const parsed = parseInt(e.target.value, 10);
            if (!isNaN(parsed)) set(parsed);
          }}
          className={`w-12 px-1 py-0.5 text-center text-sm font-semibold border rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 ${
            isCustom ? 'border-amber-400 text-amber-800 bg-amber-50' : 'border-gray-300 text-gray-900'
          }`}
        />
        <button
          type="button"
          onClick={() => set(days + 1)}
          disabled={disabled || days >= rentalDays}
          aria-label="More days"
          className="w-6 h-6 bg-green-500 hover:bg-green-600 disabled:bg-gray-300 text-white rounded flex items-center justify-center transition-colors"
        >
          <Plus className="w-3 h-3" />
        </button>
      </div>
      {isCustom && (
        <div className="mt-1 text-xs text-amber-700">
          Custom: {days} of {rentalDays} days
          {!disabled && (
            <button type="button" onClick={() => onChange(rentalDays)} className="ml-2 underline hover:text-amber-900">
              Reset
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default ItemDaysControl;
