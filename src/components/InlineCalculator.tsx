import React, {useEffect, useState} from 'react';
import {Check, Delete} from 'lucide-react';
import {
  CalcOperator,
  evaluateExpression,
  formatExpressionDisplay,
  isOperator,
} from '../utils/calculator';
import {formatTaka} from '../utils/format';

interface InlineCalculatorProps {
  initialAmount: string;
  accentTone?: 'chai' | 'sage';
  maxAllowed?: number;
  onApply: (value: string) => void;
}

export const InlineCalculator: React.FC<InlineCalculatorProps> = ({
  initialAmount,
  accentTone = 'chai',
  maxAllowed,
  onApply,
}) => {
  const [expression, setExpression] = useState(() => {
    const num = parseFloat(initialAmount);
    return Number.isFinite(num) && num > 0 ? String(num) : '';
  });

  useEffect(() => {
    // Sync only if calculator is empty and parent prefilled something externally
    if (!expression && initialAmount) {
      const num = parseFloat(initialAmount);
      if (Number.isFinite(num) && num > 0) {
        setExpression(String(num));
      }
    }
  }, [initialAmount, expression]);

  const evaluated = evaluateExpression(expression);
  const hasOperator = /[+\-×÷]/.test(expression.slice(1));
  const exceedsMax =
    typeof maxAllowed === 'number' && evaluated !== null && evaluated > maxAllowed;
  const canApply = evaluated !== null && evaluated > 0 && !exceedsMax;

  const appendDigit = (digit: string) => {
    setExpression((prev) => {
      if (prev === '0' && digit !== '.') return digit;
      return prev + digit;
    });
  };

  const appendDecimal = () => {
    setExpression((prev) => {
      if (!prev || isOperator(prev[prev.length - 1])) {
        return `${prev}0.`;
      }
      // Check current number token for existing decimal
      const parts = prev.split(/[+\-×÷]/);
      const lastToken = parts[parts.length - 1] ?? '';
      if (lastToken.includes('.')) return prev;
      return `${prev}.`;
    });
  };

  const appendOperator = (op: CalcOperator) => {
    setExpression((prev) => {
      if (!prev) return '';
      const last = prev[prev.length - 1];
      if (isOperator(last)) {
        return prev.slice(0, -1) + op;
      }
      if (last === '.') {
        return prev.slice(0, -1) + op;
      }
      return prev + op;
    });
  };

  const handleClear = () => {
    setExpression('');
  };

  const handleBackspace = () => {
    setExpression((prev) => prev.slice(0, -1));
  };

  const handleEqualsOrApply = () => {
    if (evaluated === null || evaluated <= 0) return;
    const rounded = Math.round(evaluated * 100) / 100;
    const strVal = String(rounded);
    setExpression(strVal);
    onApply(strVal);
  };

  const accentBg =
    accentTone === 'sage'
      ? 'bg-[#166534] hover:bg-[#14532D]'
      : 'bg-[#A14A1A] hover:bg-[#873B12]';
  const accentText = accentTone === 'sage' ? 'text-[#166534]' : 'text-[#A14A1A]';

  return (
    <div
      className="mt-2 rounded-2xl border border-[#E6DDD0] bg-[#F7F3EC] p-3"
      aria-label="Inline Amount Calculator"
    >
      {/* Live Expression & Result Preview */}
      <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate font-mono text-xs text-[#6E6256] tabular-nums">
            {expression ? formatExpressionDisplay(expression) : 'Tap numbers, e.g. 15 + 20'}
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold text-[#1F1915] tabular-nums">
            {evaluated !== null ? (
              <>
                {hasOperator ? '= ' : ''}
                {formatTaka(evaluated)}
              </>
            ) : expression ? (
              <span className="text-xs font-normal text-[#991B1B]">Invalid expression</span>
            ) : (
              '৳0'
            )}
          </p>
        </div>

        <button
          type="button"
          disabled={!canApply}
          onClick={handleEqualsOrApply}
          className={`inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white transition-all active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 ${accentBg}`}
        >
          <Check className="h-3.5 w-3.5" />
          <span>Use {evaluated !== null && evaluated > 0 ? formatTaka(evaluated) : ''}</span>
        </button>
      </div>

      {exceedsMax && typeof maxAllowed === 'number' && (
        <p className="mb-2 text-[11px] font-medium text-[#991B1B]">
          Calculated amount exceeds remaining due ({formatTaka(maxAllowed)}).
        </p>
      )}

      {/* Compact 4-Column Touch Keypad */}
      <div className="grid grid-cols-4 gap-1.5 font-mono text-sm font-semibold">
        <button
          type="button"
          onClick={handleClear}
          className="min-h-[42px] rounded-xl border border-[#E6DDD0] bg-[#EFE9DE] text-[#991B1B] transition-transform active:scale-[0.96]"
        >
          C
        </button>
        <button
          type="button"
          onClick={handleBackspace}
          aria-label="Backspace"
          className="flex min-h-[42px] items-center justify-center rounded-xl border border-[#E6DDD0] bg-[#EFE9DE] text-[#1F1915] transition-transform active:scale-[0.96]"
        >
          <Delete className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => appendOperator('÷')}
          className={`min-h-[42px] rounded-xl border border-[#E6DDD0] bg-[#EFE9DE] ${accentText} transition-transform active:scale-[0.96]`}
        >
          ÷
        </button>
        <button
          type="button"
          onClick={() => appendOperator('×')}
          className={`min-h-[42px] rounded-xl border border-[#E6DDD0] bg-[#EFE9DE] ${accentText} transition-transform active:scale-[0.96]`}
        >
          ×
        </button>

        {['7', '8', '9'].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => appendDigit(d)}
            className="min-h-[42px] rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] text-[#1F1915] transition-transform active:scale-[0.96]"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => appendOperator('-')}
          className={`min-h-[42px] rounded-xl border border-[#E6DDD0] bg-[#EFE9DE] ${accentText} transition-transform active:scale-[0.96]`}
        >
          -
        </button>

        {['4', '5', '6'].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => appendDigit(d)}
            className="min-h-[42px] rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] text-[#1F1915] transition-transform active:scale-[0.96]"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => appendOperator('+')}
          className={`min-h-[42px] rounded-xl border border-[#E6DDD0] bg-[#EFE9DE] ${accentText} transition-transform active:scale-[0.96]`}
        >
          +
        </button>

        {['1', '2', '3'].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => appendDigit(d)}
            className="min-h-[42px] rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] text-[#1F1915] transition-transform active:scale-[0.96]"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={handleEqualsOrApply}
          className={`row-span-2 flex min-h-[42px] items-center justify-center rounded-xl text-base text-white transition-transform active:scale-[0.96] ${accentBg}`}
          aria-label="Calculate and apply"
        >
          =
        </button>

        <button
          type="button"
          onClick={() => appendDigit('0')}
          className="col-span-2 min-h-[42px] rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] text-[#1F1915] transition-transform active:scale-[0.96]"
        >
          0
        </button>
        <button
          type="button"
          onClick={appendDecimal}
          className="min-h-[42px] rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] text-[#1F1915] transition-transform active:scale-[0.96]"
        >
          .
        </button>
      </div>
    </div>
  );
};
