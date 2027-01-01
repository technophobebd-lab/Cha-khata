import {Capacitor} from '@capacitor/core';
import {Directory, Encoding, Filesystem} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
import {APP_VERSION} from '../config/appRelease';
import {
  CATEGORIES_BY_STORE,
  DEFAULT_PRESETS,
  DEFAULT_STORES,
  ItemCategory,
  LedgerEntry,
  LedgerState,
  PaymentEntry,
  PurchaseEntry,
  QuickPreset,
  StoreId,
  StoreProfile,
} from '../types/ledger';
import {generateId, getTodayLocalDate} from './format';

const VALID_STORES: StoreId[] = ['tea', 'grocery'];
const VALID_CATEGORIES: ItemCategory[] = ['Tea', 'Snacks', 'Smoke', 'Grocery'];

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildJsonBackupPayload(state: LedgerState): string {
  const payload = {
    app: 'ChaKhata',
    version: APP_VERSION,
    exportedAt: new Date().toISOString(),
    stores: state.stores,
    entries: state.entries,
    presets: state.presets,
  };
  return JSON.stringify(payload, null, 2);
}

export function buildCsvLedgerContent(
  stores: Record<StoreId, StoreProfile>,
  entries: LedgerEntry[],
): string {
  const sorted = [...entries].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.createdAt - b.createdAt;
  });

  const running: Record<StoreId, {purchased: number; paid: number}> = {
    tea: {purchased: 0, paid: 0},
    grocery: {purchased: 0, paid: 0},
  };

  const headers = [
    'Date',
    'Store',
    'Type',
    'Item / Note',
    'Category',
    'Purchased (BDT)',
    'Paid (BDT)',
    'Store Remaining Due (BDT)',
    'Total Remaining Due (BDT)',
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];

  for (const entry of sorted) {
    const storeName = stores[entry.storeId]?.name ?? entry.storeId;
    const isPurchase = entry.type === 'purchase';
    if (isPurchase) {
      running[entry.storeId].purchased += entry.amount;
    } else {
      running[entry.storeId].paid += entry.amount;
    }

    const storeRemaining = Math.max(
      0,
      Math.round((running[entry.storeId].purchased - running[entry.storeId].paid) * 100) / 100,
    );
    const totalRemaining =
      Math.max(0, Math.round((running.tea.purchased - running.tea.paid) * 100) / 100) +
      Math.max(0, Math.round((running.grocery.purchased - running.grocery.paid) * 100) / 100);

    const row = [
      entry.date,
      storeName,
      isPurchase ? 'Expense' : 'Payment',
      isPurchase ? entry.itemName : entry.note || 'Due Payment',
      isPurchase ? entry.category : 'Payment',
      isPurchase ? entry.amount.toFixed(2) : '',
      !isPurchase ? entry.amount.toFixed(2) : '',
      storeRemaining.toFixed(2),
      Math.round(totalRemaining * 100) / 100,
    ];

    rows.push(row.map(escapeCsvCell).join(','));
  }

  return `\uFEFF${rows.join('\r\n')}`;
}

export function validateAndNormalizeBackup(rawJson: string):
  | {ok: true; state: LedgerState; restoredCount: number}
  | {ok: false; error: string} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {ok: false, error: 'Could not read backup JSON file.'};
  }

  if (!isRecord(parsed) || !Array.isArray(parsed.entries)) {
    return {ok: false, error: 'Invalid backup file format. Missing entries list.'};
  }

  const normalizedEntries: LedgerEntry[] = [];

  for (let idx = 0; idx < parsed.entries.length; idx += 1) {
    const raw = parsed.entries[idx];
    if (!isRecord(raw)) {
      return {ok: false, error: `Invalid entry at row ${idx + 1}.`};
    }

    const storeId = raw.storeId;
    if (storeId !== 'tea' && storeId !== 'grocery') {
      return {ok: false, error: `Unsupported store ID at row ${idx + 1}.`};
    }

    const type = raw.type;
    if (type !== 'purchase' && type !== 'payment') {
      return {ok: false, error: `Unsupported entry type at row ${idx + 1}.`};
    }

    const amount = Number(raw.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return {ok: false, error: `Invalid amount at row ${idx + 1}.`};
    }

    const dateStr =
      typeof raw.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)
        ? raw.date
        : getTodayLocalDate();

    const createdAt =
      typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt)
        ? raw.createdAt
        : Date.now() - idx;

    const id =
      typeof raw.id === 'string' && raw.id.trim().length > 0
        ? raw.id.trim()
        : generateId(type === 'purchase' ? 'pur' : 'pay');

    if (type === 'purchase') {
      const itemName =
        typeof raw.itemName === 'string' && raw.itemName.trim().length > 0
          ? raw.itemName.trim()
          : 'Item';
      const rawCat = raw.category;
      const category: ItemCategory =
        typeof rawCat === 'string' && VALID_CATEGORIES.includes(rawCat as ItemCategory)
          ? (rawCat as ItemCategory)
          : CATEGORIES_BY_STORE[storeId][0];

      const purchase: PurchaseEntry = {
        id,
        type: 'purchase',
        storeId,
        date: dateStr,
        itemName,
        category,
        amount: Math.round(amount * 100) / 100,
        createdAt,
      };
      normalizedEntries.push(purchase);
    } else {
      const note = typeof raw.note === 'string' ? raw.note.trim() : '';
      const payment: PaymentEntry = {
        id,
        type: 'payment',
        storeId,
        date: dateStr,
        amount: Math.round(amount * 100) / 100,
        note,
        createdAt,
      };
      normalizedEntries.push(payment);
    }
  }

  const rawStores = isRecord(parsed.stores) ? parsed.stores : {};
  const rawTea = isRecord(rawStores.tea) ? rawStores.tea : {};
  const rawGrocery = isRecord(rawStores.grocery) ? rawStores.grocery : {};

  const stores: Record<StoreId, StoreProfile> = {
    tea: {
      id: 'tea',
      name:
        typeof rawTea.name === 'string' && rawTea.name.trim().length > 0
          ? rawTea.name.trim()
          : DEFAULT_STORES.tea.name,
      ...(typeof rawTea.shortName === 'string' && rawTea.shortName.trim().length > 0
        ? {shortName: rawTea.shortName.trim()}
        : {}),
    },
    grocery: {
      id: 'grocery',
      name:
        typeof rawGrocery.name === 'string' && rawGrocery.name.trim().length > 0
          ? rawGrocery.name.trim()
          : DEFAULT_STORES.grocery.name,
      ...(typeof rawGrocery.shortName === 'string' && rawGrocery.shortName.trim().length > 0
        ? {shortName: rawGrocery.shortName.trim()}
        : {}),
    },
  };

  let presets: QuickPreset[] = DEFAULT_PRESETS;
  if (Array.isArray(parsed.presets)) {
    const validPresets: QuickPreset[] = [];
    for (const item of parsed.presets) {
      if (!isRecord(item)) continue;
      const sid = item.storeId;
      const label = typeof item.label === 'string' ? item.label.trim() : '';
      const defaultAmount = Number(item.defaultAmount);
      if (
        !VALID_STORES.includes(sid as StoreId) ||
        !label ||
        !Number.isFinite(defaultAmount) ||
        defaultAmount <= 0
      ) {
        continue;
      }
      const cat =
        typeof item.category === 'string' && VALID_CATEGORIES.includes(item.category as ItemCategory)
          ? (item.category as ItemCategory)
          : CATEGORIES_BY_STORE[sid as StoreId][0];
      validPresets.push({
        id:
          typeof item.id === 'string' && item.id.trim().length > 0
            ? item.id.trim()
            : generateId('pre'),
        storeId: sid as StoreId,
        label,
        category: cat,
        defaultAmount: Math.round(defaultAmount * 100) / 100,
        askPriceOnTap: Boolean(item.askPriceOnTap),
      });
    }
    if (validPresets.length > 0) {
      presets = validPresets;
    }
  }

  return {
    ok: true,
    state: {
      version: 1,
      stores,
      entries: normalizedEntries,
      presets,
    },
    restoredCount: normalizedEntries.length,
  };
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], {type: mimeType});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function downloadSafetySnapshot(
  state: LedgerState,
  reason: 'pre-clear' | 'pre-reset',
): Promise<string> {
  const today = getTodayLocalDate();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `chakhata-safety-${reason}-${today}-${stamp}.json`;
  const content = buildJsonBackupPayload(state);
  try {
    if (Capacitor.isNativePlatform()) {
      await Filesystem.writeFile({
        path: filename,
        data: content,
        directory: Directory.Documents,
        encoding: Encoding.UTF8,
      });
      return filename;
    }
  } catch {
    // Fall back to standard browser download if Documents write is unavailable
  }
  downloadTextFile(filename, content, 'application/json');
  return filename;
}

export async function shareBackupFile(options: {
  filename: string;
  content: string;
  mimeType: string;
  title: string;
  text: string;
}): Promise<{status: 'shared' | 'downloaded' | 'cancelled'}> {
  if (Capacitor.isNativePlatform()) {
    try {
      const writeResult = await Filesystem.writeFile({
        path: options.filename,
        data: options.content,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      await Share.share({
        title: options.title,
        text: options.text,
        files: [writeResult.uri],
        dialogTitle: options.title,
      });
      return {status: 'shared'};
    } catch (error) {
      const msg = error instanceof Error ? error.message.toLowerCase() : '';
      if (msg.includes('cancel')) {
        return {status: 'cancelled'};
      }
      // Fall through to browser download if native share failed unexpectedly
    }
  }

  if (typeof navigator !== 'undefined' && typeof File !== 'undefined' && navigator.share) {
    try {
      const file = new File([options.content], options.filename, {type: options.mimeType});
      if (!navigator.canShare || navigator.canShare({files: [file]})) {
        await navigator.share({
          title: options.title,
          text: options.text,
          files: [file],
        });
        return {status: 'shared'};
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return {status: 'cancelled'};
      }
      // Fall back to direct file download
    }
  }

  downloadTextFile(options.filename, options.content, options.mimeType);
  return {status: 'downloaded'};
}

export async function shareExternalLink(options: {
  title: string;
  text: string;
  url: string;
}): Promise<'shared' | 'copied' | 'cancelled'> {
  if (Capacitor.isNativePlatform()) {
    try {
      await Share.share({
        title: options.title,
        text: options.text,
        url: options.url,
        dialogTitle: options.title,
      });
      return 'shared';
    } catch (error) {
      const msg = error instanceof Error ? error.message.toLowerCase() : '';
      if (msg.includes('cancel')) return 'cancelled';
    }
  }

  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({
        title: options.title,
        text: options.text,
        url: options.url,
      });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    const combined = options.text ? `${options.text}\n\n${options.url}` : options.url;
    await navigator.clipboard.writeText(combined);
    return 'copied';
  }

  return 'cancelled';
}
