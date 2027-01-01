import React from 'react';
import {Plus, SlidersHorizontal} from 'lucide-react';
import {
  QuickPreset,
  StoreFilter,
  StoreId,
  StoreProfile,
  getStoreDisplayName,
} from '../types/ledger';
import {formatTaka} from '../utils/format';

interface QuickTapPanelProps {
  activeStore: StoreFilter;
  stores: Record<StoreId, StoreProfile>;
  presets: QuickPreset[];
  onTapPreset: (preset: QuickPreset) => void;
  onOpenManagePresets: () => void;
  onOpenCustomExpense: () => void;
}

export const QuickTapPanel: React.FC<QuickTapPanelProps> = ({
  activeStore,
  stores,
  presets,
  onTapPreset,
  onOpenManagePresets,
  onOpenCustomExpense,
}) => {
  const isAllStores = activeStore === 'all';
  const visiblePresets = isAllStores
    ? presets
    : presets.filter((p) => p.storeId === activeStore);

  return (
    <section
      aria-label="Quick-Tap Presets"
      className={`rounded-2xl border border-[#E6DDD0] bg-[#FFFEFB] ${
        isAllStores ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold text-[#1F1915]">
            Quick-Tap Items
          </h2>
          {!isAllStores && (
            <p className="text-xs text-[#6E6256]">
              Tap to log · items marked ~ open price pad
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isAllStores && (
            <button
              type="button"
              onClick={onOpenCustomExpense}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-[#A14A1A] transition-colors hover:bg-[#A14A1A]/10 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Custom</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenManagePresets}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-[#6E6256] transition-colors hover:bg-[#EFE9DE] hover:text-[#1F1915] whitespace-nowrap"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Edit</span>
          </button>
        </div>
      </div>

      {visiblePresets.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-[#E6DDD0] bg-[#F7F3EC]/60 p-4 text-center">
          <p className="text-xs text-[#6E6256]">No quick-tap presets for this store yet.</p>
          <button
            type="button"
            onClick={onOpenManagePresets}
            className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#A14A1A] px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Quick Item</span>
          </button>
        </div>
      ) : isAllStores ? (
        /* Compact single-row horizontal scrollable strip on All Stores */
        <div className="mt-2.5 flex snap-x gap-2 overflow-x-auto pb-1">
          {visiblePresets.map((preset) => {
            const storeLabel = getStoreDisplayName(stores[preset.storeId], true);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onTapPreset(preset)}
                className="group flex min-h-[58px] min-w-[152px] max-w-[178px] shrink-0 snap-start items-center justify-between gap-2 rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/70 px-3 py-2 text-left transition-all duration-150 hover:border-[#A14A1A]/40 hover:bg-[#EFE9DE]/80 active:scale-[0.97]"
              >
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-xs font-semibold leading-snug text-[#1F1915]">
                    {preset.label}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-[#6E6256]">
                    {storeLabel}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-xs font-semibold text-[#A14A1A] tabular-nums">
                  {preset.askPriceOnTap ? `~${formatTaka(preset.defaultAmount)}` : formatTaka(preset.defaultAmount)}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        /* Full grid on individual store tabs */
        <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
          {visiblePresets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onTapPreset(preset)}
              className="group flex min-h-[58px] items-center justify-between gap-2 rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/65 px-3 py-2.5 text-left transition-all duration-150 hover:border-[#A14A1A]/40 hover:bg-[#EFE9DE]/80 active:scale-[0.97]"
            >
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-xs font-semibold leading-snug text-[#1F1915] sm:text-sm">
                  {preset.label}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-[#6E6256]">
                  {preset.category}
                  {preset.askPriceOnTap ? ' · Set price' : ''}
                </p>
              </div>
              <span className="shrink-0 font-mono text-xs font-semibold text-[#A14A1A] tabular-nums sm:text-sm">
                {preset.askPriceOnTap ? `~${formatTaka(preset.defaultAmount)}` : formatTaka(preset.defaultAmount)}
              </span>
            </button>
          ))}
        </div>
      )}

      {!isAllStores && (
        <button
          type="button"
          onClick={onOpenCustomExpense}
          className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] px-3 py-2 text-xs font-semibold text-[#1F1915] transition-colors hover:bg-[#EFE9DE] active:scale-[0.99]"
        >
          <Plus className="h-4 w-4 text-[#A14A1A]" />
          <span>Custom Item or Past Date</span>
        </button>
      )}
    </section>
  );
};
