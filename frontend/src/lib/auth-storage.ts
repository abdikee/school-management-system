import type { User } from "@/types/api";

const sessionKeys = ["accessToken", "user", "auth-storage"] as const;

function getStorages() {
  if (typeof window === "undefined") return null;
  return {
    persistent: window.localStorage,
    session: window.sessionStorage,
  };
}

export function getActiveAuthStorage(): Storage | null {
  const storages = getStorages();
  if (!storages) return null;
  if (storages.persistent.getItem("accessToken")) return storages.persistent;
  if (storages.session.getItem("accessToken")) return storages.session;
  return null;
}

export function readStoredAuth() {
  const storage = getActiveAuthStorage();
  return {
    accessToken: storage?.getItem("accessToken") ?? null,
    user: storage?.getItem("user") ?? null,
    remember: !storage || storage === window.localStorage,
  };
}

export function storeAuthSession(user: User, accessToken: string, remember: boolean) {
  const storages = getStorages();
  if (!storages) return;

  const storage = remember ? storages.persistent : storages.session;
  for (const key of sessionKeys) {
    storages.persistent.removeItem(key);
    storages.session.removeItem(key);
  }
  storage.setItem("accessToken", accessToken);
  storage.setItem("user", JSON.stringify(user));
}

export function storeRefreshedAccessToken(accessToken: string) {
  const storages = getStorages();
  if (!storages) return;
  const storage = getActiveAuthStorage() ?? storages.persistent;
  storage.setItem("accessToken", accessToken);
}

export function updateStoredAuthUser(user: User) {
  getActiveAuthStorage()?.setItem("user", JSON.stringify(user));
}

export function clearStoredAuth() {
  const storages = getStorages();
  if (!storages) return;
  for (const key of sessionKeys) {
    storages.persistent.removeItem(key);
    storages.session.removeItem(key);
  }
}
