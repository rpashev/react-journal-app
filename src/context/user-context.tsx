import { useQueryClient } from "@tanstack/react-query";
import type { AxiosInstance } from "axios";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createAuthenticatedClient } from "../services/axios";
import { journalKeys } from "../services/journal-queries";

export interface AuthSession {
  id: number;
  userId: string;
  client: AxiosInstance;
  isCurrent: () => boolean;
}

interface ActiveSession extends AuthSession {
  token: string;
}

interface UserContext {
  session: AuthSession | null;
  isLoggedIn: boolean;
  sessionExpired: boolean;
  login: (token: string, userId: string) => boolean;
  logout: () => void;
}

const AuthContext = createContext<UserContext>({
  session: null,
  isLoggedIn: false,
  sessionExpired: false,
  login: () => false,
  logout: () => {},
});

let nextSessionId = 0;

function isCredential(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function hasStoredSession({ token, userId }: ActiveSession) {
  return localStorage.getItem("token") === token && localStorage.getItem("userId") === userId;
}

export function AuthContextProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [sessionExpired, setSessionExpired] = useState(false);
  const [session, setSession] = useState<ActiveSession | null>(() => {
    const token = localStorage.getItem("token");
    const userId = localStorage.getItem("userId");
    return isCredential(token) && isCredential(userId) ? createSession(token, userId) : null;
  });
  const currentSession = useRef(session);
  const mounted = useRef(true);

  const endSession = useCallback((expired: boolean) => {
    const ending = currentSession.current;
    if (!ending) return;

    currentSession.current = null;
    setSession(null);
    setSessionExpired(expired);
    if (hasStoredSession(ending)) {
      localStorage.removeItem("token");
      localStorage.removeItem("userId");
    }

    const key = journalKeys.session(ending);
    void queryClient.cancelQueries({ queryKey: key }).then(() => {
      queryClient.removeQueries({ queryKey: key });
    });

    const mutations = queryClient.getMutationCache();
    for (const mutation of mutations.findAll({ mutationKey: key, exact: true })) {
      mutations.remove(mutation);
    }
  }, [queryClient]);

  function createSession(token: string, userId: string): ActiveSession {
    const id = ++nextSessionId;
    const isCurrent = () => mounted.current && currentSession.current?.id === id;
    const client = createAuthenticatedClient(token, isCurrent, () => endSession(true));
    return { id, token, userId, client, isCurrent };
  }

  const login = (token: string, userId: string) => {
    if (!isCredential(token) || !isCredential(userId)) return false;

    endSession(false);
    const nextSession = createSession(token, userId);
    localStorage.setItem("token", token);
    localStorage.setItem("userId", userId);
    currentSession.current = nextSession;
    setSession(nextSession);
    setSessionExpired(false);
    return true;
  };

  const logout = useCallback(() => endSession(false), [endSession]);

  useEffect(() => {
    mounted.current = true;
    function checkStoredSession(event: StorageEvent) {
      if (event.storageArea !== localStorage) return;
      const current = currentSession.current;
      if (current && !hasStoredSession(current)) endSession(true);
    }
    window.addEventListener("storage", checkStoredSession);
    return () => {
      mounted.current = false;
      window.removeEventListener("storage", checkStoredSession);
    };
  }, [endSession]);

  return (
    <AuthContext.Provider
      value={{ session, isLoggedIn: session !== null, sessionExpired, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthSession() {
  const { session } = useContext(AuthContext);
  if (!session) throw new Error("A signed-in session is required.");
  return session;
}

export default AuthContext;
