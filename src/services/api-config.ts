import { normalizeApiBaseUrl } from "./api-base-url";

export const apiBaseUrl = normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL);
