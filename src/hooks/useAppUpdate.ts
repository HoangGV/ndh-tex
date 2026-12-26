import {useCallback, useEffect, useRef, useState} from 'react';
import {registerSW} from 'virtual:pwa-register';
import {
  APP_VERSION,
  isNewerVersion,
  type ChangelogDocument,
} from '../data/appVersion';

export interface AppUpdateState {
  currentVersion: string;
  changelog: ChangelogDocument | null;
  remoteVersion: string | null;
  hasUpdate: boolean;
  offlineReady: boolean;
  checking: boolean;
  lastCheckedAt: number | null;
  checkMessage: string | null;
  checkForUpdates: (manual?: boolean) => Promise<void>;
  applyUpdate: () => Promise<void>;
  dismissUpdateBanner: () => void;
  bannerDismissed: boolean;
}

export function useAppUpdate(): AppUpdateState {
  const [changelog, setChangelog] = useState<ChangelogDocument | null>(null);
  const [remoteVersion, setRemoteVersion] = useState<string | null>(null);
  const [swNeedRefresh, setSwNeedRefresh] = useState<boolean>(false);
  const [offlineReady, setOfflineReady] = useState<boolean>(false);
  const [checking, setChecking] = useState<boolean>(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);
  const [checkMessage, setCheckMessage] = useState<string | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(false);

  const updateSWRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);

  // Đăng ký Service Worker PWA để làm việc ngoại tuyến và nhận thông báo khi có bản dựng mới
  useEffect(() => {
    try {
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          setSwNeedRefresh(true);
          setBannerDismissed(false);
        },
        onOfflineReady() {
          setOfflineReady(true);
        },
        onRegisteredSW(_swUrl, registration) {
          if (registration) {
            swRegRef.current = registration;
          }
        },
      });
      updateSWRef.current = updateSW;
    } catch {
      // Môi trường không hỗ trợ Service Worker
    }
  }, []);

  const checkForUpdates = useCallback(async (manual = false) => {
    setChecking(true);
    if (manual) setCheckMessage(null);
    try {
      // Thử kiểm tra bản mới của Service Worker nếu đã đăng ký
      if (swRegRef.current) {
        await swRegRef.current.update().catch(() => {});
      }

      const res = await fetch(`/changelog.json?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as ChangelogDocument;
      setChangelog(data);
      setLastCheckedAt(Date.now());

      if (data.currentVersion && isNewerVersion(data.currentVersion, APP_VERSION)) {
        setRemoteVersion(data.currentVersion);
        setBannerDismissed(false);
        if (manual) {
          setCheckMessage(`Đã phát hiện phiên bản mới v${data.currentVersion}.`);
        }
      } else {
        setRemoteVersion(data.currentVersion || APP_VERSION);
        if (manual) {
          setCheckMessage(`Bạn đang dùng phiên bản mới nhất (v${APP_VERSION}).`);
        }
      }
    } catch {
      if (manual) {
        setCheckMessage(
          navigator.onLine
            ? 'Không kiểm tra được changelog.json lúc này.'
            : 'Đang ngoại tuyến — không thể kiểm tra phiên bản mới.'
        );
      }
    } finally {
      setChecking(false);
    }
  }, []);

  // Tự động kiểm tra nhẹ sau khi ứng dụng khởi động xong
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void checkForUpdates(false);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [checkForUpdates]);

  const applyUpdate = useCallback(async () => {
    if (updateSWRef.current) {
      await updateSWRef.current(true);
    }
    window.location.reload();
  }, []);

  const versionUpdateAvailable = Boolean(
    remoteVersion && isNewerVersion(remoteVersion, APP_VERSION)
  );

  return {
    currentVersion: APP_VERSION,
    changelog,
    remoteVersion,
    hasUpdate: swNeedRefresh || versionUpdateAvailable,
    offlineReady,
    checking,
    lastCheckedAt,
    checkMessage,
    checkForUpdates,
    applyUpdate,
    dismissUpdateBanner: () => setBannerDismissed(true),
    bannerDismissed,
  };
}
