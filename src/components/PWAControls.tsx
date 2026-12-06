import React, {useState} from 'react';
import {Download, Smartphone, WifiOff, X} from 'lucide-react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#A14A1A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#873B12] active:scale-[0.98] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E6DDD0] bg-[#FFFEFB] px-3 py-2 text-xs font-semibold text-[#1F1915] transition-colors hover:bg-[#EFE9DE] whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-4 w-4 text-[#A14A1A]" />
          <span>Add to Phone</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F1915]/45 p-0 backdrop-blur-xs sm:items-center sm:p-4">
            <div className="max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl border border-[#E6DDD0] bg-[#FFFEFB] px-6 pt-5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-xl sm:max-w-sm sm:rounded-2xl sm:p-6">
              <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-[#E6DDD0] sm:hidden" />
              <div className="flex items-start justify-between gap-4">
                <h3 className="font-display text-lg font-semibold text-[#1F1915]">
                  Add ChaKhata to Home Screen
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#6E6256] hover:bg-[#EFE9DE]"
                  aria-label="Close guide"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-[#6E6256]">
                <li>1. Tap the Share icon in Safari&apos;s toolbar.</li>
                <li>2. Scroll down and select Add to Home Screen.</li>
                <li>3. Open ChaKhata from your home screen anytime offline.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-xl bg-[#1F1915] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#352C26]"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="mb-4 flex items-center gap-2.5 rounded-xl border border-[#A14A1A]/25 bg-[#FFFEFB] px-3.5 py-2.5 text-xs font-medium text-[#1F1915]"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-[#A14A1A]" />
      <span>Offline mode active — all entries stay saved on your device.</span>
    </div>
  );
};
