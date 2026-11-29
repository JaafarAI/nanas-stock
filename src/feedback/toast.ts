/**
 * Short messages ("Added 1 × Milk. Stock: 4 packs.") that appear at the top
 * of the screen for a moment, like the banner iOS shows when AirPods connect.
 *
 * Why the "hosts"? A full-screen modal like the scanner covers the rest of
 * the app, so a banner drawn behind it would be invisible. Each screen that
 * covers everything places its own <ToastHost />; the newest host shows the
 * messages, and when that screen closes the previous host takes over.
 */
import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

export type ToastTone = 'success' | 'warning';

export type ToastMessage = {
  id: number;
  text: string;
  tone: ToastTone;
};

let current: ToastMessage | null = null;
let nextId = 1;
const hostIds: number[] = [];
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Shows a message. A new message replaces the one on screen. */
export function showToast(text: string, tone: ToastTone = 'success'): void {
  current = { id: nextId++, text, tone };
  emit();
  // VoiceOver reads it aloud for people who can't see the banner.
  AccessibilityInfo.announceForAccessibility(text);
}

/** Hides the message, unless a newer one has replaced it meanwhile. */
export function hideToast(id: number): void {
  if (current?.id === id) {
    current = null;
    emit();
  }
}

export function useCurrentToast(): ToastMessage | null {
  return useSyncExternalStore(subscribe, () => current);
}

// --- Hosts -------------------------------------------------------------------

/** A unique number for a new host. */
export function newToastHostId(): number {
  return nextId++;
}

export function registerToastHost(id: number): void {
  hostIds.push(id);
  emit();
}

export function unregisterToastHost(id: number): void {
  const index = hostIds.indexOf(id);
  if (index >= 0) hostIds.splice(index, 1);
  emit();
}

function activeHostId(): number | undefined {
  return hostIds[hostIds.length - 1];
}

export function useActiveToastHost(): number | undefined {
  return useSyncExternalStore(subscribe, activeHostId);
}
