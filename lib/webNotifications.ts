// lib/webNotifications.ts
// Lightweight browser / installed-PWA notification helper (no external deps).
// Uses ServiceWorkerRegistration.showNotification when available so notifications
// appear in the phone notification shade even when the PWA tab is backgrounded.
import { Platform } from "react-native";

export async function requestWebNotificationPermission(): Promise<boolean> {
  if (Platform.OS !== "web" || typeof window === "undefined") return false;
  if (!("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  try {
    const result = await Notification.requestPermission();
    return result === "granted";
  } catch {
    return false;
  }
}

export async function showWebNotification(
  title: string,
  body: string,
  opts?: { tag?: string; url?: string }
): Promise<boolean> {
  if (Platform.OS !== "web" || typeof window === "undefined") return false;
  if (!("Notification" in window) || Notification.permission !== "granted") return false;

  const data = { url: opts?.url || "/home/gameplay" };
  const payload: NotificationOptions = {
    body,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: opts?.tag || "xoet-alert",
    data,
  };

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(title, payload);
        return true;
      }
    }
  } catch {}

  try {
    const n = new Notification(title, payload);
    n.onclick = () => {
      try {
        window.focus();
        if (opts?.url) window.location.assign(opts.url);
      } catch {}
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}
