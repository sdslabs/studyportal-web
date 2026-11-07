import { useEffect, useSyncExternalStore } from "react";

export type Appearance = "system" | "light" | "dark";
const key = "studyportal-theme";
const event = "studyportal-appearance";
let preference: Appearance = readSaved();

function readSaved(): Appearance {
  try {
    const value = localStorage.getItem(key);
    return value === "light" || value === "dark" || value === "system" ? value : "system";
  } catch {
    return "system";
  }
}

function apply() {
  const dark =
    preference === "dark" ||
    (preference === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  document.body.classList.toggle("sp-dark", dark);
}

function subscribe(callback: () => void) {
  window.addEventListener(event, callback);
  return () => window.removeEventListener(event, callback);
}

export function setAppearance(value: Appearance) {
  preference = value;
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Keep the preference for this session. */
  }
  apply();
  window.dispatchEvent(new Event(event));
}

export function useAppearance() {
  return [useSyncExternalStore(subscribe, () => preference), setAppearance] as const;
}

export function useDarkAppearance() {
  return useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset.theme === "dark",
  );
}

export function AppearanceSync() {
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      apply();
      window.dispatchEvent(new Event(event));
    };
    const storage = (e: StorageEvent) => {
      if (e.key === key || e.key === null) {
        preference = readSaved();
        apply();
        window.dispatchEvent(new Event(event));
      }
    };
    apply();
    media.addEventListener("change", sync);
    window.addEventListener("storage", storage);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("storage", storage);
    };
  }, []);
  return null;
}
