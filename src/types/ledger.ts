export type StoreId = 'tea' | 'grocery';

export type StoreFilter = 'all' | StoreId;

export type EntryTypeFilter = 'all' | 'purchase' | 'payment';

export type ItemCategory = 'Tea' | 'Snacks' | 'Smoke' | 'Grocery';

export interface StoreProfile {
  id: StoreId;
  name: string;
  shortName?: string;
}

export interface PurchaseEntry {
  id: string;
  type: 'purchase';
  storeId: StoreId;
  date: string; // YYYY-MM-DD
  itemName: string;
  category: ItemCategory;
  amount: number;
  createdAt: number;
}

export interface PaymentEntry {
  id: string;
  type: 'payment';
  storeId: StoreId;
  date: string; // YYYY-MM-DD
  amount: number;
  note: string;
  createdAt: number;
}

export type LedgerEntry = PurchaseEntry | PaymentEntry;

export interface QuickPreset {
  id: string;
  storeId: StoreId;
  label: string;
  category: ItemCategory;
  defaultAmount: number;
  askPriceOnTap?: boolean;
}

export interface DeletedLedgerItem {
  entry: LedgerEntry;
  deletedAt: number;
}

export interface StoreSummary {
  storeId: StoreId;
  storeName: string;
  totalPurchased: number;
  totalPaid: number;
  netBalance: number; // positive = due owed, negative = advance paid
  remainingDue: number;
  advanceCredit: number;
  purchaseCount: number;
  paymentCount: number;
}

export interface LedgerState {
  version: number;
  stores: Record<StoreId, StoreProfile>;
  entries: LedgerEntry[];
  presets: QuickPreset[];
}

export const DEFAULT_STORES: Record<StoreId, StoreProfile> = {
  tea: {id: 'tea', name: 'Tea Store'},
  grocery: {id: 'grocery', name: 'Grocery Store'},
};

export const DEFAULT_PRESETS: QuickPreset[] = [
  {id: 'preset-milk-tea', storeId: 'tea', label: 'Milk Tea', category: 'Tea', defaultAmount: 15, askPriceOnTap: false},
  {id: 'preset-black-tea', storeId: 'tea', label: 'Black Tea', category: 'Tea', defaultAmount: 10, askPriceOnTap: false},
  {id: 'preset-singara', storeId: 'tea', label: 'Singara', category: 'Snacks', defaultAmount: 15, askPriceOnTap: false},
  {id: 'preset-biscuit', storeId: 'tea', label: 'Biscuit', category: 'Snacks', defaultAmount: 10, askPriceOnTap: false},
  {id: 'preset-chips', storeId: 'tea', label: 'Chips', category: 'Snacks', defaultAmount: 20, askPriceOnTap: false},
  {id: 'preset-smoke', storeId: 'tea', label: 'Smoke', category: 'Smoke', defaultAmount: 18, askPriceOnTap: false},
  {id: 'preset-bread', storeId: 'grocery', label: 'Bread', category: 'Grocery', defaultAmount: 45, askPriceOnTap: false},
  {id: 'preset-eggs', storeId: 'grocery', label: 'Eggs (4 pcs)', category: 'Grocery', defaultAmount: 55, askPriceOnTap: false},
  {id: 'preset-milk', storeId: 'grocery', label: 'Milk (500ml)', category: 'Grocery', defaultAmount: 50, askPriceOnTap: false},
  {id: 'preset-water', storeId: 'grocery', label: 'Water', category: 'Grocery', defaultAmount: 20, askPriceOnTap: false},
  {id: 'preset-noodles', storeId: 'grocery', label: 'Noodles', category: 'Grocery', defaultAmount: 30, askPriceOnTap: false},
  {id: 'preset-oil', storeId: 'grocery', label: 'Cooking Oil', category: 'Grocery', defaultAmount: 180, askPriceOnTap: false},
];

export const CATEGORIES_BY_STORE: Record<StoreId, ItemCategory[]> = {
  tea: ['Tea', 'Snacks', 'Smoke'],
  grocery: ['Grocery', 'Snacks'],
};

export function getStoreDisplayName(store: StoreProfile, preferShort = false): string {
  if (preferShort && store.shortName && store.shortName.trim().length > 0) {
    return store.shortName.trim();
  }
  return store.name;
}
