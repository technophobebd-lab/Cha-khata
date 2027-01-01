import React, {useEffect, useMemo, useState} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  X,
} from 'lucide-react';
import {LedgerEntry, StoreId, StoreProfile, getStoreDisplayName} from '../types/ledger';
import {formatTaka} from '../utils/format';
import {
  buildMonthlyReport,
  exportMonthlyReportXlsx,
  formatMonthLabel,
  getAvailableReportMonths,
  getCurrentMonthKey,
  stepMonthKey,
} from '../utils/monthlyReport';

interface MonthlyReportSheetProps {
  isOpen: boolean;
  entries: LedgerEntry[];
  stores: Record<StoreId, StoreProfile>;
  onClose: () => void;
  onNotify: (message: string) => void;
}

export const MonthlyReportSheet: React.FC<MonthlyReportSheetProps> = ({
  isOpen,
  entries,
  stores,
  onClose,
  onNotify,
}) => {
  const availableMonths = useMemo(() => getAvailableReportMonths(entries), [entries]);
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setSelectedMonth((prev) => prev || availableMonths[0] || getCurrentMonthKey());
    setExportError('');
    setExporting(false);
  }, [isOpen, availableMonths]);

  const report = useMemo(
    () => buildMonthlyReport(entries, stores, selectedMonth),
    [entries, stores, selectedMonth],
  );

  if (!isOpen) return null;

  const {tea, grocery, combined} = report.storeBreakdown;

  const handleExportXlsx = async () => {
    if (exporting) return;
    setExporting(true);
    setExportError('');
    try {
      const result = await exportMonthlyReportXlsx(report, stores);
      if (result.status === 'shared') {
        onNotify(`Ready to save/share ${result.filename}`);
      } else if (result.status === 'downloaded') {
        onNotify(`Exported ${result.filename}`);
      }
    } catch {
      setExportError('Could not generate Excel (.xlsx) report right now.');
    } finally {
      setExporting(false);
    }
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
        aria-labelledby="monthly-report-title"
        className="flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[#E6DDD0] bg-[#FFFEFB] shadow-xl sm:max-w-xl sm:rounded-2xl"
      >
        {/* Header */}
        <div className="shrink-0 border-b border-[#E6DDD0] px-5 pt-4 pb-3 sm:px-6 sm:pt-5">
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E6DDD0] sm:hidden" />

          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 id="monthly-report-title" className="font-display text-lg font-semibold text-[#1F1915]">
                Monthly Report
              </h2>
              <p className="text-xs text-[#6E6256]">
                {report.monthLabel} · {report.totalEntryCount}{' '}
                {report.totalEntryCount === 1 ? 'entry' : 'entries'}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#6E6256] hover:bg-[#EFE9DE]"
              aria-label="Close monthly report"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Month Picker Controls */}
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => stepMonthKey(m, -1))}
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/70 text-[#1F1915] hover:bg-[#EFE9DE]"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="relative flex-1">
              <input
                type="month"
                aria-label="Select report month"
                value={selectedMonth}
                onChange={(e) => {
                  if (e.target.value) setSelectedMonth(e.target.value);
                }}
                className="min-h-[44px] w-full rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/60 px-3 text-center font-mono text-xs font-semibold text-[#1F1915] focus:border-[#A14A1A] focus:bg-[#FFFEFB] focus:outline-none sm:text-sm"
              />
            </div>

            <button
              type="button"
              onClick={() => setSelectedMonth((m) => stepMonthKey(m, 1))}
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/70 text-[#1F1915] hover:bg-[#EFE9DE]"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {availableMonths.length > 1 && (
            <div className="mt-2 flex gap-1.5 overflow-x-auto pb-0.5">
              {availableMonths.slice(0, 6).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSelectedMonth(m)}
                  className={`min-h-[32px] shrink-0 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    selectedMonth === m
                      ? 'border-[#A14A1A] bg-[#A14A1A]/10 text-[#A14A1A]'
                      : 'border-[#E6DDD0] bg-[#F7F3EC]/50 text-[#6E6256] hover:text-[#1F1915]'
                  }`}
                >
                  {formatMonthLabel(m)}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Scrollable Report Body */}
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
          {/* 1. Store Breakdown */}
          <section>
            <h3 className="text-xs font-semibold text-[#6E6256]">
              Store Breakdown ({report.monthLabel})
            </h3>

            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {([tea, grocery] as const).map((storeRow) => {
                const sid = storeRow.storeId as StoreId;
                const displayName = getStoreDisplayName(stores[sid], true);
                const hasDue = storeRow.remainingDue > 0;
                return (
                  <div
                    key={sid}
                    className="rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/55 p-3.5"
                  >
                    <p className="truncate text-xs font-semibold text-[#1F1915]">{displayName}</p>
                    <div className="mt-2 space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[#6E6256]">Purchased</span>
                        <span className="font-mono font-semibold text-[#1F1915] tabular-nums">
                          {formatTaka(storeRow.purchased)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#6E6256]">Paid</span>
                        <span className="font-mono font-semibold text-[#166534] tabular-nums">
                          {formatTaka(storeRow.paid)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-t border-[#E6DDD0] pt-1">
                        <span className="font-medium text-[#1F1915]">Remaining Due</span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            hasDue ? 'text-[#991B1B]' : 'text-[#166534]'
                          }`}
                        >
                          {formatTaka(storeRow.remainingDue)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Combined Total Strip */}
            <div className="mt-2.5 rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] p-3.5">
              <p className="text-xs font-semibold text-[#1F1915]">Combined Total</p>
              <div className="mt-2 grid grid-cols-3 divide-x divide-[#E6DDD0] text-center">
                <div className="pr-2">
                  <p className="text-[11px] text-[#6E6256]">Purchased</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[#1F1915] tabular-nums">
                    {formatTaka(combined.purchased)}
                  </p>
                </div>
                <div className="px-2">
                  <p className="text-[11px] text-[#6E6256]">Paid</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[#166534] tabular-nums">
                    {formatTaka(combined.paid)}
                  </p>
                </div>
                <div className="pl-2">
                  <p className="text-[11px] text-[#6E6256]">Remaining Due</p>
                  <p
                    className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                      combined.remainingDue > 0 ? 'text-[#991B1B]' : 'text-[#166534]'
                    }`}
                  >
                    {formatTaka(combined.remainingDue)}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Category Breakdown */}
          <section className="border-t border-[#E6DDD0] pt-5">
            <h3 className="text-xs font-semibold text-[#6E6256]">Category Breakdown</h3>
            <div className="mt-2.5 space-y-2.5 rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/40 p-3.5">
              {report.categoryBreakdown.map((cat) => (
                <div key={cat.category} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#1F1915]">
                      {cat.category}{' '}
                      <span className="font-normal text-[#6E6256]">
                        · {cat.count} {cat.count === 1 ? 'entry' : 'entries'}
                      </span>
                    </span>
                    <span className="font-mono font-semibold text-[#1F1915] tabular-nums">
                      {formatTaka(cat.amount)}{' '}
                      <span className="text-[11px] font-normal text-[#6E6256]">
                        ({cat.sharePercent}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFE9DE]">
                    <div
                      className="h-full rounded-full bg-[#A14A1A] transition-all duration-200"
                      style={{width: `${Math.min(100, Math.max(0, cat.sharePercent))}%`}}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Item-Wise Summary */}
          <section className="border-t border-[#E6DDD0] pt-5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#6E6256]">
                Item-Wise Summary ({report.itemSummary.length})
              </h3>
              <span className="text-[11px] text-[#6E6256]">Highest spend first</span>
            </div>

            {report.itemSummary.length === 0 ? (
              <div className="mt-2.5 rounded-xl border border-dashed border-[#E6DDD0] bg-[#F7F3EC]/45 px-4 py-6 text-center text-xs text-[#6E6256]">
                No purchases recorded for {report.monthLabel}.
              </div>
            ) : (
              <ul className="mt-2.5 divide-y divide-[#E6DDD0] rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] px-3.5">
                {report.itemSummary.map((item) => (
                  <li key={item.key} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-xs font-semibold leading-snug text-[#1F1915] sm:text-sm">
                        {item.itemName}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[#6E6256]">
                        {item.stores} · {item.category} · {item.count}{' '}
                        {item.count === 1 ? 'time' : 'times'}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-semibold text-[#1F1915] tabular-nums sm:text-sm">
                      {formatTaka(item.totalAmount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {exportError && (
            <p role="alert" className="text-xs font-medium text-[#991B1B]">
              {exportError}
            </p>
          )}
        </div>

        {/* Sticky Safe-Area Footer */}
        <div className="shrink-0 flex gap-2 border-t border-[#E6DDD0] bg-[#FFFEFB] px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] sm:px-6 sm:pb-5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] px-4 py-2.5 text-xs font-semibold text-[#6E6256] transition-colors hover:bg-[#EFE9DE] sm:text-sm"
          >
            Close
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportXlsx()}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#14532D] active:scale-[0.99] disabled:opacity-60 sm:text-sm"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" />
            <span>
              {exporting ? 'Preparing Excel...' : 'Export Monthly Report (.xlsx)'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
