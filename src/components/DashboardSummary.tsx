import React from 'react';
import {Coffee, ShoppingBag} from 'lucide-react';
import {StoreFilter, StoreId, StoreProfile, StoreSummary} from '../types/ledger';
import {formatTaka} from '../utils/format';

interface DashboardSummaryProps {
  activeStore: StoreFilter;
  onSelectStore: (filter: StoreFilter) => void;
  stores: Record<StoreId, StoreProfile>;
  activeTotals: {
    storeName: string;
    totalPurchased: number;
    totalPaid: number;
    remainingDue: number;
    advanceCredit: number;
    purchaseCount: number;
    paymentCount: number;
  };
  storeSummaries: Record<StoreId, StoreSummary>;
  onQuickPayStore: (storeId: StoreId) => void;
}

export const DashboardSummary: React.FC<DashboardSummaryProps> = ({
  activeStore,
  onSelectStore,
  stores,
  activeTotals,
  storeSummaries,
  onQuickPayStore,
}) => {
  const hasDue = activeTotals.remainingDue > 0;
  const hasAdvance = activeTotals.advanceCredit > 0;

  return (
    <section aria-label="Account Summary" className="space-y-4">
      {/* Store Switcher Segmented Control */}
      <div
        role="tablist"
        aria-label="Filter by store"
        className="grid grid-cols-3 gap-1 rounded-2xl border border-[#E6DDD0] bg-[#EFE9DE]/80 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeStore === 'all'}
          onClick={() => onSelectStore('all')}
          className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap truncate ${
            activeStore === 'all'
              ? 'bg-[#FFFEFB] text-[#1F1915] shadow-xs'
              : 'text-[#6E6256] hover:text-[#1F1915]'
          }`}
        >
          All Stores
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeStore === 'tea'}
          onClick={() => onSelectStore('tea')}
          className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap truncate ${
            activeStore === 'tea'
              ? 'bg-[#FFFEFB] text-[#1F1915] shadow-xs'
              : 'text-[#6E6256] hover:text-[#1F1915]'
          }`}
        >
          {stores.tea.name}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeStore === 'grocery'}
          onClick={() => onSelectStore('grocery')}
          className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap truncate ${
            activeStore === 'grocery'
              ? 'bg-[#FFFEFB] text-[#1F1915] shadow-xs'
              : 'text-[#6E6256] hover:text-[#1F1915]'
          }`}
        >
          {stores.grocery.name}
        </button>
      </div>

      {/* Main Warm Ledger Balance Card */}
      <div className="rounded-2xl border border-[#E6DDD0] bg-[#FFFEFB] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#6E6256]">
              {activeTotals.storeName} ·{' '}
              {hasDue ? 'Remaining Due' : hasAdvance ? 'Advance Balance' : 'Settled'}
            </p>
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span
                className={`font-mono text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl ${
                  hasDue ? 'text-[#991B1B]' : hasAdvance ? 'text-[#166534]' : 'text-[#1F1915]'
                }`}
              >
                {hasAdvance
                  ? formatTaka(activeTotals.advanceCredit)
                  : formatTaka(activeTotals.remainingDue)}
              </span>
              <span
                className={`text-xs font-semibold ${
                  hasDue ? 'text-[#991B1B]' : hasAdvance ? 'text-[#166534]' : 'text-[#6E6256]'
                }`}
              >
                {hasDue ? 'Due' : hasAdvance ? 'Advance paid' : 'All clear'}
              </span>
            </div>
          </div>

          {activeStore !== 'all' && hasDue && (
            <button
              type="button"
              onClick={() => onQuickPayStore(activeStore)}
              className="min-h-[44px] rounded-xl border border-[#166534]/30 bg-[#166534]/8 px-3.5 py-2 text-xs font-semibold text-[#166534] transition-colors hover:bg-[#166534]/15 active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              Pay {formatTaka(activeTotals.remainingDue)}
            </button>
          )}
        </div>

        {/* Hairline Divider & Purchase / Payment Breakdown */}
        <div className="mt-5 grid grid-cols-2 divide-x divide-[#E6DDD0] border-t border-[#E6DDD0] pt-4">
          <div className="pr-4">
            <p className="text-xs text-[#6E6256]">Total Purchased</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#1F1915] tabular-nums sm:text-xl">
              {formatTaka(activeTotals.totalPurchased)}
            </p>
            <p className="mt-0.5 text-xs text-[#6E6256]">
              {activeTotals.purchaseCount} {activeTotals.purchaseCount === 1 ? 'item' : 'items'}
            </p>
          </div>
          <div className="pl-4">
            <p className="text-xs text-[#6E6256]">Total Paid</p>
            <p className="mt-1 font-mono text-lg font-semibold text-[#166534] tabular-nums sm:text-xl">
              {formatTaka(activeTotals.totalPaid)}
            </p>
            <p className="mt-0.5 text-xs text-[#6E6256]">
              {activeTotals.paymentCount} {activeTotals.paymentCount === 1 ? 'payment' : 'payments'}
            </p>
          </div>
        </div>

        {/* Per-Store Split When Viewing All Stores */}
        {activeStore === 'all' && (
          <div className="mt-4 grid grid-cols-1 gap-2 border-t border-[#E6DDD0] pt-4 sm:grid-cols-2">
            {(['tea', 'grocery'] as StoreId[]).map((sid) => {
              const summary = storeSummaries[sid];
              const StoreIcon = sid === 'tea' ? Coffee : ShoppingBag;
              return (
                <div
                  key={sid}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F3EC]/80 px-3.5 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onSelectStore(sid)}
                    className="flex min-h-[44px] flex-1 items-center gap-2.5 text-left"
                  >
                    <StoreIcon className="h-4 w-4 shrink-0 text-[#A14A1A]" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#1F1915]">
                        {summary.storeName}
                      </p>
                      <p className="font-mono text-xs text-[#6E6256] tabular-nums">
                        Bought {formatTaka(summary.totalPurchased)}
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <p
                        className={`font-mono text-sm font-semibold tabular-nums ${
                          summary.remainingDue > 0
                            ? 'text-[#991B1B]'
                            : summary.advanceCredit > 0
                              ? 'text-[#166534]'
                              : 'text-[#1F1915]'
                        }`}
                      >
                        {summary.advanceCredit > 0
                          ? formatTaka(summary.advanceCredit)
                          : formatTaka(summary.remainingDue)}
                      </p>
                      <p className="text-[11px] text-[#6E6256]">
                        {summary.remainingDue > 0
                          ? 'Due'
                          : summary.advanceCredit > 0
                            ? 'Advance'
                            : 'Paid'}
                      </p>
                    </div>
                    {summary.remainingDue > 0 && (
                      <button
                        type="button"
                        onClick={() => onQuickPayStore(sid)}
                        className="min-h-[44px] rounded-lg border border-[#E6DDD0] bg-[#FFFEFB] px-2.5 text-xs font-semibold text-[#166534] transition-colors hover:bg-[#EFE9DE]"
                      >
                        Pay
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
