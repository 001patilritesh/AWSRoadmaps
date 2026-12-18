/**
 * Remembers which address is waiting for a verification code, so /verify-email can prefill it
 * after sign-up or a refused sign-in. Kept in sessionStorage (this tab only), never in the URL.
 */

const KEY = "ajs:pending-email";

export function rememberPendingEmail(email: string): void {
  try {
    sessionStorage.setItem(KEY, email);
  } catch {
    // Storage blocked (private mode): the user simply types the address again.
  }
}

export function recallPendingEmail(): string {
  try {
    return sessionStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function forgetPendingEmail(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to clean up.
  }
}
