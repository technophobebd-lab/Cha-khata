/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useEffect, useState} from 'react';
import {Banknote, Download, Plus, Settings2, X} from 'lucide-react';
import {DashboardSummary} from './components/DashboardSummary';
import {ExpenseSheet} from './components/ExpenseSheet';
import {LedgerList} from './components/LedgerList';
import {ManageSheet} from './components/ManageSheet';
import {OfflineIndicator, PWAInstallButton} from './components/PWAControls';
import {PaymentSheet} from './components/PaymentSheet';
import {QuickTapPanel} from './components/QuickTapPanel';
import {APK_DOWNLOAD_URL} from './config/appRelease';
import {useAppUpdater} from './hooks/useAppUpdater';
import {useLedgerStore} from './hooks/useLedgerStore';
import {PaymentEntry, PurchaseEntry, QuickPreset, StoreFilter, StoreId} from './types/ledger';

const LOGO_SRC = './icon.svg';

function isTextInputElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return true;
  if (target.tagName === 'INPUT') {
    const inputType = (target as HTMLInputElement).type;
    return !['button', 'submit', 'reset', 'checkbox', 'radio', 'file'].includes(inputType);
  }
  return target.isContentEditable;
}

export default function App() {
  const {
    appVersion,
    stores,
    entries,
    presets,
    storeSummaries,
    getFilteredTotals,
    toast,
    dismissToast,
    notifyMessage,
    addPurchase,
    updatePurchase,
    addPayment,
    updatePayment,
    deleteEntry,
    addPreset,
    deletePreset,
    updateStoreName,
    resetAllEntries,
    restoreDefaultPresets,
    exportBackup,
    exportCsv,
    shareBackupToDrive,
    importBackup,
  } = useLedgerStore();

  const {updateState, checkForUpdates} = useAppUpdater();
  const [dismissedUpdateNotice, setDismissedUpdateNotice] = useState(false);

  const [activeStore, setActiveStore] = useState<StoreFilter>('all');
  const [logoError, setLogoError] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);

  const [expenseSheetOpen, setExpenseSheetOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState<PurchaseEntry | null>(null);

  const [paymentSheetOpen, setPaymentSheetOpen] = useState(false);
  const [paymentTargetStore, setPaymentTargetStore] = useState<StoreId>('tea');
  const [editingPayment, setEditingPayment] = useState<PaymentEntry | null>(null);

  const [manageSheetOpen, setManageSheetOpen] = useState(false);

  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      if (isTextInputElement(e.target)) {
        setIsInputFocused(true);
      }
    };
    const handleFocusOut = () => {
      window.setTimeout(() => {
        setIsInputFocused(isTextInputElement(document.activeElement));
      }, 60);
    };
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  const anyModalOpen = expenseSheetOpen || paymentSheetOpen || manageSheetOpen;
  const hideBottomBar = anyModalOpen || isInputFocused;

  const activeTotals = getFilteredTotals(activeStore);

  const defaultStoreForNewEntry: StoreId =
    activeStore === 'grocery' ? 'grocery' : 'tea';

  const preferredPayStore: StoreId =
    activeStore !== 'all'
      ? activeStore
      : storeSummaries.grocery.remainingDue > storeSummaries.tea.remainingDue
        ? 'grocery'
        : 'tea';

  const handleTapPreset = (preset: QuickPreset) => {
    addPurchase({
      storeId: preset.storeId,
      itemName: preset.label,
      category: preset.category,
      amount: preset.defaultAmount,
      allowUndo: true,
    });
  };

  const handleOpenNewExpense = () => {
    setEditingPurchase(null);
    setExpenseSheetOpen(true);
  };

  const handleOpenPayment = (storeId?: StoreId) => {
    setEditingPayment(null);
    setPaymentTargetStore(storeId ?? preferredPayStore);
    setPaymentSheetOpen(true);
  };

  return (
    <div className="min-h-[100dvh] bg-[#F7F3EC] text-[#1F1915]">
      {/* Safe-Area Sticky Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E6DDD0] bg-[#FFFEFB]/95 pt-safe pb-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]">
              {!logoError ? (
                <img
                  src={LOGO_SRC}
                  alt="ChaKhata tea cup logo"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-mono text-xs font-bold text-[#A14A1A]">৳</span>
              )}
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-[#1F1915] whitespace-nowrap shrink-0">
              ChaKhata
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setManageSheetOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] px-3 py-2 text-xs font-semibold text-[#1F1915] transition-colors hover:bg-[#EFE9DE] whitespace-nowrap shrink-0"
            >
              <Settings2 className="h-4 w-4 text-[#6E6256]" />
              <span>
                {updateState.status === 'update-available' ? 'Manage · Update' : 'Manage'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Content with Safe Bottom Clearance */}
      <main className="mx-auto max-w-5xl px-4 pb-main-safe pt-5 sm:px-6 lg:pb-10">
        <OfflineIndicator />

        {updateState.status === 'update-available' && !dismissedUpdateNotice && (
          <div
            role="status"
            className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#A14A1A]/30 bg-[#FFFEFB] px-3.5 py-2.5 text-xs text-[#1F1915]"
          >
            <span className="font-medium">
              ChaKhata v{updateState.latestVersion} is available on GitHub Releases.
            </span>
            <div className="flex items-center gap-2">
              <a
                href={updateState.downloadUrl || APK_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#A14A1A] px-3 text-xs font-semibold text-white hover:bg-[#873B12] whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>Download APK</span>
              </a>
              <button
                type="button"
                onClick={() => setDismissedUpdateNotice(true)}
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#6E6256] hover:bg-[#EFE9DE]"
                aria-label="Dismiss update notice"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {/* Left Column: Dashboard Summary, Desktop CTAs, Quick-Tap Presets */}
          <div className="space-y-5 lg:col-span-5">
            <DashboardSummary
              activeStore={activeStore}
              onSelectStore={setActiveStore}
              stores={stores}
              activeTotals={activeTotals}
              storeSummaries={storeSummaries}
              onQuickPayStore={(sid) => handleOpenPayment(sid)}
            />

            {/* Desktop Action Buttons */}
            <div className="hidden gap-3 lg:grid lg:grid-cols-2">
              <button
                type="button"
                onClick={handleOpenNewExpense}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#A14A1A] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#873B12] active:scale-[0.98]"
              >
                <Plus className="h-4 w-4" />
                <span>Add Expense</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenPayment()}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#14532D] active:scale-[0.98]"
              >
                <Banknote className="h-4 w-4" />
                <span>Pay Due</span>
              </button>
            </div>

            <QuickTapPanel
              activeStore={activeStore}
              stores={stores}
              presets={presets}
              onTapPreset={handleTapPreset}
              onOpenManagePresets={() => setManageSheetOpen(true)}
              onOpenCustomExpense={handleOpenNewExpense}
            />
          </div>

          {/* Right Column: Chronological Daily Ledger */}
          <div className="lg:col-span-7">
            <LedgerList
              entries={entries}
              activeStore={activeStore}
              stores={stores}
              onEditPurchase={(entry) => {
                setEditingPurchase(entry);
                setExpenseSheetOpen(true);
              }}
              onEditPayment={(entry) => {
                setEditingPayment(entry);
                setPaymentTargetStore(entry.storeId);
                setPaymentSheetOpen(true);
              }}
              onDeleteEntry={deleteEntry}
              onOpenAddExpense={handleOpenNewExpense}
            />
          </div>
        </div>
      </main>

      {/* Mobile Bottom Thumb-Zone Action Bar (hidden when modal open or input focused) */}
      {!hideBottomBar && (
        <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E6DDD0] bg-[#FFFEFB]/95 px-4 pt-2.5 pb-safe backdrop-blur-md lg:hidden">
          <div className="mx-auto grid max-w-lg grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleOpenNewExpense}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#A14A1A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#873B12] active:scale-[0.98] whitespace-nowrap"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Add Expense</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenPayment()}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#14532D] active:scale-[0.98] whitespace-nowrap"
            >
              <Banknote className="h-4 w-4 shrink-0" />
              <span>Pay Due</span>
            </button>
          </div>
        </div>
      )}

      {/* Undo / Confirmation Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed left-4 right-4 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-[#1F1915]/15 bg-[#1F1915] px-4 py-3 text-xs font-medium text-white shadow-lg lg:bottom-6 lg:left-auto lg:right-6 ${
            hideBottomBar ? 'bottom-4' : 'bottom-24'
          }`}
        >
          <span className="truncate">{toast.message}</span>
          <div className="flex items-center gap-2 shrink-0">
            {toast.undo && (
              <button
                type="button"
                onClick={toast.undo}
                className="min-h-[32px] rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/25"
              >
                Undo
              </button>
            )}
            <button
              type="button"
              onClick={dismissToast}
              className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg text-white/75 hover:text-white"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Sheets / Modals */}
      <ExpenseSheet
        isOpen={expenseSheetOpen}
        initialStoreId={defaultStoreForNewEntry}
        editingEntry={editingPurchase}
        stores={stores}
        onClose={() => {
          setExpenseSheetOpen(false);
          setEditingPurchase(null);
        }}
        onSave={(data) => {
          if (editingPurchase) {
            updatePurchase(editingPurchase.id, data);
          } else {
            addPurchase({...data, allowUndo: true});
          }
        }}
      />

      <PaymentSheet
        isOpen={paymentSheetOpen}
        initialStoreId={paymentTargetStore}
        editingEntry={editingPayment}
        stores={stores}
        storeSummaries={storeSummaries}
        onClose={() => {
          setPaymentSheetOpen(false);
          setEditingPayment(null);
        }}
        onSave={(data) => {
          if (editingPayment) {
            updatePayment(editingPayment.id, data);
          } else {
            addPayment(data);
          }
        }}
      />

      <ManageSheet
        isOpen={manageSheetOpen}
        appVersion={appVersion}
        stores={stores}
        presets={presets}
        updateState={updateState}
        onCheckForUpdates={() => {
          void checkForUpdates();
        }}
        onClose={() => setManageSheetOpen(false)}
        onUpdateStoreName={updateStoreName}
        onAddPreset={addPreset}
        onDeletePreset={deletePreset}
        onRestorePresets={restoreDefaultPresets}
        onResetAllEntries={resetAllEntries}
        onExportBackup={exportBackup}
        onExportCsv={exportCsv}
        onShareToDrive={shareBackupToDrive}
        onImportBackup={importBackup}
        onNotify={notifyMessage}
      />
    </div>
  );
}
