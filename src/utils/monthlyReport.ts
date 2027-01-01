import {Capacitor} from '@capacitor/core';
import {Directory, Filesystem} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
import * as XLSX from 'xlsx';
import {
  ItemCategory,
  LedgerEntry,
  PurchaseEntry,
  StoreId,
  StoreProfile,
} from '../types/ledger';
import {getTodayLocalDate} from './format';

export const REPORT_CATEGORIES: ItemCategory[] = ['Grocery', 'Smoke', 'Snacks', 'Tea'];

export interface MonthlyStoreBreakdown {
  storeId: StoreId | 'combined';
  storeName: string;
  purchased: number;
  paid: number;
  remainingDue: number;
  purchaseCount: number;
  paymentCount: number;
}

export interface MonthlyCategoryBreakdown {
  category: ItemCategory;
  amount: number;
  count: number;
  sharePercent: number;
}

export interface MonthlyItemSummary {
  key: string;
  itemName: string;
  stores: string;
  category: string;
  count: number;
  totalAmount: number;
}

export interface MonthlyReportData {
  monthKey: string; // YYYY-MM
  monthLabel: string;
  storeBreakdown: {
    tea: MonthlyStoreBreakdown;
    grocery: MonthlyStoreBreakdown;
    combined: MonthlyStoreBreakdown;
  };
  categoryBreakdown: MonthlyCategoryBreakdown[];
  itemSummary: MonthlyItemSummary[];
  teaEntries: LedgerEntry[];
  groceryEntries: LedgerEntry[];
  groceryItems: PurchaseEntry[];
  cigaretteItems: PurchaseEntry[];
  totalEntryCount: number;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function getCurrentMonthKey(): string {
  return getTodayLocalDate().slice(0, 7);
}

export function formatMonthLabel(monthKey: string): string {
  const match = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!match) return monthKey;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const dt = new Date(year, monthIdx, 1);
  if (Number.isNaN(dt.getTime())) return monthKey;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function stepMonthKey(monthKey: string, delta: -1 | 1): string {
  const match = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!match) return getCurrentMonthKey();
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const dt = new Date(year, monthIdx + delta, 1);
  const nextYear = dt.getFullYear();
  const nextMonth = String(dt.getMonth() + 1).padStart(2, '0');
  return `${nextYear}-${nextMonth}`;
}

export function getAvailableReportMonths(entries: LedgerEntry[]): string[] {
  const set = new Set<string>([getCurrentMonthKey()]);
  for (const entry of entries) {
    if (typeof entry.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry.date)) {
      set.add(entry.date.slice(0, 7));
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function buildMonthlyReport(
  entries: LedgerEntry[],
  stores: Record<StoreId, StoreProfile>,
  monthKey: string,
): MonthlyReportData {
  const prefix = `${monthKey}-`;
  const monthEntries = entries
    .filter((entry) => typeof entry.date === 'string' && entry.date.startsWith(prefix))
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.createdAt - b.createdAt;
    });

  const storeStats: Record<
    StoreId,
    {purchased: number; paid: number; purchaseCount: number; paymentCount: number}
  > = {
    tea: {purchased: 0, paid: 0, purchaseCount: 0, paymentCount: 0},
    grocery: {purchased: 0, paid: 0, purchaseCount: 0, paymentCount: 0},
  };

  const categoryMap: Record<ItemCategory, {amount: number; count: number}> = {
    Grocery: {amount: 0, count: 0},
    Smoke: {amount: 0, count: 0},
    Snacks: {amount: 0, count: 0},
    Tea: {amount: 0, count: 0},
  };

  const itemMap = new Map<
    string,
    {
      itemName: string;
      storeIds: Set<StoreId>;
      categories: Set<ItemCategory>;
      count: number;
      totalAmount: number;
    }
  >();

  const teaEntries: LedgerEntry[] = [];
  const groceryEntries: LedgerEntry[] = [];
  const groceryItems: PurchaseEntry[] = [];
  const cigaretteItems: PurchaseEntry[] = [];

  for (const entry of monthEntries) {
    if (entry.storeId === 'tea') teaEntries.push(entry);
    else groceryEntries.push(entry);

    if (entry.type === 'purchase') {
      storeStats[entry.storeId].purchased += entry.amount;
      storeStats[entry.storeId].purchaseCount += 1;

      if (categoryMap[entry.category]) {
        categoryMap[entry.category].amount += entry.amount;
        categoryMap[entry.category].count += 1;
      }

      if (entry.category === 'Grocery') groceryItems.push(entry);
      if (entry.category === 'Smoke') cigaretteItems.push(entry);

      const cleanItem = entry.itemName.trim() || 'Item';
      const itemKey = cleanItem.toLowerCase();
      const existing = itemMap.get(itemKey);
      if (existing) {
        existing.storeIds.add(entry.storeId);
        existing.categories.add(entry.category);
        existing.count += 1;
        existing.totalAmount += entry.amount;
      } else {
        itemMap.set(itemKey, {
          itemName: cleanItem,
          storeIds: new Set([entry.storeId]),
          categories: new Set([entry.category]),
          count: 1,
          totalAmount: entry.amount,
        });
      }
    } else {
      storeStats[entry.storeId].paid += entry.amount;
      storeStats[entry.storeId].paymentCount += 1;
    }
  }

  const teaPurchased = roundMoney(storeStats.tea.purchased);
  const teaPaid = roundMoney(storeStats.tea.paid);
  const teaDue = Math.max(0, roundMoney(teaPurchased - teaPaid));

  const groceryPurchased = roundMoney(storeStats.grocery.purchased);
  const groceryPaid = roundMoney(storeStats.grocery.paid);
  const groceryDue = Math.max(0, roundMoney(groceryPurchased - groceryPaid));

  const combinedPurchased = roundMoney(teaPurchased + groceryPurchased);
  const combinedPaid = roundMoney(teaPaid + groceryPaid);
  const combinedDue = roundMoney(teaDue + groceryDue);

  const categoryBreakdown: MonthlyCategoryBreakdown[] = REPORT_CATEGORIES.map((category) => {
    const amount = roundMoney(categoryMap[category].amount);
    const count = categoryMap[category].count;
    const sharePercent =
      combinedPurchased > 0 ? Math.round((amount / combinedPurchased) * 1000) / 10 : 0;
    return {category, amount, count, sharePercent};
  });

  const itemSummary: MonthlyItemSummary[] = Array.from(itemMap.entries())
    .map(([key, value]) => {
      const storeLabels: string[] = [];
      if (value.storeIds.has('tea')) storeLabels.push(stores.tea.name);
      if (value.storeIds.has('grocery')) storeLabels.push(stores.grocery.name);

      return {
        key,
        itemName: value.itemName,
        stores: storeLabels.join(', '),
        category: Array.from(value.categories).join(', '),
        count: value.count,
        totalAmount: roundMoney(value.totalAmount),
      };
    })
    .sort((a, b) => {
      if (b.totalAmount !== a.totalAmount) return b.totalAmount - a.totalAmount;
      if (b.count !== a.count) return b.count - a.count;
      return a.itemName.localeCompare(b.itemName);
    });

  return {
    monthKey,
    monthLabel: formatMonthLabel(monthKey),
    storeBreakdown: {
      tea: {
        storeId: 'tea',
        storeName: stores.tea.name,
        purchased: teaPurchased,
        paid: teaPaid,
        remainingDue: teaDue,
        purchaseCount: storeStats.tea.purchaseCount,
        paymentCount: storeStats.tea.paymentCount,
      },
      grocery: {
        storeId: 'grocery',
        storeName: stores.grocery.name,
        purchased: groceryPurchased,
        paid: groceryPaid,
        remainingDue: groceryDue,
        purchaseCount: storeStats.grocery.purchaseCount,
        paymentCount: storeStats.grocery.paymentCount,
      },
      combined: {
        storeId: 'combined',
        storeName: 'Combined Total',
        purchased: combinedPurchased,
        paid: combinedPaid,
        remainingDue: combinedDue,
        purchaseCount: storeStats.tea.purchaseCount + storeStats.grocery.purchaseCount,
        paymentCount: storeStats.tea.paymentCount + storeStats.grocery.paymentCount,
      },
    },
    categoryBreakdown,
    itemSummary,
    teaEntries,
    groceryEntries,
    groceryItems,
    cigaretteItems,
    totalEntryCount: monthEntries.length,
  };
}

function makeStoreSheet(
  entries: LedgerEntry[],
  breakdown: MonthlyStoreBreakdown,
): XLSX.WorkSheet {
  const rows: Array<Array<string | number>> = [
    ['Date', 'Type', 'Item / Note', 'Category', 'Purchased (BDT)', 'Paid (BDT)'],
  ];

  for (const entry of entries) {
    if (entry.type === 'purchase') {
      rows.push([
        entry.date,
        'Expense',
        entry.itemName,
        entry.category,
        roundMoney(entry.amount),
        '',
      ]);
    } else {
      rows.push([
        entry.date,
        'Payment',
        entry.note || 'Due Payment',
        'Payment',
        '',
        roundMoney(entry.amount),
      ]);
    }
  }

  rows.push([]);
  rows.push(['Total', '', `${breakdown.purchaseCount} purchases / ${breakdown.paymentCount} payments`, '', breakdown.purchased, breakdown.paid]);
  rows.push(['Remaining Due (Month Net)', '', '', '', breakdown.remainingDue, '']);

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols'] = [
    {wch: 13},
    {wch: 11},
    {wch: 28},
    {wch: 13},
    {wch: 17},
    {wch: 15},
  ];
  return sheet;
}

function makeCategoryItemsSheet(
  items: PurchaseEntry[],
  stores: Record<StoreId, StoreProfile>,
  totalLabel: string,
): XLSX.WorkSheet {
  const rows: Array<Array<string | number>> = [
    ['Date', 'Store', 'Item Name', 'Amount (BDT)'],
  ];

  let total = 0;
  for (const item of items) {
    total += item.amount;
    rows.push([
      item.date,
      stores[item.storeId]?.name ?? item.storeId,
      item.itemName,
      roundMoney(item.amount),
    ]);
  }

  rows.push([]);
  rows.push(['', '', totalLabel, roundMoney(total)]);

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols'] = [{wch: 13}, {wch: 22}, {wch: 28}, {wch: 16}];
  return sheet;
}

export function buildMonthlyReportWorkbook(
  report: MonthlyReportData,
  stores: Record<StoreId, StoreProfile>,
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const {tea, grocery, combined} = report.storeBreakdown;

  // 1. Summary Tab
  const summaryRows: Array<Array<string | number>> = [
    [`ChaKhata Monthly Report — ${report.monthLabel} (${report.monthKey})`],
    [],
    ['Store Reconciliation'],
    ['Store', 'Purchased (BDT)', 'Paid (BDT)', 'Remaining Due (BDT)', 'Purchases', 'Payments'],
    [tea.storeName, tea.purchased, tea.paid, tea.remainingDue, tea.purchaseCount, tea.paymentCount],
    [
      grocery.storeName,
      grocery.purchased,
      grocery.paid,
      grocery.remainingDue,
      grocery.purchaseCount,
      grocery.paymentCount,
    ],
    [
      combined.storeName,
      combined.purchased,
      combined.paid,
      combined.remainingDue,
      combined.purchaseCount,
      combined.paymentCount,
    ],
    [],
    ['Category Breakdown'],
    ['Category', 'Entries', 'Amount (BDT)', 'Share (%)'],
    ...report.categoryBreakdown.map((cat) => [
      cat.category,
      cat.count,
      cat.amount,
      `${cat.sharePercent}%`,
    ]),
    ['Total Purchases', combined.purchaseCount, combined.purchased, combined.purchased > 0 ? '100%' : '0%'],
  ];
  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  summarySheet['!cols'] = [
    {wch: 24},
    {wch: 18},
    {wch: 15},
    {wch: 21},
    {wch: 12},
    {wch: 12},
  ];
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');

  // 2. Item-Wise Tab
  const itemRows: Array<Array<string | number>> = [
    ['Item Name', 'Store(s)', 'Category', 'Count', 'Total (BDT)'],
    ...report.itemSummary.map((item) => [
      item.itemName,
      item.stores,
      item.category,
      item.count,
      item.totalAmount,
    ]),
    [],
    ['Total', '', '', combined.purchaseCount, combined.purchased],
  ];
  const itemSheet = XLSX.utils.aoa_to_sheet(itemRows);
  itemSheet['!cols'] = [{wch: 28}, {wch: 26}, {wch: 16}, {wch: 10}, {wch: 16}];
  XLSX.utils.book_append_sheet(wb, itemSheet, 'Item-Wise');

  // 3. Tea Store Tab
  XLSX.utils.book_append_sheet(wb, makeStoreSheet(report.teaEntries, tea), 'Tea Store');

  // 4. Grocery Store Tab
  XLSX.utils.book_append_sheet(wb, makeStoreSheet(report.groceryEntries, grocery), 'Grocery Store');

  // 5. Grocery Items Tab
  XLSX.utils.book_append_sheet(
    wb,
    makeCategoryItemsSheet(report.groceryItems, stores, 'Total Grocery Spend'),
    'Grocery Items',
  );

  // 6. Cigarettes Tab
  XLSX.utils.book_append_sheet(
    wb,
    makeCategoryItemsSheet(report.cigaretteItems, stores, 'Total Cigarettes / Smoke Spend'),
    'Cigarettes',
  );

  return wb;
}

export async function exportMonthlyReportXlsx(
  report: MonthlyReportData,
  stores: Record<StoreId, StoreProfile>,
): Promise<{status: 'shared' | 'downloaded' | 'cancelled'; filename: string}> {
  const filename = `chakhata-monthly-report-${report.monthKey}.xlsx`;
  const workbook = buildMonthlyReportWorkbook(report, stores);

  if (Capacitor.isNativePlatform()) {
    try {
      const base64Data = XLSX.write(workbook, {bookType: 'xlsx', type: 'base64'});
      const writeResult = await Filesystem.writeFile({
        path: filename,
        data: base64Data,
        directory: Directory.Cache,
      });
      await Share.share({
        title: `ChaKhata Monthly Report (${report.monthLabel})`,
        text: `ChaKhata Excel report for ${report.monthLabel} (.xlsx)`,
        files: [writeResult.uri],
        dialogTitle: `Export ${report.monthLabel} Report`,
      });
      return {status: 'shared', filename};
    } catch (error) {
      const msg = error instanceof Error ? error.message.toLowerCase() : '';
      if (msg.includes('cancel')) {
        return {status: 'cancelled', filename};
      }
      // Fall through to web blob download if native share failed unexpectedly
    }
  }

  const arrayBuffer = XLSX.write(workbook, {bookType: 'xlsx', type: 'array'}) as ArrayBuffer;
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);

  return {status: 'downloaded', filename};
}
