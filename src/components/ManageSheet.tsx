import React, {useEffect, useRef, useState} from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FolderUp,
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
  ItemCategory,
  QuickPreset,
  StoreId,
  StoreProfile,
} from '../types/ledger';
import {shareExternalLink} from '../utils/backupExport';
import {formatTaka} from '../utils/format';

const LOGO_SRC = './icon.svg';

const scrollFocusedIntoView = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => {
  const el = e.currentTarget;
  window.setTimeout(() => {
    el.scrollIntoView({block: 'center', behavior: 'smooth'});
  }, 120);
};

interface ManageSheetProps {
  isOpen: boolean;
  appVersion: string;
  stores: Record<StoreId, StoreProfile>;
  presets: QuickPreset[];
  updateState: AppUpdateState;
  onCheckForUpdates: () => void;
  onClose: () => void;
  onUpdateStoreName: (storeId: StoreId, name: string) => void;
  onAddPreset: (input: {
    storeId: StoreId;
    label: string;
    category: ItemCategory;
    defaultAmount: number;
  }) => void;
  onDeletePreset: (id: string) => void;
  onRestorePresets: () => void;
  onResetAllEntries: () => void;
  onShareToDrive: (format: 'json' | 'csv') => Promise<void>;
  onImportBackup: (rawJson: string) => {ok: boolean; error?: string};
  onNotify: (message: string) => void;
}

export const ManageSheet: React.FC<ManageSheetProps> = ({
  isOpen,
  appVersion,
  stores,
  presets,
  updateState,
  onCheckForUpdates,
  onClose,
  onUpdateStoreName,
  onAddPreset,
  onDeletePreset,
  onRestorePresets,
  onResetAllEntries,
  onShareToDrive,
  onImportBackup,
  onNotify,
}) => {
  const [teaName, setTeaName] = useState(stores.tea.name);
  const [groceryName, setGroceryName] = useState(stores.grocery.name);

  const [newStoreId, setNewStoreId] = useState<StoreId>('tea');
  const [newLabel, setNewLabel] = useState('');
  const [newCategory, setNewCategory] = useState<ItemCategory>('Tea');
  const [newPrice, setNewPrice] = useState('');
  const [presetError, setPresetError] = useState('');
  const [backupError, setBackupError] = useState('');
  const [sharingFormat, setSharingFormat] = useState<'json' | 'csv' | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTeaName(stores.tea.name);
    setGroceryName(stores.grocery.name);
    setConfirmClear(false);
    setPresetError('');
    setBackupError('');
    setCopiedUrl(false);
    setSharingFormat(null);
  }, [isOpen, stores]);

  if (!isOpen) return null;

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
    });
    setNewLabel('');
    setNewPrice('');
    setPresetError('');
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
          {/* Rename Stores */}
          <section>
            <h3 className="text-xs font-semibold text-[#6E6256]">Store Names</h3>
            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
                  onBlur={() => onUpdateStoreName('tea', teaName)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/50 px-3 py-2 text-sm text-[#1F1915] focus:border-[#A14A1A] focus:bg-[#FFFEFB] focus:outline-none"
                />
              </div>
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
                  onBlur={() => onUpdateStoreName('grocery', groceryName)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/50 px-3 py-2 text-sm text-[#1F1915] focus:border-[#A14A1A] focus:bg-[#FFFEFB] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Add New Quick-Tap Preset */}
          <section className="border-t border-[#E6DDD0] pt-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#6E6256]">Add Quick-Tap Item</h3>
              <button
                type="button"
                onClick={onRestorePresets}
                className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-[#A14A1A] hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restore defaults</span>
              </button>
            </div>

            <form onSubmit={handleAddPresetSubmit} className="mt-2.5 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                {(['tea', 'grocery'] as StoreId[]).map((sid) => (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => handleStoreChange(sid)}
                    className={`min-h-[40px] rounded-xl border px-3 text-xs font-semibold ${
                      newStoreId === sid
                        ? 'border-[#A14A1A] bg-[#A14A1A]/10 text-[#A14A1A]'
                        : 'border-[#E6DDD0] bg-[#F7F3EC]/60 text-[#6E6256]'
                    }`}
                  >
                    {stores[sid].name}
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
              {presetError && <p className="text-xs text-[#991B1B]">{presetError}</p>}
            </form>

            {/* Current Presets List */}
            <ul className="mt-3 max-h-44 divide-y divide-[#E6DDD0] overflow-y-auto rounded-xl border border-[#E6DDD0] bg-[#F7F3EC]/45 px-3">
              {presets.map((preset) => (
                <li key={preset.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#1F1915]">{preset.label}</p>
                    <p className="text-[11px] text-[#6E6256]">
                      {stores[preset.storeId].name} · {preset.category} ·{' '}
                      <span className="font-mono">{formatTaka(preset.defaultAmount)}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeletePreset(preset.id)}
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#6E6256] hover:bg-[#991B1B]/10 hover:text-[#991B1B]"
                    aria-label={`Remove ${preset.label}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {/* Transfer Data Between Phones (Drive-First Backup & Restore) */}
          <section className="border-t border-[#E6DDD0] pt-5">
            <h3 className="text-xs font-semibold text-[#6E6256]">
              Transfer Data Between Phones
            </h3>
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
              {(updateState.status === 'offline' || updateState.status === 'error') && (
                <p className="text-xs leading-relaxed text-[#991B1B]">
                  {updateState.errorMessage || 'Unable to check updates right now.'}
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
                <span>Check for Updates</span>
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

          {/* Clear All Entries */}
          <section className="border-t border-[#E6DDD0] pt-4">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="min-h-[44px] w-full rounded-xl border border-[#991B1B]/25 bg-[#FFFEFB] px-4 py-2 text-xs font-semibold text-[#991B1B] transition-colors hover:bg-[#991B1B]/8"
              >
                Clear All Ledger Entries
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[44px] flex-1 rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] text-xs font-semibold text-[#6E6256]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetAllEntries();
                    setConfirmClear(false);
                    onClose();
                  }}
                  className="min-h-[44px] flex-1 rounded-xl bg-[#991B1B] text-xs font-semibold text-white hover:bg-[#7F1D1D]"
                >
                  Confirm Clear All
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
