const invalidApiBaseUrl =
  "VITE_API_BASE_URL must be an absolute HTTP(S) URL without credentials, a query, or a fragment.";

export function normalizeApiBaseUrl(value: string | undefined): string {
  const apiBase = value?.trim();
  if (!apiBase) {
    throw new Error("Set VITE_API_BASE_URL in .env.local or in the build environment.");
  }

  if (!/^https?:\/\//i.test(apiBase)) {
    throw new Error(invalidApiBaseUrl);
  }

  let url: URL;
  try {
    url = new URL(apiBase);
  } catch {
    throw new Error(invalidApiBaseUrl);
  }

  if (url.username || url.password || /[?#]/.test(url.href)) {
    throw new Error(invalidApiBaseUrl);
  }

  return url.origin + url.pathname.replace(/\/+$/, "") + "/";
}
