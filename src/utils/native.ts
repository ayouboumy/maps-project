import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { Share } from '@capacitor/share';
import { Clipboard } from '@capacitor/clipboard';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { App as CapApp } from '@capacitor/app';

export const isNativeAndroid = () =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export const isNative = () => Capacitor.isNativePlatform();

export async function hapticImpact(style: 'light' | 'medium' | 'heavy' = 'light') {
  if (!isNative()) return;
  try {
    const impactMap = {
      light: ImpactStyle.Light,
      medium: ImpactStyle.Medium,
      heavy: ImpactStyle.Heavy,
    };
    await Haptics.impact({ style: impactMap[style] });
  } catch {
    // Ignore on unsupported devices
  }
}

export async function syncNativeStatusBar(darkMode: boolean) {
  if (!isNative()) return;
  try {
    await StatusBar.setStyle({ style: darkMode ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: darkMode ? '#030712' : '#ffffff' });
  } catch {
    // Ignore if StatusBar plugin unavailable
  }
}

export async function getNativePosition(): Promise<{ latitude: number; longitude: number }> {
  if (isNative()) {
    const permissions = await Geolocation.checkPermissions();
    if (permissions.location !== 'granted' && permissions.coarseLocation !== 'granted') {
      const requested = await Geolocation.requestPermissions();
      if (requested.location !== 'granted' && requested.coarseLocation !== 'granted') {
        throw new Error('Location permission denied');
      }
    }
    const pos = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 5000,
    });
    return {
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
    };
  }

  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Geolocation is not supported by your browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
      },
      (error) => {
        reject(error);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  });
}

export async function copyText(text: string): Promise<void> {
  if (isNative()) {
    await Clipboard.write({ string: text });
    return;
  }
  await navigator.clipboard.writeText(text);
}

export async function shareLocation(options: {
  title: string;
  text: string;
  url: string;
}): Promise<'shared' | 'copied'> {
  if (isNative()) {
    await Share.share({
      title: options.title,
      text: options.text,
      url: options.url,
      dialogTitle: options.title,
    });
    return 'shared';
  }

  if (navigator.share) {
    try {
      await navigator.share({
        title: options.title,
        text: options.text,
        url: options.url,
      });
      return 'shared';
    } catch (err: any) {
      if (err?.name === 'AbortError') throw err;
    }
  }

  await copyText(`${options.title}\n${options.text}\n${options.url}`);
  return 'copied';
}

export async function saveOrShareMapImage(dataUrl: string, filename: string): Promise<void> {
  if (isNative()) {
    const base64Data = dataUrl.split(',')[1];
    const saved = await Filesystem.writeFile({
      path: filename,
      data: base64Data,
      directory: Directory.Cache,
    });
    await Share.share({
      title: filename,
      url: saved.uri,
      dialogTitle: 'Export Map Image',
    });
    return;
  }

  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  link.click();
}

export async function exportJsonBackup(data: unknown, filename: string): Promise<void> {
  const jsonString = JSON.stringify(data, null, 2);
  if (isNative()) {
    const saved = await Filesystem.writeFile({
      path: filename,
      data: jsonString,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({
      title: filename,
      url: saved.uri,
      dialogTitle: 'Export Mosque Backup',
    });
    return;
  }

  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function openExternalDirections(
  destLat: number,
  destLng: number,
  label?: string,
  origin?: { latitude: number; longitude: number } | null,
  travelMode: 'walking' | 'driving' = 'walking'
) {
  const encodedLabel = encodeURIComponent(label || 'Mosque');
  const url = origin
    ? `https://www.google.com/maps/dir/?api=1&origin=${origin.latitude},${origin.longitude}&destination=${destLat},${destLng}&travelmode=${travelMode}`
    : `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}&travelmode=${travelMode}`;

  if (isNativeAndroid()) {
    // On Android, opening the Google Maps HTTPS URL or geo URI triggers the native Google Maps app cleanly
    const a = document.createElement('a');
    a.href = url;
    a.target = '_system';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }

  const a = document.createElement('a');
  a.href = url || `https://www.google.com/maps/search/?api=1&query=${destLat},${destLng}&query_place_id=${encodedLabel}`;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function registerAndroidBackHandler(onBack: () => boolean) {
  if (!isNative()) return () => {};
  let listenerHandle: { remove: () => Promise<void> } | null = null;
  CapApp.addListener('backButton', ({ canGoBack }) => {
    const handled = onBack();
    if (!handled) {
      if (canGoBack) {
        window.history.back();
      } else {
        CapApp.minimizeApp();
      }
    }
  }).then((handle) => {
    listenerHandle = handle;
  });

  return () => {
    if (listenerHandle) {
      listenerHandle.remove();
    }
  };
}
