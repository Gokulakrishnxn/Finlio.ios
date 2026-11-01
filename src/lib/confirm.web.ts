// The browser's own confirm() is often blocked (in-app browsers, installed
// web apps) and then returns false at once, so the web asks in an in-app
// dialog instead. <ConfirmHost /> in the root layout draws it.
import { useSyncExternalStore } from 'react';

export type ConfirmRequest = {
  title: string;
  message: string;
  action: string;
  resolve: (ok: boolean) => void;
};

let current: ConfirmRequest | null = null;
const listeners = new Set<() => void>();

function publish(next: ConfirmRequest | null) {
  current = next;
  listeners.forEach((l) => l());
}

/** Asks before a destructive or money-moving action. Resolves true to go ahead. */
export function confirm(title: string, message: string, action: string): Promise<boolean> {
  // A newer question replaces one still open; the old one counts as cancelled.
  current?.resolve(false);
  return new Promise((resolve) => publish({ title, message, action, resolve }));
}

/** Answers the open question and closes the dialog. */
export function answerConfirm(ok: boolean) {
  const open = current;
  publish(null);
  open?.resolve(ok);
}

export function useConfirmRequest(): ConfirmRequest | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => null,
  );
}
