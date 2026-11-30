import React, { useEffect, useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [isIos, setIsIos] = useState<boolean>(false);
  const [showIosGuide, setShowIosGuide] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua);
    setIsIos(ios);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowIosGuide(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      setShowIosGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className={`comic-btn flex items-center justify-center gap-1.5 rounded-lg bg-[#0ea5e9] font-bold text-[#061018] hover:bg-sky-400 whitespace-nowrap ${
          compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
        } ${className}`}
        aria-label="Инсталирай SHAMABOND като приложение"
      >
        {isIos ? <Smartphone className="h-3.5 w-3.5 shrink-0" /> : <Download className="h-3.5 w-3.5 shrink-0" />}
        <span>{compact ? 'Инсталирай' : 'Инсталирай App'}</span>
      </button>

      {showIosGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Инсталиране на SHAMABOND"
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 p-4"
        >
          <div className="comic-panel w-full max-w-sm rounded-xl p-5 text-left">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base text-[#a3ff12]">ИНСТАЛИРАЙ SHAMABOND</h3>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                aria-label="Затвори"
                className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-300">
              {isIos
                ? 'За пълноекранна игра на iPhone / iPad без ленти на браузъра:'
                : 'Запази SHAMABOND директно на началния екран за мигновен достъп и офлайн кеш:'}
            </p>
            <ol className="mt-3 space-y-2 text-xs text-slate-200">
              <li className="rounded border border-slate-700 bg-slate-900/90 px-3 py-2">
                1. Натисни бутона <span className="font-bold text-[#38bdf8]">Сподели (Share)</span> в лентата на Safari или менюто на браузъра.
              </li>
              <li className="rounded border border-slate-700 bg-slate-900/90 px-3 py-2">
                2. Избери <span className="font-bold text-[#a3ff12]">Добави към Начален екран</span> (Add to Home Screen).
              </li>
              <li className="rounded border border-slate-700 bg-slate-900/90 px-3 py-2">
                3. Стартирай иконата <span className="font-bold text-white">SHAMABOND</span> в хоризонтален режим!
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="comic-btn mt-4 w-full rounded-lg bg-[#a3ff12] py-2 font-display text-xs text-[#090d12]"
            >
              РАЗБРАХ
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const [offline, setOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div className="pointer-events-none fixed left-1/2 top-2 z-[90] -translate-x-1/2">
      <div className="flex items-center gap-1.5 rounded-md border border-amber-400 bg-amber-950/95 px-3 py-1 text-[11px] font-bold text-amber-200 shadow-lg">
        <WifiOff className="h-3.5 w-3.5 text-amber-400" />
        <span>Офлайн режим — прогресът се пази локално</span>
      </div>
    </div>
  );
};
