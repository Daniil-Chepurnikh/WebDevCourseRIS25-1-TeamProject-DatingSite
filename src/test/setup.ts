import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// В части версий Node/jsdom localStorage недоступен без флага --localstorage-file.
// Подменяем его только для тестовой среды, чтобы проверять сохранение настроек.
let storageAvailable = false;
try {
  storageAvailable = typeof window !== "undefined" && window.localStorage !== undefined;
} catch {
  storageAvailable = false;
}

if (typeof window !== "undefined" && !storageAvailable) {
  const store = new Map<string, string>();
  const memoryStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(String(key)) ? (store.get(String(key)) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(String(key));
    },
    setItem(key: string, value: string) {
      store.set(String(key), String(value));
    },
  };
  Object.defineProperty(window, "localStorage", {
    value: memoryStorage,
    configurable: true,
  });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
