import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  DEFAULT_PRESETS,
  DEFAULT_STORES,
  ItemCategory,
  LedgerEntry,
  LedgerState,
  PaymentEntry,
  PurchaseEntry,
  QuickPreset,
  StoreFilter,
  StoreId,
  StoreSummary,
} from '../types/ledger';
import {generateId, getTodayLocalDate} from '../utils/format';

const STORAGE_KEY = 'chakhata_ledger_v1';

function loadInitialState(): LedgerState {
  if (typeof window === 'undefined') {
    return {
      version: 1,
      stores: DEFAULT_STORES,
      entries: [],
      presets: DEFAULT_PRESETS,
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        version: 1,
        stores: DEFAULT_STORES,
        entries: [],
        presets: DEFAULT_PRESETS,
      };
    }
    const parsed = JSON.parse(raw) as Partial<LedgerState>;
    return {
      version: 1,
      stores: {
        tea: parsed.stores?.tea?.name ? parsed.stores.tea : DEFAULT_STORES.tea,
        grocery: parsed.stores?.grocery?.name ? parsed.stores.grocery : DEFAULT_STORES.grocery,
      },
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
      presets: Array.isArray(parsed.presets) ? parsed.presets : DEFAULT_PRESETS,
    };
  } catch {
    return {
      version: 1,
      stores: DEFAULT_STORES,
      entries: [],
      presets: DEFAULT_PRESETS,
    };
  }
}

export interface ToastNotice {
  id: string;
  message: string;
  undo?: () => void;
}

export function useLedgerStore() {
  const [state, setState] = useState<LedgerState>(loadInitialState);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const computeStoreSummary = useCallback(
    (storeId: StoreId): StoreSummary => {
      let totalPurchased = 0;
      let totalPaid = 0;
      let purchaseCount = 0;
      let paymentCount = 0;

      for (const entry of state.entries) {
        if (entry.storeId !== storeId) continue;
        if (entry.type === 'purchase') {
          totalPurchased += entry.amount;
          purchaseCount += 1;
        } else {
          totalPaid += entry.amount;
          paymentCount += 1;
        }
      }

      const netBalance = totalPurchased - totalPaid;
      return {
        storeId,
        storeName: state.stores[storeId].name,
        totalPurchased,
        totalPaid,
        netBalance,
        remainingDue: Math.max(0, netBalance),
        advanceCredit: Math.max(0, -netBalance),
        purchaseCount,
        paymentCount,
      };
    },
    [state.entries, state.stores],
  );

  const storeSummaries = useMemo(
    () => ({
      tea: computeStoreSummary('tea'),
      grocery: computeStoreSummary('grocery'),
    }),
    [computeStoreSummary],
  );

  const getFilteredTotals = useCallback(
    (filter: StoreFilter) => {
      if (filter === 'tea') return storeSummaries.tea;
      if (filter === 'grocery') return storeSummaries.grocery;

      const totalPurchased = storeSummaries.tea.totalPurchased + storeSummaries.grocery.totalPurchased;
      const totalPaid = storeSummaries.tea.totalPaid + storeSummaries.grocery.totalPaid;
      const remainingDue = storeSummaries.tea.remainingDue + storeSummaries.grocery.remainingDue;
      const netBalance = totalPurchased - totalPaid;

      return {
        storeId: 'all' as const,
        storeName: 'All Stores',
        totalPurchased,
        totalPaid,
        netBalance,
        remainingDue,
        advanceCredit: 0,
        purchaseCount: storeSummaries.tea.purchaseCount + storeSummaries.grocery.purchaseCount,
        paymentCount: storeSummaries.tea.paymentCount + storeSummaries.grocery.paymentCount,
      };
    },
    [storeSummaries],
  );

  const addPurchase = useCallback(
    (input: {
      storeId: StoreId;
      itemName: string;
      category: ItemCategory;
      amount: number;
      date?: string;
      allowUndo?: boolean;
    }) => {
      const entry: PurchaseEntry = {
        id: generateId('pur'),
        type: 'purchase',
        storeId: input.storeId,
        date: input.date || getTodayLocalDate(),
        itemName: input.itemName.trim(),
        category: input.category,
        amount: Math.round(input.amount * 100) / 100,
        createdAt: Date.now(),
      };

      setState((prev) => ({
        ...prev,
        entries: [entry, ...prev.entries],
      }));

      setToast({
        id: entry.id,
        message: `Added ${entry.itemName} (৳${entry.amount}) to ${state.stores[entry.storeId].name}`,
        undo: input.allowUndo
          ? () => {
              setState((prev) => ({
                ...prev,
                entries: prev.entries.filter((item) => item.id !== entry.id),
              }));
              setToast(null);
            }
          : undefined,
      });

      return entry;
    },
    [state.stores],
  );

  const updatePurchase = useCallback(
    (
      id: string,
      updates: {
        storeId: StoreId;
        itemName: string;
        category: ItemCategory;
        amount: number;
        date: string;
      },
    ) => {
      setState((prev) => ({
        ...prev,
        entries: prev.entries.map((entry) =>
          entry.id === id && entry.type === 'purchase'
            ? {
                ...entry,
                storeId: updates.storeId,
                itemName: updates.itemName.trim(),
                category: updates.category,
                amount: Math.round(updates.amount * 100) / 100,
                date: updates.date,
              }
            : entry,
        ),
      }));
      setToast({id: generateId('toast'), message: `Updated ${updates.itemName.trim()}`});
    },
    [],
  );

  const addPayment = useCallback(
    (input: {storeId: StoreId; amount: number; date?: string; note?: string}) => {
      const entry: PaymentEntry = {
        id: generateId('pay'),
        type: 'payment',
        storeId: input.storeId,
        date: input.date || getTodayLocalDate(),
        amount: Math.round(input.amount * 100) / 100,
        note: (input.note || '').trim(),
        createdAt: Date.now(),
      };

      setState((prev) => ({
        ...prev,
        entries: [entry, ...prev.entries],
      }));

      setToast({
        id: entry.id,
        message: `Paid ৳${entry.amount} to ${state.stores[entry.storeId].name}`,
        undo: () => {
          setState((prev) => ({
            ...prev,
            entries: prev.entries.filter((item) => item.id !== entry.id),
          }));
          setToast(null);
        },
      });

      return entry;
    },
    [state.stores],
  );

  const updatePayment = useCallback(
    (id: string, updates: {storeId: StoreId; amount: number; date: string; note: string}) => {
      setState((prev) => ({
        ...prev,
        entries: prev.entries.map((entry) =>
          entry.id === id && entry.type === 'payment'
            ? {
                ...entry,
                storeId: updates.storeId,
                amount: Math.round(updates.amount * 100) / 100,
                date: updates.date,
                note: updates.note.trim(),
              }
            : entry,
        ),
      }));
      setToast({id: generateId('toast'), message: 'Payment updated'});
    },
    [],
  );

  const deleteEntry = useCallback((entry: LedgerEntry) => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.filter((item) => item.id !== entry.id),
    }));

    setToast({
      id: generateId('del'),
      message:
        entry.type === 'purchase'
          ? `Removed ${entry.itemName} (৳${entry.amount})`
          : `Removed payment of ৳${entry.amount}`,
      undo: () => {
        setState((prev) => ({
          ...prev,
          entries: [entry, ...prev.entries],
        }));
        setToast(null);
      },
    });
  }, []);

  const addPreset = useCallback(
    (input: {storeId: StoreId; label: string; category: ItemCategory; defaultAmount: number}) => {
      const preset: QuickPreset = {
        id: generateId('pre'),
        storeId: input.storeId,
        label: input.label.trim(),
        category: input.category,
        defaultAmount: Math.round(input.defaultAmount * 100) / 100,
      };
      setState((prev) => ({
        ...prev,
        presets: [...prev.presets, preset],
      }));
      setToast({id: preset.id, message: `Added quick button "${preset.label}"`});
    },
    [],
  );

  const deletePreset = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      presets: prev.presets.filter((p) => p.id !== id),
    }));
  }, []);

  const updateStoreName = useCallback((storeId: StoreId, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      stores: {
        ...prev.stores,
        [storeId]: {
          ...prev.stores[storeId],
          name: clean,
        },
      },
    }));
  }, []);

  const resetAllEntries = useCallback(() => {
    setState((prev) => ({
      ...prev,
      entries: [],
    }));
    setToast({id: generateId('rst'), message: 'All ledger entries cleared'});
  }, []);

  const restoreDefaultPresets = useCallback(() => {
    setState((prev) => ({
      ...prev,
      presets: DEFAULT_PRESETS,
    }));
    setToast({id: generateId('pre-rst'), message: 'Default quick-tap presets restored'});
  }, []);

  const exportBackup = useCallback(() => {
    const payload = {
      app: 'ChaKhata',
      version: '3.0.0',
      exportedAt: new Date().toISOString(),
      stores: state.stores,
      entries: state.entries,
      presets: state.presets,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chakhata-v3-backup-${getTodayLocalDate()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setToast({id: generateId('exp'), message: 'Backup downloaded for phone transfer'});
  }, [state]);

  const importBackup = useCallback((rawJson: string): {ok: boolean; error?: string} => {
    try {
      const parsed = JSON.parse(rawJson) as Partial<LedgerState>;
      if (!parsed || !Array.isArray(parsed.entries)) {
        return {ok: false, error: 'Invalid backup file format.'};
      }
      setState({
        version: 1,
        stores: {
          tea: parsed.stores?.tea?.name ? parsed.stores.tea : DEFAULT_STORES.tea,
          grocery: parsed.stores?.grocery?.name ? parsed.stores.grocery : DEFAULT_STORES.grocery,
        },
        entries: parsed.entries,
        presets: Array.isArray(parsed.presets) ? parsed.presets : DEFAULT_PRESETS,
      });
      setToast({
        id: generateId('imp'),
        message: `Restored ${parsed.entries.length} ledger entries`,
      });
      return {ok: true};
    } catch {
      return {ok: false, error: 'Could not read backup JSON file.'};
    }
  }, []);

  return {
    appVersion: '3.0.0',
    stores: state.stores,
    entries: state.entries,
    presets: state.presets,
    storeSummaries,
    getFilteredTotals,
    toast,
    dismissToast: () => setToast(null),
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
    importBackup,
  };
}
