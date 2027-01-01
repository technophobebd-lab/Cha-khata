import React, {useMemo, useRef, useState} from 'react';
import {
  Banknote,
  Cigarette,
  Coffee,
  Cookie,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import {
  EntryTypeFilter,
  LedgerEntry,
  PaymentEntry,
  PurchaseEntry,
  StoreFilter,
  StoreId,
  StoreProfile,
  getStoreDisplayName,
} from '../types/ledger';
import {formatDateHeading, formatTaka, formatTimeShort} from '../utils/format';

interface LedgerListProps {
  entries: LedgerEntry[];
  activeStore: StoreFilter;
  stores: Record<StoreId, StoreProfile>;
  highlightedEntryId?: string | null;
  onEditPurchase: (entry: PurchaseEntry) => void;
  onEditPayment: (entry: PaymentEntry) => void;
  onDeleteEntry: (entry: LedgerEntry) => void;
  onOpenAddExpense: () => void;
}

const SWIPE_DELETE_THRESHOLD = -84;
const MAX_SWIPE_LEFT = -108;

export const LedgerList: React.FC<LedgerListProps> = ({
  entries,
  activeStore,
  stores,
  highlightedEntryId,
  onEditPurchase,
  onEditPayment,
  onDeleteEntry,
  onOpenAddExpense,
}) => {
  const [typeFilter, setTypeFilter] = useState<EntryTypeFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [swipingId, setSwipingId] = useState<string | null>(null);
  const [swipeOffset, setSwipeOffset] = useState(0);

  const gestureRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    lockedAxis: 'none' | 'x' | 'y';
    didSwipe: boolean;
  } | null>(null);
  const suppressClickIdRef = useRef<string | null>(null);

  const filteredEntries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return entries
      .filter((entry) => {
        if (activeStore !== 'all' && entry.storeId !== activeStore) return false;
        if (typeFilter !== 'all' && entry.type !== typeFilter) return false;
        if (!query) return true;

        const storeFull = stores[entry.storeId].name.toLowerCase();
        const storeShort = getStoreDisplayName(stores[entry.storeId], true).toLowerCase();
        if (entry.type === 'purchase') {
          return (
            entry.itemName.toLowerCase().includes(query) ||
            entry.category.toLowerCase().includes(query) ||
            storeFull.includes(query) ||
            storeShort.includes(query)
          );
        }
        return (
          'payment'.includes(query) ||
          entry.note.toLowerCase().includes(query) ||
          storeFull.includes(query) ||
          storeShort.includes(query)
        );
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt - a.createdAt;
      });
  }, [entries, activeStore, typeFilter, searchQuery, stores]);

  const groupedByDate = useMemo(() => {
    const groups: Array<{
      date: string;
      items: LedgerEntry[];
      dayPurchased: number;
      dayPaid: number;
    }> = [];

    const map = new Map<string, LedgerEntry[]>();
    for (const entry of filteredEntries) {
      const existing = map.get(entry.date);
      if (existing) {
        existing.push(entry);
      } else {
        map.set(entry.date, [entry]);
      }
    }

    for (const [date, items] of map.entries()) {
      let dayPurchased = 0;
      let dayPaid = 0;
      for (const item of items) {
        if (item.type === 'purchase') dayPurchased += item.amount;
        else dayPaid += item.amount;
      }
      groups.push({date, items, dayPurchased, dayPaid});
    }

    return groups;
  }, [filteredEntries]);

  const renderCategoryIcon = (entry: LedgerEntry) => {
    if (entry.type === 'payment') {
      return <Banknote className="h-4 w-4 text-[#166534]" />;
    }
    switch (entry.category) {
      case 'Tea':
        return <Coffee className="h-4 w-4 text-[#A14A1A]" />;
      case 'Snacks':
        return <Cookie className="h-4 w-4 text-[#A14A1A]" />;
      case 'Smoke':
        return <Cigarette className="h-4 w-4 text-[#6E6256]" />;
      case 'Grocery':
      default:
        return <ShoppingBag className="h-4 w-4 text-[#A14A1A]" />;
    }
  };

  const handleTouchStart = (id: string, e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    gestureRef.current = {
      id,
      startX: touch.clientX,
      startY: touch.clientY,
      lockedAxis: 'none',
      didSwipe: false,
    };
  };

  const handleTouchMove = (id: string, e: React.TouchEvent) => {
    const g = gestureRef.current;
    if (!g || g.id !== id) return;
    const touch = e.touches[0];
    if (!touch) return;

    const dx = touch.clientX - g.startX;
    const dy = touch.clientY - g.startY;

    if (g.lockedAxis === 'none') {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
        g.lockedAxis = 'y';
        return;
      }
      if (dx < -10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        g.lockedAxis = 'x';
        g.didSwipe = true;
        setSwipingId(id);
      } else {
        return;
      }
    }

    if (g.lockedAxis === 'x') {
      const clamped = Math.max(MAX_SWIPE_LEFT, Math.min(0, dx));
      setSwipeOffset(clamped);
    }
  };

  const handleTouchEnd = (entry: LedgerEntry) => {
    const g = gestureRef.current;
    if (!g || g.id !== entry.id) {
      setSwipingId(null);
      setSwipeOffset(0);
      return;
    }

    if (g.didSwipe) {
      suppressClickIdRef.current = entry.id;
      window.setTimeout(() => {
        if (suppressClickIdRef.current === entry.id) {
          suppressClickIdRef.current = null;
        }
      }, 250);
    }

    if (g.lockedAxis === 'x' && swipeOffset <= SWIPE_DELETE_THRESHOLD) {
      setSwipingId(null);
      setSwipeOffset(0);
      gestureRef.current = null;
      onDeleteEntry(entry);
      return;
    }

    setSwipingId(null);
    setSwipeOffset(0);
    gestureRef.current = null;
  };

  return (
    <section
      aria-label="Daily Khata Ledger"
      className="rounded-2xl border border-[#E6DDD0] bg-[#FFFEFB] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#1F1915]">Daily Ledger</h2>
          <p className="text-xs text-[#6E6256]">
            {filteredEntries.length} {filteredEntries.length === 1 ? 'entry' : 'entries'} · tap to edit or swipe left to delete
          </p>
        </div>

        {/* Type Filter Buttons */}
        <div
          role="group"
          aria-label="Filter entry types"
          className="flex items-center gap-1 rounded-xl border border-[#E6DDD0] bg-[#F7F3EC] p-1"
        >
          {(['all', 'purchase', 'payment'] as EntryTypeFilter[]).map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setTypeFilter(filter)}
              className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                typeFilter === filter
                  ? 'bg-[#FFFEFB] text-[#1F1915] shadow-xs'
                  : 'text-[#6E6256] hover:text-[#1F1915]'
              }`}
            >
              {filter === 'all' ? 'All' : filter === 'purchase' ? 'Purchases' : 'Payments'}
            </button>
          ))}
        </div>
      </div>

      {/* Search Input */}
      {entries.length > 0 && (
        <div className="relative mt-3.5">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E6256]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tea, snacks, smoke, grocery, or note..."
            className="min-h-[44px] w-full rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/50 py-2 pl-9 pr-9 text-xs text-[#1F1915] placeholder:text-[#6E6256]/70 focus:border-[#A14A1A] focus:bg-[#FFFEFB] focus:outline-none sm:text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-1 top-1/2 flex min-h-[40px] min-w-[40px] -translate-y-1/2 items-center justify-center rounded-lg text-[#6E6256] hover:text-[#1F1915]"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Chronological Entries */}
      {groupedByDate.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-[#E6DDD0] bg-[#F7F3EC]/50 px-4 py-10 text-center">
          <p className="font-display text-base font-semibold text-[#1F1915]">
            {entries.length === 0 ? 'Your khata is fresh and clean' : 'No matching entries'}
          </p>
          <p className="mt-1 text-xs text-[#6E6256]">
            {entries.length === 0
              ? 'Tap any quick-tap button or add a daily item to start calculating your balance.'
              : 'Try clearing your search or switching store filters.'}
          </p>
          {entries.length === 0 && (
            <button
              type="button"
              onClick={onOpenAddExpense}
              className="mt-4 min-h-[44px] rounded-xl bg-[#A14A1A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#873B12]"
            >
              Add First Expense
            </button>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-5">
          {groupedByDate.map((group) => (
            <div key={group.date}>
              {/* Date Group Header */}
              <div className="flex items-center justify-between gap-2 border-b border-[#E6DDD0] pb-2">
                <span className="text-xs font-semibold text-[#1F1915]">
                  {formatDateHeading(group.date)}
                </span>
                <div className="flex items-center gap-2 font-mono text-[11px] text-[#6E6256] tabular-nums">
                  {group.dayPurchased > 0 && (
                    <span>Bought {formatTaka(group.dayPurchased)}</span>
                  )}
                  {group.dayPurchased > 0 && group.dayPaid > 0 && (
                    <span aria-hidden="true">·</span>
                  )}
                  {group.dayPaid > 0 && (
                    <span className="font-semibold text-[#166534]">
                      Paid {formatTaka(group.dayPaid)}
                    </span>
                  )}
                </div>
              </div>

              {/* Clean Tappable & Swipeable Rows */}
              <ul className="divide-y divide-[#E6DDD0]/80">
                {group.items.map((entry) => {
                  const isPayment = entry.type === 'payment';
                  const storeLabel = getStoreDisplayName(stores[entry.storeId], true);
                  const isSwiping = swipingId === entry.id;
                  const rowOffset = isSwiping ? swipeOffset : 0;
                  const readyToDelete = rowOffset <= SWIPE_DELETE_THRESHOLD;
                  const isHighlighted = highlightedEntryId === entry.id;

                  return (
                    <li
                      key={entry.id}
                      className="relative overflow-hidden"
                    >
                      {/* Swipe-Left Delete Backdrop */}
                      {isSwiping && rowOffset < -4 && (
                        <div
                          aria-hidden="true"
                          className={`absolute inset-y-0 right-0 flex items-center justify-end px-4 transition-colors ${
                            readyToDelete ? 'bg-[#991B1B] text-white' : 'bg-[#991B1B]/15 text-[#991B1B]'
                          }`}
                          style={{width: '100%'}}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold">
                            <Trash2 className="h-4 w-4" />
                            <span>{readyToDelete ? 'Release to delete' : 'Delete'}</span>
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        onTouchStart={(e) => handleTouchStart(entry.id, e)}
                        onTouchMove={(e) => handleTouchMove(entry.id, e)}
                        onTouchEnd={() => handleTouchEnd(entry)}
                        onTouchCancel={() => {
                          setSwipingId(null);
                          setSwipeOffset(0);
                          gestureRef.current = null;
                        }}
                        onClick={() => {
                          if (suppressClickIdRef.current === entry.id) return;
                          if (isPayment) onEditPayment(entry);
                          else onEditPurchase(entry);
                        }}
                        style={{
                          transform: rowOffset !== 0 ? `translateX(${rowOffset}px)` : undefined,
                        }}
                        className={`relative z-10 flex min-h-[60px] w-full touch-pan-y items-center justify-between gap-3 px-1.5 py-2.5 text-left ${
                          isSwiping ? '' : 'transition-all duration-150'
                        } ${
                          isHighlighted
                            ? 'rounded-xl bg-[#166534]/10 ring-1 ring-[#166534]/25'
                            : 'bg-[#FFFEFB] hover:bg-[#F7F3EC]/60 active:bg-[#EFE9DE]/70'
                        }`}
                        aria-label={
                          isPayment
                            ? `Edit payment to ${storeLabel}`
                            : `Edit ${entry.itemName}`
                        }
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                              isPayment ? 'bg-[#166534]/10' : 'bg-[#F7F3EC]'
                            }`}
                          >
                            {renderCategoryIcon(entry)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-sm font-semibold leading-snug text-[#1F1915]">
                              {isPayment ? `Payment to ${storeLabel}` : entry.itemName}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-[#6E6256]">
                              {isPayment ? (
                                <>
                                  <span>Paid</span>
                                  {entry.note && (
                                    <>
                                      <span aria-hidden="true"> · </span>
                                      <span>{entry.note}</span>
                                    </>
                                  )}
                                  <span aria-hidden="true"> · </span>
                                  <span>{formatTimeShort(entry.createdAt)}</span>
                                </>
                              ) : (
                                <>
                                  <span>{storeLabel}</span>
                                  <span aria-hidden="true"> · </span>
                                  <span>{entry.category}</span>
                                  <span aria-hidden="true"> · </span>
                                  <span>{formatTimeShort(entry.createdAt)}</span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <p
                            className={`font-mono text-sm font-semibold tabular-nums ${
                              isPayment ? 'text-[#166534]' : 'text-[#1F1915]'
                            }`}
                          >
                            {isPayment ? `-${formatTaka(entry.amount)}` : formatTaka(entry.amount)}
                          </p>
                          {isPayment && (
                            <p className="text-[11px] font-medium text-[#166534]">Paid</p>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
