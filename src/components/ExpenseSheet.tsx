import React, {useEffect, useRef, useState} from 'react';
import {Calculator, Trash2, X} from 'lucide-react';
import {
  CATEGORIES_BY_STORE,
  ItemCategory,
  PurchaseEntry,
  QuickPreset,
  StoreId,
  StoreProfile,
  getStoreDisplayName,
} from '../types/ledger';
import {getTodayLocalDate} from '../utils/format';
import {InlineCalculator} from './InlineCalculator';

interface ExpenseSheetProps {
  isOpen: boolean;
  initialStoreId: StoreId;
  editingEntry: PurchaseEntry | null;
  prefillPreset?: QuickPreset | null;
  stores: Record<StoreId, StoreProfile>;
  onClose: () => void;
  onSave: (data: {
    storeId: StoreId;
    itemName: string;
    category: ItemCategory;
    amount: number;
    date: string;
  }) => void;
  onDelete?: (entry: PurchaseEntry) => void;
}

const scrollFocusedIntoView = (e: React.FocusEvent<HTMLInputElement>) => {
  const el = e.currentTarget;
  window.setTimeout(() => {
    el.scrollIntoView({block: 'center', behavior: 'smooth'});
  }, 120);
};

export const ExpenseSheet: React.FC<ExpenseSheetProps> = ({
  isOpen,
  initialStoreId,
  editingEntry,
  prefillPreset,
  stores,
  onClose,
  onSave,
  onDelete,
}) => {
  const [storeId, setStoreId] = useState<StoreId>(initialStoreId);
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Tea');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayLocalDate());
  const [showCalc, setShowCalc] = useState(false);
  const [error, setError] = useState('');

  const amountInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingEntry) {
      setStoreId(editingEntry.storeId);
      setItemName(editingEntry.itemName);
      setCategory(editingEntry.category);
      setAmount(String(editingEntry.amount));
      setDate(editingEntry.date);
    } else if (prefillPreset) {
      setStoreId(prefillPreset.storeId);
      setItemName(prefillPreset.label);
      setCategory(prefillPreset.category);
      setAmount(String(prefillPreset.defaultAmount));
      setDate(getTodayLocalDate());
      window.setTimeout(() => {
        amountInputRef.current?.focus();
        amountInputRef.current?.select();
      }, 90);
    } else {
      setStoreId(initialStoreId);
      setItemName('');
      setCategory(initialStoreId === 'tea' ? 'Tea' : 'Grocery');
      setAmount('');
      setDate(getTodayLocalDate());
    }
    setShowCalc(false);
    setError('');
  }, [isOpen, editingEntry, prefillPreset, initialStoreId]);

  if (!isOpen) return null;

  const availableCategories = CATEGORIES_BY_STORE[storeId];

  const handleStoreChange = (nextStore: StoreId) => {
    setStoreId(nextStore);
    if (!CATEGORIES_BY_STORE[nextStore].includes(category)) {
      setCategory(CATEGORIES_BY_STORE[nextStore][0]);
    }
  };

  const handleToggleCalc = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setShowCalc((prev) => !prev);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);
    if (!itemName.trim()) {
      setError('Please enter an item name.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid amount greater than ৳0.');
      return;
    }
    if (!date) {
      setError('Please select a date.');
      return;
    }

    onSave({
      storeId,
      itemName: itemName.trim(),
      category,
      amount: Math.round(numericAmount * 100) / 100,
      date,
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
        aria-labelledby="expense-sheet-title"
        className="flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[#E6DDD0] bg-[#FFFEFB] shadow-xl sm:max-w-md sm:rounded-2xl"
      >
        <div className="shrink-0 px-5 pt-4 pb-2 sm:px-6 sm:pt-6">
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E6DDD0] sm:hidden" />

          <div className="flex items-center justify-between gap-4">
            <h2 id="expense-sheet-title" className="font-display text-xl font-semibold text-[#1F1915]">
              {editingEntry
                ? 'Edit Expense'
                : prefillPreset
                  ? `Set Price · ${prefillPreset.label}`
                  : 'Add Daily Expense'}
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
            {/* Store Selection */}
            <div>
              <span className="block text-xs font-semibold text-[#6E6256]">Store</span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                {(['tea', 'grocery'] as StoreId[]).map((sid) => (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => handleStoreChange(sid)}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap truncate ${
                      storeId === sid
                        ? 'border-[#A14A1A] bg-[#A14A1A]/10 text-[#A14A1A]'
                        : 'border-[#E6DDD0] bg-[#F7F3EC]/60 text-[#6E6256] hover:text-[#1F1915]'
                    }`}
                  >
                    {getStoreDisplayName(stores[sid], true)}
                  </button>
                ))}
              </div>
            </div>

            {/* Category */}
            <div>
              <span className="block text-xs font-semibold text-[#6E6256]">Category</span>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {availableCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-[44px] flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      category === cat
                        ? 'border-[#1F1915] bg-[#1F1915] text-white'
                        : 'border-[#E6DDD0] bg-[#FFFEFB] text-[#6E6256] hover:text-[#1F1915]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Item Name */}
            <div>
              <label htmlFor="expense-item-name" className="block text-xs font-semibold text-[#6E6256]">
                Item Name
              </label>
              <input
                id="expense-item-name"
                type="text"
                value={itemName}
                onFocus={scrollFocusedIntoView}
                onChange={(e) => {
                  setItemName(e.target.value);
                  if (error) setError('');
                }}
                placeholder={
                  storeId === 'tea'
                    ? 'e.g., 2x Milk Tea, Singara, Smoke'
                    : 'e.g., Bread, Eggs, Cooking Oil'
                }
                className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/50 px-3.5 py-2.5 text-sm text-[#1F1915] placeholder:text-[#6E6256]/60 focus:border-[#A14A1A] focus:bg-[#FFFEFB] focus:outline-none"
              />
            </div>

            {/* Amount & Date */}
            <div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <label htmlFor="expense-amount" className="block text-xs font-semibold text-[#6E6256]">
                      Amount (৳)
                    </label>
                    <button
                      type="button"
                      onClick={handleToggleCalc}
                      aria-expanded={showCalc}
                      className={`inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] font-semibold transition-colors ${
                        showCalc
                          ? 'bg-[#A14A1A] text-white'
                          : 'text-[#A14A1A] hover:bg-[#A14A1A]/10'
                      }`}
                    >
                      <Calculator className="h-3 w-3" />
                      <span>{showCalc ? 'Hide' : 'Calc'}</span>
                    </button>
                  </div>
                  <div className="relative mt-1.5">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-semibold text-[#6E6256]">
                      ৳
                    </span>
                    <input
                      ref={amountInputRef}
                      id="expense-amount"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0"
                      value={amount}
                      onFocus={scrollFocusedIntoView}
                      onChange={(e) => {
                        setAmount(e.target.value);
                        if (error) setError('');
                      }}
                      placeholder="0"
                      className="min-h-[46px] w-full rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/50 py-2.5 pl-8 pr-3 font-mono text-sm font-semibold text-[#1F1915] tabular-nums placeholder:text-[#6E6256]/60 focus:border-[#A14A1A] focus:bg-[#FFFEFB] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="expense-date" className="block text-xs font-semibold text-[#6E6256]">
                    Date
                  </label>
                  <input
                    id="expense-date"
                    type="date"
                    value={date}
                    onFocus={scrollFocusedIntoView}
                    onChange={(e) => setDate(e.target.value)}
                    className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/50 px-3 py-2.5 font-mono text-xs font-medium text-[#1F1915] focus:border-[#A14A1A] focus:bg-[#FFFEFB] focus:outline-none"
                  />
                </div>
              </div>

              {showCalc && (
                <InlineCalculator
                  initialAmount={amount}
                  accentTone="chai"
                  onApply={(val) => {
                    setAmount(val);
                    setShowCalc(false);
                    if (error) setError('');
                  }}
                />
              )}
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
                aria-label="Delete expense"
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
              className="min-h-[48px] flex-2 rounded-xl bg-[#A14A1A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#873B12] active:scale-[0.99]"
            >
              {editingEntry ? 'Save Changes' : 'Add Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
