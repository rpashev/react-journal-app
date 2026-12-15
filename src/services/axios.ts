import axios, { CanceledError, isAxiosError } from "axios";
import { apiBaseUrl } from "./api-config";

export function createAuthenticatedClient(
  token: string,
  isCurrent: () => boolean,
  expireSession: () => void,
) {
  const client = axios.create({
    baseURL: `${apiBaseUrl}journals`,
    headers: {
      Authorization: `Bearer ${token}`,
      withCredentials: true,
    },
  });

  client.interceptors.request.use((config) => {
    if (!isCurrent()) throw new CanceledError();
    return config;
  });

  client.interceptors.response.use(undefined, (error: unknown) => {
    if (isAxiosError(error) && error.response?.status === 401 && isCurrent()) {
      expireSession();
    }
    return Promise.reject(error);
  });

  return client;
}
