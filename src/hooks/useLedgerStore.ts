import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  DEFAULT_PRESETS,
  DEFAULT_STORES,
  DeletedLedgerItem,
  ItemCategory,
  LedgerEntry,
  LedgerState,
  PaymentEntry,
  PurchaseEntry,
  QuickPreset,
  StoreFilter,
  StoreId,
  StoreSummary,
  getStoreDisplayName,
} from '../types/ledger';
import {APP_VERSION} from '../config/appRelease';
import {
  buildCsvLedgerContent,
  buildJsonBackupPayload,
  downloadSafetySnapshot,
  shareBackupFile,
  validateAndNormalizeBackup,
} from '../utils/backupExport';
import {generateId, getTodayLocalDate} from '../utils/format';

// CRITICAL: Never rename or migrate this key so v3.2.3 and earlier user data stays intact.
const STORAGE_KEY = 'chakhata_ledger_v1';
const DELETED_STORAGE_KEY = 'chakhata_deleted_v1';
const LAST_BACKUP_KEY = 'chakhata_last_backup_v1';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_UNDO_STEPS = 10;

function pruneExpiredDeleted(items: DeletedLedgerItem[], now = Date.now()): DeletedLedgerItem[] {
  return items.filter(
    (item) =>
      item &&
      item.entry &&
      typeof item.deletedAt === 'number' &&
      now - item.deletedAt < SEVEN_DAYS_MS,
  );
}

function loadInitialLedger(): LedgerState {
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
    const teaProfile = parsed.stores?.tea;
    const groceryProfile = parsed.stores?.grocery;

    return {
      version: 1,
      stores: {
        tea: teaProfile?.name
          ? {
              id: 'tea',
              name: teaProfile.name,
              ...(typeof teaProfile.shortName === 'string' && teaProfile.shortName.trim()
                ? {shortName: teaProfile.shortName.trim()}
                : {}),
            }
          : DEFAULT_STORES.tea,
        grocery: groceryProfile?.name
          ? {
              id: 'grocery',
              name: groceryProfile.name,
              ...(typeof groceryProfile.shortName === 'string' && groceryProfile.shortName.trim()
                ? {shortName: groceryProfile.shortName.trim()}
                : {}),
            }
          : DEFAULT_STORES.grocery,
      },
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
      presets: Array.isArray(parsed.presets)
        ? parsed.presets.map((p) => ({
            ...p,
            askPriceOnTap: Boolean(p.askPriceOnTap),
          }))
        : DEFAULT_PRESETS,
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

function loadInitialDeleted(): DeletedLedgerItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DELETED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return pruneExpiredDeleted(parsed as DeletedLedgerItem[]);
  } catch {
    return [];
  }
}

function loadInitialLastBackupAt(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_BACKUP_KEY);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

export interface ToastNotice {
  id: string;
  message: string;
  variant: 'add-pill' | 'undo-bar';
  durationMs: number;
  undo?: () => void;
}

interface UndoSnapshot {
  id: string;
  label: string;
  ledger: LedgerState;
  deleted: DeletedLedgerItem[];
}

interface StoreBundle {
  ledger: LedgerState;
  deleted: DeletedLedgerItem[];
  undoStack: UndoSnapshot[];
}

export function useLedgerStore() {
  const [bundle, setBundle] = useState<StoreBundle>(() => ({
    ledger: loadInitialLedger(),
    deleted: loadInitialDeleted(),
    undoStack: [],
  }));
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(loadInitialLastBackupAt);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [highlightedEntryId, setHighlightedEntryId] = useState<string | null>(null);

  const highlightTimerRef = useRef<number | null>(null);

  const state = bundle.ledger;
  const deletedEntries = bundle.deleted;
  const undoStack = bundle.undoStack;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  useEffect(() => {
    try {
      const fresh = pruneExpiredDeleted(deletedEntries);
      window.localStorage.setItem(DELETED_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [deletedEntries]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), toast.durationMs);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const recordBackupTimestamp = useCallback((ts = Date.now()) => {
    setLastBackupAt(ts);
    try {
      window.localStorage.setItem(LAST_BACKUP_KEY, String(ts));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const flashHighlightedEntry = useCallback((entryId: string) => {
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    setHighlightedEntryId(entryId);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedEntryId((curr) => (curr === entryId ? null : curr));
      highlightTimerRef.current = null;
    }, 2500);
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const undoLastAction = useCallback(() => {
    setBundle((prev) => {
      if (prev.undoStack.length === 0) return prev;
      const top = prev.undoStack[prev.undoStack.length - 1];
      setToast({
        id: generateId('undid'),
        message: `Undid: ${top.label}`,
        variant: 'add-pill',
        durationMs: 2500,
      });
      return {
        ledger: top.ledger,
        deleted: pruneExpiredDeleted(top.deleted),
        undoStack: prev.undoStack.slice(0, -1),
      };
    });
  }, []);

  const undoSnapshotOrRestore = useCallback((snapshotId: string, fallbackLabel: string, fallbackRestore: (prev: StoreBundle) => StoreBundle) => {
    setBundle((prev) => {
      const top = prev.undoStack[prev.undoStack.length - 1];
      if (top && top.id === snapshotId) {
        return {
          ledger: top.ledger,
          deleted: pruneExpiredDeleted(top.deleted),
          undoStack: prev.undoStack.slice(0, -1),
        };
      }
      const next = fallbackRestore(prev);
      return {
        ...next,
        undoStack: [
          ...prev.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
          {
            id: generateId('undo'),
            label: `Undo ${fallbackLabel}`,
            ledger: prev.ledger,
            deleted: prev.deleted,
          },
        ],
      };
    });
    setToast({
      id: generateId('undone'),
      message: `Restored: ${fallbackLabel}`,
      variant: 'add-pill',
      durationMs: 2400,
    });
  }, []);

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

      const snapshotId = generateId('undo');
      const label = `Add ${entry.itemName} (৳${entry.amount})`;

      setBundle((prev) => ({
        ...prev,
        ledger: {
          ...prev.ledger,
          entries: [entry, ...prev.ledger.entries],
        },
        undoStack: [
          ...prev.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
          {
            id: snapshotId,
            label,
            ledger: prev.ledger,
            deleted: prev.deleted,
          },
        ],
      }));

      flashHighlightedEntry(entry.id);
      const storeLabel = getStoreDisplayName(state.stores[entry.storeId], true);
      setToast({
        id: entry.id,
        message: `Added ${entry.itemName} · ৳${entry.amount} (${storeLabel})`,
        variant: 'add-pill',
        durationMs: 2500,
      });

      return entry;
    },
    [flashHighlightedEntry, state.stores],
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
      const snapshotId = generateId('undo');
      const cleanName = updates.itemName.trim();
      const label = `Edit ${cleanName}`;
      const previousEntry = state.entries.find((e) => e.id === id);

      setBundle((prev) => ({
        ...prev,
        ledger: {
          ...prev.ledger,
          entries: prev.ledger.entries.map((entry) =>
            entry.id === id && entry.type === 'purchase'
              ? {
                  ...entry,
                  storeId: updates.storeId,
                  itemName: cleanName,
                  category: updates.category,
                  amount: Math.round(updates.amount * 100) / 100,
                  date: updates.date,
                }
              : entry,
          ),
        },
        undoStack: [
          ...prev.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
          {
            id: snapshotId,
            label,
            ledger: prev.ledger,
            deleted: prev.deleted,
          },
        ],
      }));

      setToast({
        id: generateId('toast'),
        message: `Updated ${cleanName}`,
        variant: 'undo-bar',
        durationMs: 5500,
        undo: () =>
          undoSnapshotOrRestore(snapshotId, cleanName, (prev) => {
            if (!previousEntry) return prev;
            return {
              ...prev,
              ledger: {
                ...prev.ledger,
                entries: prev.ledger.entries.map((e) => (e.id === id ? previousEntry : e)),
              },
            };
          }),
      });
    },
    [state.entries, undoSnapshotOrRestore],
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

      const snapshotId = generateId('undo');
      const storeLabel = getStoreDisplayName(state.stores[entry.storeId], true);
      const label = `Pay ৳${entry.amount} (${storeLabel})`;

      setBundle((prev) => ({
        ...prev,
        ledger: {
          ...prev.ledger,
          entries: [entry, ...prev.ledger.entries],
        },
        undoStack: [
          ...prev.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
          {
            id: snapshotId,
            label,
            ledger: prev.ledger,
            deleted: prev.deleted,
          },
        ],
      }));

      flashHighlightedEntry(entry.id);
      setToast({
        id: entry.id,
        message: `Paid ৳${entry.amount} to ${storeLabel}`,
        variant: 'add-pill',
        durationMs: 2500,
      });

      return entry;
    },
    [flashHighlightedEntry, state.stores],
  );

  const updatePayment = useCallback(
    (id: string, updates: {storeId: StoreId; amount: number; date: string; note: string}) => {
      const snapshotId = generateId('undo');
      const previousEntry = state.entries.find((e) => e.id === id);

      setBundle((prev) => ({
        ...prev,
        ledger: {
          ...prev.ledger,
          entries: prev.ledger.entries.map((entry) =>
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
        },
        undoStack: [
          ...prev.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
          {
            id: snapshotId,
            label: 'Edit payment',
            ledger: prev.ledger,
            deleted: prev.deleted,
          },
        ],
      }));

      setToast({
        id: generateId('toast'),
        message: 'Payment updated',
        variant: 'undo-bar',
        durationMs: 5500,
        undo: () =>
          undoSnapshotOrRestore(snapshotId, 'payment edit', (prev) => {
            if (!previousEntry) return prev;
            return {
              ...prev,
              ledger: {
                ...prev.ledger,
                entries: prev.ledger.entries.map((e) => (e.id === id ? previousEntry : e)),
              },
            };
          }),
      });
    },
    [state.entries, undoSnapshotOrRestore],
  );

  const deleteEntry = useCallback(
    (entry: LedgerEntry) => {
      const snapshotId = generateId('undo');
      const itemLabel =
        entry.type === 'purchase'
          ? `${entry.itemName} (৳${entry.amount})`
          : `payment of ৳${entry.amount}`;

      setBundle((prev) => {
        const now = Date.now();
        const freshDeleted = pruneExpiredDeleted(prev.deleted, now).filter(
          (item) => item.entry.id !== entry.id,
        );
        return {
          ledger: {
            ...prev.ledger,
            entries: prev.ledger.entries.filter((item) => item.id !== entry.id),
          },
          deleted: [{entry, deletedAt: now}, ...freshDeleted],
          undoStack: [
            ...prev.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
            {
              id: snapshotId,
              label: `Delete ${itemLabel}`,
              ledger: prev.ledger,
              deleted: prev.deleted,
            },
          ],
        };
      });

      setToast({
        id: generateId('del'),
        message: `Removed ${itemLabel}`,
        variant: 'undo-bar',
        durationMs: 5500,
        undo: () =>
          undoSnapshotOrRestore(snapshotId, itemLabel, (prev) => ({
            ...prev,
            ledger: {
              ...prev.ledger,
              entries: prev.ledger.entries.some((e) => e.id === entry.id)
                ? prev.ledger.entries
                : [entry, ...prev.ledger.entries],
            },
            deleted: prev.deleted.filter((item) => item.entry.id !== entry.id),
          })),
      });
    },
    [undoSnapshotOrRestore],
  );

  const restoreDeletedEntry = useCallback(
    (entryId: string) => {
      const matched = deletedEntries.find((item) => item.entry.id === entryId);
      const restoredLabel = matched
        ? matched.entry.type === 'purchase'
          ? matched.entry.itemName
          : `৳${matched.entry.amount} payment`
        : 'entry';

      setBundle((prev) => {
        const target = prev.deleted.find((item) => item.entry.id === entryId);
        if (!target) return prev;
        const exists = prev.ledger.entries.some((e) => e.id === entryId);
        return {
          ledger: {
            ...prev.ledger,
            entries: exists ? prev.ledger.entries : [target.entry, ...prev.ledger.entries],
          },
          deleted: prev.deleted.filter((item) => item.entry.id !== entryId),
          undoStack: [
            ...prev.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
            {
              id: generateId('undo'),
              label: `Restore ${restoredLabel}`,
              ledger: prev.ledger,
              deleted: prev.deleted,
            },
          ],
        };
      });
      setToast({
        id: generateId('restore-del'),
        message: `Restored ${restoredLabel}`,
        variant: 'add-pill',
        durationMs: 2500,
      });
    },
    [deletedEntries],
  );

  const permanentlyDeleteFromTrash = useCallback((entryId: string) => {
    setBundle((prev) => ({
      ...prev,
      deleted: prev.deleted.filter((item) => item.entry.id !== entryId),
    }));
  }, []);

  const addPreset = useCallback(
    (input: {
      storeId: StoreId;
      label: string;
      category: ItemCategory;
      defaultAmount: number;
      askPriceOnTap?: boolean;
    }) => {
      const preset: QuickPreset = {
        id: generateId('pre'),
        storeId: input.storeId,
        label: input.label.trim(),
        category: input.category,
        defaultAmount: Math.round(input.defaultAmount * 100) / 100,
        askPriceOnTap: Boolean(input.askPriceOnTap),
      };
      setBundle((prev) => ({
        ...prev,
        ledger: {
          ...prev.ledger,
          presets: [...prev.ledger.presets, preset],
        },
        undoStack: [
          ...prev.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
          {
            id: generateId('undo'),
            label: `Add preset "${preset.label}"`,
            ledger: prev.ledger,
            deleted: prev.deleted,
          },
        ],
      }));
      setToast({
        id: preset.id,
        message: `Added quick button "${preset.label}"`,
        variant: 'add-pill',
        durationMs: 2500,
      });
    },
    [],
  );

  const updatePreset = useCallback(
    (
      id: string,
      updates: {
        storeId: StoreId;
        label: string;
        category: ItemCategory;
        defaultAmount: number;
        askPriceOnTap: boolean;
      },
    ) => {
      const cleanLabel = updates.label.trim();
      const snapshotId = generateId('undo');
      const prevPreset = state.presets.find((p) => p.id === id);

      setBundle((prev) => ({
        ...prev,
        ledger: {
          ...prev.ledger,
          presets: prev.ledger.presets.map((p) =>
            p.id === id
              ? {
                  ...p,
                  storeId: updates.storeId,
                  label: cleanLabel,
                  category: updates.category,
                  defaultAmount: Math.round(updates.defaultAmount * 100) / 100,
                  askPriceOnTap: updates.askPriceOnTap,
                }
              : p,
          ),
        },
        undoStack: [
          ...prev.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
          {
            id: snapshotId,
            label: `Edit preset "${cleanLabel}"`,
            ledger: prev.ledger,
            deleted: prev.deleted,
          },
        ],
      }));

      setToast({
        id: generateId('pre-upd'),
        message: `Updated preset "${cleanLabel}"`,
        variant: 'undo-bar',
        durationMs: 5500,
        undo: () =>
          undoSnapshotOrRestore(snapshotId, `preset "${cleanLabel}"`, (prev) => {
            if (!prevPreset) return prev;
            return {
              ...prev,
              ledger: {
                ...prev.ledger,
                presets: prev.ledger.presets.map((p) => (p.id === id ? prevPreset : p)),
              },
            };
          }),
      });
    },
    [state.presets, undoSnapshotOrRestore],
  );

  const deletePreset = useCallback(
    (id: string) => {
      const snapshotId = generateId('undo');
      const removedPreset = state.presets.find((p) => p.id === id);

      setBundle((prev) => ({
        ...prev,
        ledger: {
          ...prev.ledger,
          presets: prev.ledger.presets.filter((p) => p.id !== id),
        },
        undoStack: [
          ...prev.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
          {
            id: snapshotId,
            label: `Delete preset "${removedPreset?.label || 'item'}"`,
            ledger: prev.ledger,
            deleted: prev.deleted,
          },
        ],
      }));

      if (removedPreset) {
        const deletedLabel = removedPreset.label;
        setToast({
          id: generateId('pre-del'),
          message: `Removed preset "${deletedLabel}"`,
          variant: 'undo-bar',
          durationMs: 5500,
          undo: () =>
            undoSnapshotOrRestore(snapshotId, `preset "${deletedLabel}"`, (prev) => ({
              ...prev,
              ledger: {
                ...prev.ledger,
                presets: prev.ledger.presets.some((p) => p.id === id)
                  ? prev.ledger.presets
                  : [...prev.ledger.presets, removedPreset],
              },
            })),
        });
      }
    },
    [state.presets, undoSnapshotOrRestore],
  );

  const updateStoreProfile = useCallback(
    (storeId: StoreId, updates: {name?: string; shortName?: string}) => {
      setBundle((prev) => {
        const current = prev.ledger.stores[storeId];
        const nextName =
          typeof updates.name === 'string' && updates.name.trim().length > 0
            ? updates.name.trim()
            : current.name;
        const nextShort =
          typeof updates.shortName === 'string'
            ? updates.shortName.trim()
            : current.shortName ?? '';

        return {
          ...prev,
          ledger: {
            ...prev.ledger,
            stores: {
              ...prev.ledger.stores,
              [storeId]: {
                id: storeId,
                name: nextName,
                ...(nextShort ? {shortName: nextShort} : {}),
              },
            },
          },
        };
      });
    },
    [],
  );

  const resetAllEntries = useCallback(async () => {
    const filename = await downloadSafetySnapshot(state, 'pre-clear');
    recordBackupTimestamp();

    setBundle((prev) => ({
      ...prev,
      ledger: {
        ...prev.ledger,
        entries: [],
      },
      undoStack: [
        ...prev.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
        {
          id: generateId('undo'),
          label: 'Clear all entries',
          ledger: prev.ledger,
          deleted: prev.deleted,
        },
      ],
    }));
    setToast({
      id: generateId('rst'),
      message: `Saved ${filename} & cleared all entries`,
      variant: 'undo-bar',
      durationMs: 5500,
      undo: undoLastAction,
    });
  }, [recordBackupTimestamp, state, undoLastAction]);

  const restoreDefaultPresets = useCallback(async () => {
    const filename = await downloadSafetySnapshot(state, 'pre-reset');
    recordBackupTimestamp();

    setBundle((prev) => ({
      ...prev,
      ledger: {
        ...prev.ledger,
        presets: DEFAULT_PRESETS,
      },
      undoStack: [
        ...prev.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
        {
          id: generateId('undo'),
          label: 'Restore default presets',
          ledger: prev.ledger,
          deleted: prev.deleted,
        },
      ],
    }));
    setToast({
      id: generateId('pre-rst'),
      message: `Saved ${filename} & restored defaults`,
      variant: 'undo-bar',
      durationMs: 5500,
      undo: undoLastAction,
    });
  }, [recordBackupTimestamp, state, undoLastAction]);

  const shareBackupToDrive = useCallback(
    async (format: 'json' | 'csv') => {
      const today = getTodayLocalDate();
      const isJson = format === 'json';
      const filename = isJson
        ? `chakhata-backup-${today}.json`
        : `chakhata-ledger-${today}.csv`;
      const content = isJson
        ? buildJsonBackupPayload(state)
        : buildCsvLedgerContent(state.stores, state.entries);
      const mimeType = isJson ? 'application/json' : 'text/csv';

      const result = await shareBackupFile({
        filename,
        content,
        mimeType,
        title: isJson ? 'Save ChaKhata Backup (.json)' : 'Save ChaKhata Ledger (.csv)',
        text: isJson
          ? 'ChaKhata lossless ledger backup (.json) — select Google Drive to save.'
          : 'ChaKhata ledger spreadsheet (.csv) for Google Sheets / Google Drive.',
      });

      if (result.status !== 'cancelled' && isJson) {
        recordBackupTimestamp();
      }

      if (result.status === 'shared') {
        setToast({
          id: generateId('drv'),
          message: `Ready to save ${isJson ? '.json backup' : '.csv sheet'} to Google Drive`,
          variant: 'add-pill',
          durationMs: 3000,
        });
      } else if (result.status === 'downloaded') {
        setToast({
          id: generateId('drv'),
          message: `Downloaded ${filename} (upload to Google Drive anytime)`,
          variant: 'add-pill',
          durationMs: 3000,
        });
      }
    },
    [recordBackupTimestamp, state],
  );

  const importBackup = useCallback((rawJson: string): {ok: boolean; error?: string} => {
    const result = validateAndNormalizeBackup(rawJson);
    if (!result.ok) {
      return {ok: false, error: result.error};
    }
    setBundle((prev) => ({
      ...prev,
      ledger: result.state,
      undoStack: [
        ...prev.undoStack.slice(-(MAX_UNDO_STEPS - 1)),
        {
          id: generateId('undo'),
          label: 'Import backup',
          ledger: prev.ledger,
          deleted: prev.deleted,
        },
      ],
    }));
    setToast({
      id: generateId('imp'),
      message: `Restored ${result.restoredCount} ledger entries cleanly`,
      variant: 'add-pill',
      durationMs: 3000,
    });
    return {ok: true};
  }, []);

  const notifyMessage = useCallback((message: string) => {
    setToast({
      id: generateId('msg'),
      message,
      variant: 'add-pill',
      durationMs: 2600,
    });
  }, []);

  return {
    appVersion: APP_VERSION,
    stores: state.stores,
    entries: state.entries,
    presets: state.presets,
    deletedEntries: pruneExpiredDeleted(deletedEntries),
    lastBackupAt,
    undoCount: undoStack.length,
    canUndo: undoStack.length > 0,
    highlightedEntryId,
    storeSummaries,
    getFilteredTotals,
    toast,
    dismissToast: () => setToast(null),
    undoLastAction,
    notifyMessage,
    addPurchase,
    updatePurchase,
    addPayment,
    updatePayment,
    deleteEntry,
    restoreDeletedEntry,
    permanentlyDeleteFromTrash,
    addPreset,
    updatePreset,
    deletePreset,
    updateStoreProfile,
    resetAllEntries,
    restoreDefaultPresets,
    shareBackupToDrive,
    importBackup,
  };
}
