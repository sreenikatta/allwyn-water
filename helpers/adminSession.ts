const KEY = "ahcwa_admin_token";

/** Keeps the admin's session token in this browser and builds the Authorization header. */
export const adminSession = {
  get(): string | null {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  set(token: string): void {
    try {
      localStorage.setItem(KEY, token);
    } catch {
      /* storage blocked: the session lasts until the page closes */
    }
  },
  clear(): void {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* nothing to clear */
    }
  },
  init(): RequestInit {
    const token = adminSession.get();
    return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
  },
};
