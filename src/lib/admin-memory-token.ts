// Strictly in-memory token holder for local preview fallback when Supabase env vars are absent.
// Never stored in localStorage or sessionStorage.
let memoryAdminToken: string | null = null;

export function getMemoryAdminToken(): string | null {
  return memoryAdminToken;
}

export function setMemoryAdminToken(token: string | null): void {
  memoryAdminToken = token;
}
