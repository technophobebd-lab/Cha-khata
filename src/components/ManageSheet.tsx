import React, {useEffect, useRef, useState} from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FolderUp,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  APP_VERSION,
  GITHUB_OWNER,
  GITHUB_REPO,
  RELEASE_PAGE_URL,
  buildVersionedApkName,
  compareVersions,
} from '../config/appRelease';
import {AppUpdateState} from '../hooks/useAppUpdater';
import {
  CATEGORIES_BY_STORE,
  DeletedLedgerItem,
  ItemCategory,
  QuickPreset,
  StoreFilter,
  StoreId,
  StoreProfile,
  getStoreDisplayName,
} from '../types/ledger';
import {shareExternalLink} from '../utils/backupExport';
import {formatDateHeading, formatTaka} from '../utils/format';

const LOGO_SRC = './icon.svg';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const scrollFocusedIntoView = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => {
  const el = e.currentTarget;
  window.setTimeout(() => {
    el.scrollIntoView({block: 'center', behavior: 'smooth'});
  }, 120);
};

function formatLastBackupLabel(timestamp: number | null): string {
  if (!timestamp) return 'Last backup: Not yet saved';
  const diffMs = Math.max(0, Date.now() - timestamp);
  const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));
  if (diffDays === 0) return 'Last backup: Today';
  if (diffDays === 1) return 'Last backup: 1 day ago';
  return `Last backup: ${diffDays} days ago`;
}

function getDaysRemaining(deletedAt: number): number {
  const leftMs = Math.max(0, deletedAt + SEVEN_DAYS_MS - Date.now());
  return Math.max(1, Math.ceil(leftMs / (24 * 60 * 60 * 1000)));
}

function formatLastCheckedLabel(timestamp: number | null, fromCache: boolean): string | null {
  if (!timestamp) return null;
  const mins = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  const when =
    mins < 1
      ? 'just now'
      : mins < 60
        ? `${mins}m ago`
        : `${Math.floor(mins / 60)}h ago`;
  return fromCache ? `Checked ${when} (6h cache)` : `Checked ${when}`;
}

interface ManageSheetProps {
  isOpen: boolean;
  appVersion: string;
  stores: Record<StoreId, StoreProfile>;
  presets: QuickPreset[];
  deletedEntries: DeletedLedgerItem[];
  lastBackupAt: number | null;
  updateState: AppUpdateState;
  onCheckForUpdates: () => void;
  onClose: () => void;
  onUpdateStoreProfile: (storeId: StoreId, updates: {name?: string; shortName?: string}) => void;
  onAddPreset: (input: {
    storeId: StoreId;
    label: string;
    category: ItemCategory;
    defaultAmount: number;
    askPriceOnTap?: boolean;
  }) => void;
  onUpdatePreset: (
    id: string,
    updates: {
      storeId: StoreId;
      label: string;
      category: ItemCategory;
      defaultAmount: number;
      askPriceOnTap: boolean;
    },
  ) => void;
  onDeletePreset: (id: string) => void;
  onRestoreDeletedEntry: (entryId: string) => void;
  onPermanentlyDeleteTrash: (entryId: string) => void;
  onRestorePresets: () => Promise<void>;
  onResetAllEntries: () => Promise<void>;
  onShareToDrive: (format: 'json' | 'csv') => Promise<void>;
  onImportBackup: (rawJson: string) => {ok: boolean; error?: string};
  onOpenMonthlyReport: () => void;
  onNotify: (message: string) => void;
}

export const ManageSheet: React.FC<ManageSheetProps> = ({
  isOpen,
  appVersion,
  stores,
  presets,
  deletedEntries,
  lastBackupAt,
  updateState,
  onCheckForUpdates,
  onClose,
  onUpdateStoreProfile,
  onAddPreset,
  onUpdatePreset,
  onDeletePreset,
  onRestoreDeletedEntry,
  onPermanentlyDeleteTrash,
  onRestorePresets,
  onResetAllEntries,
  onShareToDrive,
  onImportBackup,
  onOpenMonthlyReport,
  onNotify,
}) => {
  const [teaName, setTeaName] = useState(stores.tea.name);
  const [teaShortName, setTeaShortName] = useState(stores.tea.shortName ?? '');
  const [groceryName, setGroceryName] = useState(stores.grocery.name);
  const [groceryShortName, setGroceryShortName] = useState(stores.grocery.shortName ?? '');

  const [newStoreId, setNewStoreId] = useState<StoreId>('tea');
  const [newLabel, setNewLabel] = useState('');
  const [newCategory, setNewCategory] = useState<ItemCategory>('Tea');
  const [newPrice, setNewPrice] = useState('');
  const [newAskPrice, setNewAskPrice] = useState(false);
  const [presetError, setPresetError] = useState('');

  const [presetFilter, setPresetFilter] = useState<StoreFilter>('all');
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [editStoreId, setEditStoreId] = useState<StoreId>('tea');
  const [editLabel, setEditLabel] = useState('');
  const [editCategory, setEditCategory] = useState<ItemCategory>('Tea');
  const [editPrice, setEditPrice] = useState('');
  const [editAskPrice, setEditAskPrice] = useState(false);
  const [editPresetError, setEditPresetError] = useState('');

  const [backupError, setBackupError] = useState('');
  const [sharingFormat, setSharingFormat] = useState<'json' | 'csv' | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const [dangerOpen, setDangerOpen] = useState(false);
  const [dangerAction, setDangerAction] = useState<'reset-presets' | 'clear-entries' | null>(null);
  const [confirmPhrase, setConfirmPhrase] = useState('');
  const [dangerBusy, setDangerBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTeaName(stores.tea.name);
    setTeaShortName(stores.tea.shortName ?? '');
    setGroceryName(stores.grocery.name);
    setGroceryShortName(stores.grocery.shortName ?? '');
    setPresetError('');
    setEditingPresetId(null);
    setEditPresetError('');
    setBackupError('');
    setCopiedUrl(false);
    setSharingFormat(null);
    setDangerOpen(false);
    setDangerAction(null);
    setConfirmPhrase('');
    setDangerBusy(false);
  }, [isOpen, stores]);

  if (!isOpen) return null;

  const teaShortLabel = getStoreDisplayName(stores.tea, true);
  const groceryShortLabel = getStoreDisplayName(stores.grocery, true);

  const filteredPresets =
    presetFilter === 'all' ? presets : presets.filter((p) => p.storeId === presetFilter);

  const handleStoreChange = (sid: StoreId) => {
    setNewStoreId(sid);
    setNewCategory(CATEGORIES_BY_STORE[sid][0]);
  };

  const handleAddPresetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(newPrice);
    if (!newLabel.trim()) {
      setPresetError('Enter a preset item name.');
      return;
    }
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setPresetError('Enter a valid price in ৳.');
      return;
    }
    onAddPreset({
      storeId: newStoreId,
      label: newLabel.trim(),
      category: newCategory,
      defaultAmount: numeric,
      askPriceOnTap: newAskPrice,
    });
    setNewLabel('');
    setNewPrice('');
    setNewAskPrice(false);
    setPresetError('');
  };

  const startEditingPreset = (preset: QuickPreset) => {
    setEditingPresetId(preset.id);
    setEditStoreId(preset.storeId);
    setEditLabel(preset.label);
    setEditCategory(preset.category);
    setEditPrice(String(preset.defaultAmount));
    setEditAskPrice(Boolean(preset.askPriceOnTap));
    setEditPresetError('');
  };

  const saveEditingPreset = (id: string) => {
    const numeric = parseFloat(editPrice);
    if (!editLabel.trim()) {
      setEditPresetError('Enter an item name.');
      return;
    }
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setEditPresetError('Enter a valid ৳ price.');
      return;
    }
    onUpdatePreset(id, {
      storeId: editStoreId,
      label: editLabel.trim(),
      category: editCategory,
      defaultAmount: numeric,
      askPriceOnTap: editAskPrice,
    });
    setEditingPresetId(null);
    setEditPresetError('');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = onImportBackup(text);
      if (!result.ok) {
        setBackupError(result.error || 'Could not import backup.');
      } else {
        setBackupError('');
      }
    } catch {
      setBackupError('Failed to read file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDriveShare = async (format: 'json' | 'csv') => {
    setSharingFormat(format);
    setBackupError('');
    try {
      await onShareToDrive(format);
    } catch {
      setBackupError(`Could not open share sheet for ${format.toUpperCase()} export.`);
    } finally {
      setSharingFormat(null);
    }
  };

  const requiredKeyword = dangerAction === 'clear-entries' ? 'CLEAR' : 'RESET';
  const phraseMatches = confirmPhrase.trim() === requiredKeyword;

  const handleConfirmDangerAction = async () => {
    if (!dangerAction || !phraseMatches || dangerBusy) return;
    setDangerBusy(true);
    try {
      if (dangerAction === 'clear-entries') {
        await onResetAllEntries();
        setDangerAction(null);
        setConfirmPhrase('');
        onClose();
      } else {
        await onRestorePresets();
        setDangerAction(null);
        setConfirmPhrase('');
      }
    } finally {
      setDangerBusy(false);
    }
  };

  const resolvedApkOrReleaseUrl = updateState.downloadUrl || RELEASE_PAGE_URL;
  const resolvedApkLabel =
    updateState.latestAssetName || buildVersionedApkName(updateState.latestVersion || appVersion);
  const isAheadOfGitHubRelease =
    Boolean(updateState.latestVersion) &&
    compareVersions(updateState.latestVersion as string, appVersion) < 0;

  const handleCopyApkLink = async () => {
    try {
      await navigator.clipboard.writeText(resolvedApkOrReleaseUrl);
      setCopiedUrl(true);
      onNotify(
        resolvedApkOrReleaseUrl.endsWith('.apk')
          ? `Copied ${resolvedApkLabel} link`
          : 'Copied latest release page link',
      );
      window.setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      setCopiedUrl(false);
    }
  };

  const handleShareApkLink = async () => {
    const shareMessage = [
      `Hey! I built a lightweight Android app called *ChaKhata* (v${APP_VERSION}) to track daily tea stall & grocery store expenses and dues without any hassle ☕📒`,
      '',
      '*What it does:*',
      '• *1-Tap Quick Items:* Log your daily items in a single tap',
      '• *Built-in Calculator:* Add up multiple items right inside the expense screen',
      '• *Live Due Tracker:* Automatically updates your remaining due whenever you make a payment',
      '• *Safe Backup:* Save your ledger directly to Google Drive (JSON or Google Sheets CSV) and restore anytime',
      '• *Offline & Fast:* Works 100% offline with built-in update checks for future versions',
      '',
      '_(If Android asks, just tap "Install anyway" / allow installs from your browser, and you\'re good to go!)_',
    ].join('\n');

    const result = await shareExternalLink({
      title: `ChaKhata v${APP_VERSION}`,
      text: shareMessage,
      url: resolvedApkOrReleaseUrl,
    });
    if (result === 'copied') {
      onNotify('Share message & APK link copied');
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
        aria-labelledby="manage-sheet-title"
        className="flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[#E6DDD0] bg-[#FFFEFB] shadow-xl sm:max-w-lg sm:rounded-2xl"
      >
        <div className="shrink-0 px-5 pt-4 pb-3 sm:px-6 sm:pt-6">
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E6DDD0] sm:hidden" />

          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]">
                {!imgFailed ? (
                  <img
                    src={LOGO_SRC}
                    alt="ChaKhata tea cup icon"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="font-mono text-sm font-bold text-[#A14A1A]">৳</span>
                )}
              </div>
              <div>
                <h2 id="manage-sheet-title" className="font-display text-lg font-semibold text-[#1F1915]">
                  Stores &amp; Quick Presets
                </h2>
                <p className="text-xs text-[#6E6256]">ChaKhata · Version {appVersion}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#6E6256] hover:bg-[#EFE9DE]"
              aria-label="Close settings"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 pt-2 pb-[max(16px,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
          {/* Rename Stores + Short Display Names */}
          <section>
            <h3 className="text-xs font-semibold text-[#6E6256]">Store Names</h3>
            <div className="mt-2 space-y-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label htmlFor="tea-store-name" className="block text-[11px] text-[#6E6256]">
                    Tea Stall Name
                  </label>
                  <input
                    id="tea-store-name"
                    type="text"
                    value={teaName}
                    onFocus={scrollFocusedIntoView}
                    onChange={(e) => setTeaName(e.target.value)}
                    onBlur={() => onUpdateStoreProfile('tea', {name: teaName})}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/50 px-3 py-2 text-sm text-[#1F1915] focus:border-[#A14A1A] focus:bg-[#FFFEFB] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="tea-short-name" className="block text-[11px] text-[#6E6256]">
                    Short Display Name (Tabs)
                  </label>
                  <input
                    id="tea-short-name"
                    type="text"
                    value={teaShortName}
                    placeholder="e.g., Polash Kaka"
                    onFocus={scrollFocusedIntoView}
                    onChange={(e) => setTeaShortName(e.target.value)}
                    onBlur={() => onUpdateStoreProfile('tea', {shortName: teaShortName})}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/50 px-3 py-2 text-sm text-[#1F1915] placeholder:text-[#6E6256]/60 focus:border-[#A14A1A] focus:bg-[#FFFEFB] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label htmlFor="grocery-store-name" className="block text-[11px] text-[#6E6256]">
                    Grocery Shop Name
                  </label>
                  <input
                    id="grocery-store-name"
                    type="text"
                    value={groceryName}
                    onFocus={scrollFocusedIntoView}
                    onChange={(e) => setGroceryName(e.target.value)}
                    onBlur={() => onUpdateStoreProfile('grocery', {name: groceryName})}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/50 px-3 py-2 text-sm text-[#1F1915] focus:border-[#A14A1A] focus:bg-[#FFFEFB] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="grocery-short-name" className="block text-[11px] text-[#6E6256]">
                    Short Display Name (Tabs)
                  </label>
                  <input
                    id="grocery-short-name"
                    type="text"
                    value={groceryShortName}
                    placeholder="e.g., Rahim Store"
                    onFocus={scrollFocusedIntoView}
                    onChange={(e) => setGroceryShortName(e.target.value)}
                    onBlur={() => onUpdateStoreProfile('grocery', {shortName: groceryShortName})}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/50 px-3 py-2 text-sm text-[#1F1915] placeholder:text-[#6E6256]/60 focus:border-[#A14A1A] focus:bg-[#FFFEFB] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Add & Edit Quick-Tap Presets */}
          <section className="border-t border-[#E6DDD0] pt-5">
            <h3 className="text-xs font-semibold text-[#6E6256]">Add Quick-Tap Item</h3>

            <form onSubmit={handleAddPresetSubmit} className="mt-2.5 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                {(['tea', 'grocery'] as StoreId[]).map((sid) => (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => handleStoreChange(sid)}
                    className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold truncate ${
                      newStoreId === sid
                        ? 'border-[#A14A1A] bg-[#A14A1A]/10 text-[#A14A1A]'
                        : 'border-[#E6DDD0] bg-[#F7F3EC]/60 text-[#6E6256]'
                    }`}
                  >
                    {getStoreDisplayName(stores[sid], true)}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={newLabel}
                  onFocus={scrollFocusedIntoView}
                  onChange={(e) => {
                    setNewLabel(e.target.value);
                    if (presetError) setPresetError('');
                  }}
                  placeholder="Item name"
                  className="min-h-[44px] rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/50 px-3 text-sm text-[#1F1915] focus:border-[#A14A1A] focus:bg-[#FFFEFB] focus:outline-none sm:col-span-1"
                />
                <select
                  value={newCategory}
                  onFocus={scrollFocusedIntoView}
                  onChange={(e) => setNewCategory(e.target.value as ItemCategory)}
                  className="min-h-[44px] rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/50 px-3 text-sm text-[#1F1915] focus:border-[#A14A1A] focus:bg-[#FFFEFB] focus:outline-none"
                >
                  {CATEGORIES_BY_STORE[newStoreId].map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    value={newPrice}
                    onFocus={scrollFocusedIntoView}
                    onChange={(e) => {
                      setNewPrice(e.target.value);
                      if (presetError) setPresetError('');
                    }}
                    placeholder="৳ Price"
                    className="min-h-[44px] w-full rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/50 px-3 font-mono text-sm text-[#1F1915] focus:border-[#A14A1A] focus:bg-[#FFFEFB] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-[#A14A1A] text-white hover:bg-[#873B12]"
                    aria-label="Add preset"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/45 px-3 py-2 text-xs text-[#1F1915]">
                <input
                  type="checkbox"
                  checked={newAskPrice}
                  onChange={(e) => setNewAskPrice(e.target.checked)}
                  className="h-4 w-4 accent-[#A14A1A]"
                />
                <span>Ask price on tap (for variable-price items like eggs, rice)</span>
              </label>

              {presetError && <p className="text-xs text-[#991B1B]">{presetError}</p>}
            </form>

            {/* Store Filter Pills for Presets List */}
            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#6E6256]">
                Saved Presets ({filteredPresets.length})
              </span>
              <div
                role="group"
                aria-label="Filter saved presets by store"
                className="flex items-center gap-1 rounded-xl border border-[#E6DDD0] bg-[#F7F3EC] p-1"
              >
                {(['all', 'tea', 'grocery'] as StoreFilter[]).map((sid) => (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => {
                      setPresetFilter(sid);
                      setEditingPresetId(null);
                    }}
                    className={`min-h-[32px] max-w-[110px] truncate rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
                      presetFilter === sid
                        ? 'bg-[#FFFEFB] text-[#1F1915] shadow-xs'
                        : 'text-[#6E6256] hover:text-[#1F1915]'
                    }`}
                  >
                    {sid === 'all' ? 'All' : sid === 'tea' ? teaShortLabel : groceryShortLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Current Presets List with Inline Edit */}
            <ul className="mt-2.5 max-h-64 divide-y divide-[#E6DDD0] overflow-y-auto rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/45 px-3">
              {filteredPresets.length === 0 ? (
                <li className="py-4 text-center text-xs text-[#6E6256]">
                  No quick-tap presets in this filter.
                </li>
              ) : (
                filteredPresets.map((preset) => {
                  const isEditing = editingPresetId === preset.id;
                  if (isEditing) {
                    return (
                      <li key={preset.id} className="space-y-2 py-3">
                        <div className="grid grid-cols-2 gap-1.5">
                          {(['tea', 'grocery'] as StoreId[]).map((sid) => (
                            <button
                              key={sid}
                              type="button"
                              onClick={() => {
                                setEditStoreId(sid);
                                if (!CATEGORIES_BY_STORE[sid].includes(editCategory)) {
                                  setEditCategory(CATEGORIES_BY_STORE[sid][0]);
                                }
                              }}
                              className={`min-h-[36px] truncate rounded-lg border px-2 text-[11px] font-semibold ${
                                editStoreId === sid
                                  ? 'border-[#A14A1A] bg-[#A14A1A]/10 text-[#A14A1A]'
                                  : 'border-[#E6DDD0] bg-[#FFFEFB] text-[#6E6256]'
                              }`}
                            >
                              {getStoreDisplayName(stores[sid], true)}
                            </button>
                          ))}
                        </div>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                          <input
                            type="text"
                            value={editLabel}
                            onFocus={scrollFocusedIntoView}
                            onChange={(e) => {
                              setEditLabel(e.target.value);
                              if (editPresetError) setEditPresetError('');
                            }}
                            placeholder="Item name"
                            className="min-h-[40px] rounded-lg border border-[#E6DDD0] bg-[#FFFEFB] px-2.5 text-xs text-[#1F1915] focus:border-[#A14A1A] focus:outline-none"
                          />
                          <select
                            value={editCategory}
                            onFocus={scrollFocusedIntoView}
                            onChange={(e) => setEditCategory(e.target.value as ItemCategory)}
                            className="min-h-[40px] rounded-lg border border-[#E6DDD0] bg-[#FFFEFB] px-2 text-xs text-[#1F1915] focus:border-[#A14A1A] focus:outline-none"
                          >
                            {CATEGORIES_BY_STORE[editStoreId].map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="any"
                            min="0"
                            value={editPrice}
                            onFocus={scrollFocusedIntoView}
                            onChange={(e) => {
                              setEditPrice(e.target.value);
                              if (editPresetError) setEditPresetError('');
                            }}
                            placeholder="৳ Price"
                            className="min-h-[40px] rounded-lg border border-[#E6DDD0] bg-[#FFFEFB] px-2.5 font-mono text-xs text-[#1F1915] focus:border-[#A14A1A] focus:outline-none"
                          />
                        </div>
                        <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-[11px] text-[#1F1915]">
                          <input
                            type="checkbox"
                            checked={editAskPrice}
                            onChange={(e) => setEditAskPrice(e.target.checked)}
                            className="h-3.5 w-3.5 accent-[#A14A1A]"
                          />
                          <span>Ask price on tap</span>
                        </label>
                        {editPresetError && (
                          <p className="text-[11px] text-[#991B1B]">{editPresetError}</p>
                        )}
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPresetId(null);
                              setEditPresetError('');
                            }}
                            className="min-h-[36px] rounded-lg border border-[#E6DDD0] bg-[#FFFEFB] px-3 text-xs font-semibold text-[#6E6256]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEditingPreset(preset.id)}
                            className="min-h-[36px] rounded-lg bg-[#A14A1A] px-3 text-xs font-semibold text-white hover:bg-[#873B12]"
                          >
                            Save
                          </button>
                        </div>
                      </li>
                    );
                  }

                  return (
                    <li key={preset.id} className="flex items-center justify-between gap-2 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-xs font-semibold leading-snug text-[#1F1915]">
                          {preset.label}
                        </p>
                        <p className="text-[11px] text-[#6E6256]">
                          {getStoreDisplayName(stores[preset.storeId], true)} · {preset.category} ·{' '}
                          <span className="font-mono">{formatTaka(preset.defaultAmount)}</span>
                          {preset.askPriceOnTap ? ' · Ask price' : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditingPreset(preset)}
                          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#6E6256] hover:bg-[#EFE9DE] hover:text-[#1F1915]"
                          aria-label={`Edit ${preset.label}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePreset(preset.id)}
                          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#6E6256] hover:bg-[#991B1B]/10 hover:text-[#991B1B]"
                          aria-label={`Remove ${preset.label}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })
              )}
            </ul>
          </section>

          {/* Transfer Data Between Phones (Drive-First Backup & Restore) */}
          <section className="border-t border-[#E6DDD0] pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#6E6256]">
                Transfer Data Between Phones
              </h3>
              <span className="text-[11px] text-[#6E6256]">
                {formatLastBackupLabel(lastBackupAt)}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#6E6256]">
              Save a lossless <span className="font-mono text-[#1F1915]">.json</span> backup or a
              Google Sheet (<span className="font-mono text-[#1F1915]">.csv</span>) directly to
              Google Drive, or restore a saved <span className="font-mono text-[#1F1915]">.json</span>{' '}
              file.
            </p>

            <div className="mt-3 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={sharingFormat !== null}
                  onClick={() => handleDriveShare('json')}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#A14A1A]/30 bg-[#A14A1A]/8 px-3 text-xs font-semibold text-[#A14A1A] hover:bg-[#A14A1A]/15 disabled:opacity-60 whitespace-nowrap"
                >
                  <FolderUp className="h-4 w-4 shrink-0" />
                  <span>{sharingFormat === 'json' ? 'Opening...' : 'Save JSON to Drive'}</span>
                </button>
                <button
                  type="button"
                  disabled={sharingFormat !== null}
                  onClick={() => handleDriveShare('csv')}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#166534]/30 bg-[#166534]/8 px-3 text-xs font-semibold text-[#166534] hover:bg-[#166534]/15 disabled:opacity-60 whitespace-nowrap"
                >
                  <FolderUp className="h-4 w-4 shrink-0" />
                  <span>{sharingFormat === 'csv' ? 'Opening...' : 'Save CSV to Drive'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] px-3 text-xs font-semibold text-[#1F1915] hover:bg-[#EFE9DE] whitespace-nowrap"
              >
                <Upload className="h-4 w-4 shrink-0 text-[#166534]" />
                <span>Restore Backup (.json)</span>
              </button>

              <button
                type="button"
                onClick={onOpenMonthlyReport}
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/80 px-3 text-xs font-semibold text-[#1F1915] hover:bg-[#EFE9DE] whitespace-nowrap"
              >
                <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#A14A1A]" />
                <span>Monthly Report &amp; Excel (.xlsx)</span>
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
            {backupError && <p className="mt-2 text-xs text-[#991B1B]">{backupError}</p>}
          </section>

          {/* Downloadable APK, GitHub Releases Update Checker & Second Phone */}
          <section className="rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/70 p-3.5 text-xs text-[#6E6256]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <Smartphone className="h-4 w-4 shrink-0 text-[#A14A1A]" />
                <p className="truncate font-semibold text-[#1F1915]">
                  Downloadable APK &amp; Second Phone
                </p>
              </div>
              <span className="shrink-0 font-mono text-[11px] font-semibold text-[#1F1915] tabular-nums whitespace-nowrap">
                Running v{appVersion}
              </span>
            </div>

            <p className="mt-1.5 truncate text-[11px] leading-relaxed text-[#6E6256]">
              {updateState.latestVersion
                ? `${GITHUB_OWNER}/${GITHUB_REPO} · GitHub v${updateState.latestVersion} (${resolvedApkLabel})`
                : `${GITHUB_OWNER}/${GITHUB_REPO} · ${buildVersionedApkName(appVersion)}`}
            </p>

            {/* Update Status Banner */}
            <div className="mt-2.5 rounded-lg border border-[#E6DDD0] bg-[#FFFEFB] px-3 py-2.5">
              {updateState.status === 'checking' && (
                <p className="text-xs font-medium text-[#6E6256]">
                  Checking GitHub Releases for updates...
                </p>
              )}
              {updateState.status === 'idle' && (
                <p className="text-xs leading-relaxed text-[#6E6256]">
                  Tap Check for Updates to check for a newer version.
                </p>
              )}
              {updateState.status === 'up-to-date' && isAheadOfGitHubRelease && (
                <p className="text-xs leading-relaxed text-[#A14A1A]">
                  Running v{appVersion} (GitHub Releases is still on v{updateState.latestVersion}).
                  Push to GitHub to publish v{appVersion}.
                </p>
              )}
              {updateState.status === 'up-to-date' && !isAheadOfGitHubRelease && (
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#166534]">
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  <span>You are on the latest version (v{appVersion})</span>
                </p>
              )}
              {updateState.status === 'update-available' && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#A14A1A]">
                    Update available: v{updateState.latestVersion}
                  </p>
                  <a
                    href={resolvedApkOrReleaseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#A14A1A] px-3 text-xs font-semibold text-white hover:bg-[#873B12] whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" />
                    <span>Download Update (.apk)</span>
                  </a>
                </div>
              )}
              {updateState.status === 'rate-limited' && (
                <div className="space-y-2">
                  <p className="text-xs leading-relaxed text-[#A14A1A]">
                    {updateState.errorMessage ||
                      'GitHub API limit reached — open Releases directly to download the latest APK.'}
                  </p>
                  <a
                    href={RELEASE_PAGE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#A14A1A] px-3 text-xs font-semibold text-white hover:bg-[#873B12] whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    <span>Open Releases Page</span>
                  </a>
                </div>
              )}
              {(updateState.status === 'offline' || updateState.status === 'error') && (
                <p className="text-xs leading-relaxed text-[#991B1B]">
                  {updateState.errorMessage || 'Unable to check updates right now.'}
                </p>
              )}
              {formatLastCheckedLabel(updateState.lastCheckedAt, updateState.fromCache) &&
                updateState.status !== 'checking' &&
                updateState.status !== 'rate-limited' && (
                  <p className="mt-1 text-[11px] text-[#6E6256]">
                    {formatLastCheckedLabel(updateState.lastCheckedAt, updateState.fromCache)}
                  </p>
                )}
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={updateState.status === 'checking'}
                onClick={onCheckForUpdates}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] px-2.5 sm:px-3 text-xs font-semibold text-[#1F1915] hover:bg-[#EFE9DE] disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 shrink-0 text-[#A14A1A] ${
                    updateState.status === 'checking' ? 'animate-spin' : ''
                  }`}
                />
                <span>
                  {updateState.status === 'checking' ? 'Checking...' : 'Check for Updates'}
                </span>
              </button>

              <a
                href={resolvedApkOrReleaseUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] px-2.5 sm:px-3 text-xs font-semibold text-[#1F1915] hover:bg-[#EFE9DE] whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#166534]" />
                <span>Download APK</span>
              </a>

              <button
                type="button"
                onClick={handleCopyApkLink}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] px-2.5 sm:px-3 text-xs font-semibold text-[#1F1915] hover:bg-[#EFE9DE] whitespace-nowrap"
              >
                {copiedUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#166534]" />
                    <span>APK Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 shrink-0 text-[#A14A1A]" />
                    <span>Copy APK Link</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleShareApkLink}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] px-2.5 sm:px-3 text-xs font-semibold text-[#1F1915] hover:bg-[#EFE9DE] whitespace-nowrap"
              >
                <Share2 className="h-3.5 w-3.5 shrink-0 text-[#166534]" />
                <span>Share App Link</span>
              </button>
            </div>
          </section>

          {/* Collapsed-by-Default Danger Zone (Recovery & Protected Resets) */}
          <section className="border-t-2 border-[#991B1B]/20 pt-4">
            <button
              type="button"
              aria-expanded={dangerOpen}
              onClick={() => {
                setDangerOpen((prev) => !prev);
                setDangerAction(null);
                setConfirmPhrase('');
              }}
              className="flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl border border-[#991B1B]/25 bg-[#991B1B]/5 px-3.5 py-2.5 text-left text-xs font-semibold text-[#991B1B] transition-colors hover:bg-[#991B1B]/10"
            >
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Danger Zone · Recently Deleted
                  {deletedEntries.length > 0 ? ` (${deletedEntries.length})` : ''}
                </span>
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                  dangerOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {dangerOpen && (
              <div className="mt-3 space-y-4 rounded-xl border border-[#991B1B]/25 bg-[#991B1B]/4 p-3.5">
                {/* 7-Day Recently Deleted Soft-Delete View */}
                <div>
                  <h4 className="text-xs font-semibold text-[#1F1915]">
                    Recently Deleted (Last 7 Days)
                  </h4>
                  {deletedEntries.length === 0 ? (
                    <p className="mt-1 text-[11px] text-[#6E6256]">
                      No recently deleted entries. Deleted items stay recoverable here for 7 days.
                    </p>
                  ) : (
                    <ul className="mt-2 max-h-44 divide-y divide-[#E6DDD0] overflow-y-auto rounded-lg border border-[#E6DDD0] bg-[#FFFEFB] px-3">
                      {deletedEntries.map((item) => {
                        const entry = item.entry;
                        const isPayment = entry.type === 'payment';
                        const label = isPayment
                          ? `Payment to ${getStoreDisplayName(stores[entry.storeId], true)}`
                          : entry.itemName;
                        const daysLeft = getDaysRemaining(item.deletedAt);
                        return (
                          <li
                            key={entry.id}
                            className="flex items-center justify-between gap-2 py-2"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-[#1F1915]">
                                {label}
                              </p>
                              <p className="text-[11px] text-[#6E6256]">
                                <span className="font-mono">{formatTaka(entry.amount)}</span> ·{' '}
                                {formatDateHeading(entry.date)} · {daysLeft}d left
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => onRestoreDeletedEntry(entry.id)}
                                className="min-h-[34px] rounded-lg border border-[#166534]/30 bg-[#166534]/8 px-2.5 text-[11px] font-semibold text-[#166534] hover:bg-[#166534]/15"
                              >
                                Restore
                              </button>
                              <button
                                type="button"
                                onClick={() => onPermanentlyDeleteTrash(entry.id)}
                                aria-label={`Permanently remove ${label}`}
                                className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg text-[#6E6256] hover:bg-[#991B1B]/10 hover:text-[#991B1B]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Protected Destructive Actions */}
                <div className="space-y-2 border-t border-[#991B1B]/15 pt-3">
                  <p className="text-[11px] leading-relaxed text-[#991B1B]">
                    Both actions below automatically download a JSON backup snapshot first and require typing a confirmation word.
                  </p>

                  {dangerAction === null ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDangerAction('reset-presets');
                          setConfirmPhrase('');
                        }}
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#991B1B]/30 bg-[#FFFEFB] px-3 text-xs font-semibold text-[#991B1B] hover:bg-[#991B1B]/8"
                      >
                        <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                        <span>Restore Defaults</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDangerAction('clear-entries');
                          setConfirmPhrase('');
                        }}
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#991B1B]/40 bg-[#FFFEFB] px-3 text-xs font-semibold text-[#991B1B] hover:bg-[#991B1B]/10"
                      >
                        <Trash2 className="h-3.5 w-3.5 shrink-0" />
                        <span>Clear All Entries</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 rounded-xl border border-[#991B1B]/30 bg-[#FFFEFB] p-3">
                      <p className="text-xs font-semibold text-[#991B1B]">
                        {dangerAction === 'clear-entries'
                          ? 'Type CLEAR to snapshot & wipe all ledger entries:'
                          : 'Type RESET to snapshot & restore default presets:'}
                      </p>
                      <input
                        type="text"
                        value={confirmPhrase}
                        onFocus={scrollFocusedIntoView}
                        onChange={(e) => setConfirmPhrase(e.target.value)}
                        placeholder={`Type ${requiredKeyword}`}
                        autoCapitalize="characters"
                        className="min-h-[42px] w-full rounded-lg border border-[#991B1B]/30 bg-[#F7F3EC]/40 px-3 font-mono text-xs font-semibold text-[#1F1915] focus:border-[#991B1B] focus:bg-[#FFFEFB] focus:outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={dangerBusy}
                          onClick={() => {
                            setDangerAction(null);
                            setConfirmPhrase('');
                          }}
                          className="min-h-[40px] flex-1 rounded-lg border border-[#E6DDD0] bg-[#FFFEFB] text-xs font-semibold text-[#6E6256]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={!phraseMatches || dangerBusy}
                          onClick={() => void handleConfirmDangerAction()}
                          className="min-h-[40px] flex-1 rounded-lg bg-[#991B1B] text-xs font-semibold text-white transition-colors hover:bg-[#7F1D1D] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {dangerBusy
                            ? 'Saving backup...'
                            : dangerAction === 'clear-entries'
                              ? 'Confirm Clear'
                              : 'Confirm Reset'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
