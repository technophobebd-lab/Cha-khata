import React, {useEffect, useState} from 'react';
import {Calculator, Trash2, X} from 'lucide-react';
import {
  PaymentEntry,
  StoreId,
  StoreProfile,
  StoreSummary,
  getStoreDisplayName,
} from '../types/ledger';
import {formatTaka, getTodayLocalDate} from '../utils/format';
import {InlineCalculator} from './InlineCalculator';

interface PaymentSheetProps {
  isOpen: boolean;
  initialStoreId: StoreId;
  editingEntry: PaymentEntry | null;
  stores: Record<StoreId, StoreProfile>;
  storeSummaries: Record<StoreId, StoreSummary>;
  onClose: () => void;
  onSave: (data: {storeId: StoreId; amount: number; date: string; note: string}) => void;
  onDelete?: (entry: PaymentEntry) => void;
}

const scrollFocusedIntoView = (e: React.FocusEvent<HTMLInputElement>) => {
  const el = e.currentTarget;
  window.setTimeout(() => {
    el.scrollIntoView({block: 'center', behavior: 'smooth'});
  }, 120);
};

export const PaymentSheet: React.FC<PaymentSheetProps> = ({
  isOpen,
  initialStoreId,
  editingEntry,
  stores,
  storeSummaries,
  onClose,
  onSave,
  onDelete,
}) => {
  const [storeId, setStoreId] = useState<StoreId>(initialStoreId);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayLocalDate());
  const [note, setNote] = useState('');
  const [showCalc, setShowCalc] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingEntry) {
      setStoreId(editingEntry.storeId);
      setAmount(String(editingEntry.amount));
      setDate(editingEntry.date);
      setNote(editingEntry.note);
    } else {
      setStoreId(initialStoreId);
      setAmount('');
      setDate(getTodayLocalDate());
      setNote('');
    }
    setShowCalc(false);
    setError('');
  }, [isOpen, editingEntry, initialStoreId]);

  if (!isOpen) return null;

  const currentSummary = storeSummaries[storeId];
  const baseDue =
    editingEntry && editingEntry.storeId === storeId
      ? Math.max(0, currentSummary.remainingDue + editingEntry.amount)
      : currentSummary.remainingDue;

  const parsedAmount = parseFloat(amount);
  const validPayAmount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;
  const exceedsDue = validPayAmount > baseDue;
  const remainingAfter = Math.max(0, Math.round((baseDue - validPayAmount) * 100) / 100);

  const handleToggleCalc = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setShowCalc((prev) => !prev);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (baseDue <= 0) {
      setError(`${stores[storeId].name} has no remaining due to pay.`);
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid payment amount greater than ৳0.');
      return;
    }
    if (parsedAmount > baseDue) {
      setError(`Payment cannot exceed remaining due (${formatTaka(baseDue)}).`);
      return;
    }
    if (!date) {
      setError('Please select a payment date.');
      return;
    }

    onSave({
      storeId,
      amount: Math.round(parsedAmount * 100) / 100,
      date,
      note: note.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F1915]/45 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-sheet-title"
        className="flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[#E6DDD0] bg-[#FFFEFB] shadow-xl sm:max-w-md sm:rounded-2xl"
      >
        <div className="shrink-0 px-5 pt-4 pb-2 sm:px-6 sm:pt-6">
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E6DDD0] sm:hidden" />

          <div className="flex items-center justify-between gap-4">
            <h2 id="payment-sheet-title" className="font-display text-xl font-semibold text-[#1F1915]">
              {editingEntry ? 'Edit Payment' : 'Record Payment'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#6E6256] hover:bg-[#EFE9DE]"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-2 sm:px-6">
          {/* Store Selection with Live Due */}
          <div>
            <span className="block text-xs font-semibold text-[#6E6256]">Pay To Store</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(['tea', 'grocery'] as StoreId[]).map((sid) => {
                const due =
                  editingEntry && editingEntry.storeId === sid
                    ? Math.max(0, storeSummaries[sid].remainingDue + editingEntry.amount)
                    : storeSummaries[sid].remainingDue;
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => {
                      setStoreId(sid);
                      setError('');
                    }}
                    className={`min-h-[52px] rounded-xl border px-3 py-2 text-left transition-colors ${
                      storeId === sid
                        ? 'border-[#166534] bg-[#166534]/8 text-[#1F1915]'
                        : 'border-[#E6DDD0] bg-[#F7F3EC]/60 text-[#6E6256] hover:text-[#1F1915]'
                    }`}
                  >
                    <p className="truncate text-xs font-semibold">
                      {getStoreDisplayName(stores[sid], true)}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#6E6256] tabular-nums">
                      Due: {formatTaka(due)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payment Amount + Calculator Toggle + Quick Fill */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label htmlFor="payment-amount" className="text-xs font-semibold text-[#6E6256]">
                  Payment Amount (৳)
                </label>
                <button
                  type="button"
                  onClick={handleToggleCalc}
                  aria-expanded={showCalc}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                    showCalc
                      ? 'bg-[#166534] text-white'
                      : 'text-[#166534] hover:bg-[#166534]/10'
                  }`}
                >
                  <Calculator className="h-3 w-3" />
                  <span>{showCalc ? 'Hide Calc' : 'Calculator'}</span>
                </button>
              </div>
              {baseDue > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setAmount(String(baseDue));
                    setError('');
                  }}
                  className="text-xs font-semibold text-[#166534] underline-offset-2 hover:underline"
                >
                  Pay Full Due ({formatTaka(baseDue)})
                </button>
              )}
            </div>

            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-base font-semibold text-[#166534]">
                ৳
              </span>
              <input
                id="payment-amount"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                max={baseDue > 0 ? baseDue : undefined}
                value={amount}
                onFocus={scrollFocusedIntoView}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (error) setError('');
                }}
                placeholder="0"
                className="min-h-[50px] w-full rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/50 py-2.5 pl-8 pr-3 font-mono text-lg font-semibold text-[#1F1915] tabular-nums placeholder:text-[#6E6256]/60 focus:border-[#166534] focus:bg-[#FFFEFB] focus:outline-none"
              />
            </div>

            {showCalc && (
              <InlineCalculator
                initialAmount={amount}
                accentTone="sage"
                maxAllowed={baseDue}
                onApply={(val) => {
                  setAmount(val);
                  setShowCalc(false);
                  if (error) setError('');
                }}
              />
            )}

            <div className="mt-2 flex gap-2">
              {[50, 100, 200, 500].map((quickVal) => {
                const current = parseFloat(amount) || 0;
                const disabled = baseDue <= 0 || current >= baseDue;
                return (
                  <button
                    key={quickVal}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      const next = Math.min(baseDue, Math.round((current + quickVal) * 100) / 100);
                      setAmount(String(next));
                      setError('');
                    }}
                    className="min-h-[40px] flex-1 rounded-lg border border-[#E6DDD0] bg-[#F7F3EC]/70 font-mono text-xs font-medium text-[#1F1915] transition-colors hover:bg-[#EFE9DE] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    +৳{quickVal}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Automatic Due Calculation Preview */}
          <div className="rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/75 p-3.5 text-xs">
            <div className="flex items-center justify-between text-[#6E6256]">
              <span>Current Due</span>
              <span className="font-mono font-medium text-[#1F1915] tabular-nums">
                {formatTaka(baseDue)}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[#166534]">
              <span>Paying Now</span>
              <span className="font-mono font-semibold tabular-nums">
                -{formatTaka(validPayAmount)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-[#E6DDD0] pt-2 font-semibold text-[#1F1915]">
              <span>Remaining Due After Payment</span>
              <span
                className={`font-mono text-sm tabular-nums ${
                  exceedsDue
                    ? 'text-[#991B1B]'
                    : remainingAfter > 0
                      ? 'text-[#991B1B]'
                      : 'text-[#166534]'
                }`}
              >
                {exceedsDue ? 'Exceeds due' : formatTaka(remainingAfter)}
              </span>
            </div>
          </div>

          {/* Date & Note */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="payment-date" className="block text-xs font-semibold text-[#6E6256]">
                Date
              </label>
              <input
                id="payment-date"
                type="date"
                value={date}
                onFocus={scrollFocusedIntoView}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/50 px-3 py-2.5 font-mono text-xs font-medium text-[#1F1915] focus:border-[#166534] focus:bg-[#FFFEFB] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="payment-note" className="block text-xs font-semibold text-[#6E6256]">
                Note (Optional)
              </label>
              <input
                id="payment-note"
                type="text"
                value={note}
                onFocus={scrollFocusedIntoView}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Cash / bKash"
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/50 px-3 py-2.5 text-sm text-[#1F1915] placeholder:text-[#6E6256]/60 focus:border-[#166534] focus:bg-[#FFFEFB] focus:outline-none"
              />
            </div>
          </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-[#991B1B]">
                {error}
              </p>
            )}
          </div>

          <div className="shrink-0 flex gap-2 border-t border-[#E6DDD0] bg-[#FFFEFB] px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
            {editingEntry && onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingEntry);
                  onClose();
                }}
                aria-label="Delete payment"
                className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border border-[#991B1B]/30 bg-[#991B1B]/6 text-[#991B1B] transition-colors hover:bg-[#991B1B]/14"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] flex-1 rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] px-4 py-2.5 text-sm font-semibold text-[#6E6256] transition-colors hover:bg-[#EFE9DE]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={baseDue <= 0 || exceedsDue}
              className="min-h-[48px] flex-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#14532D] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {editingEntry ? 'Update Payment' : 'Save Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
