import type { AxiosError } from "axios";

interface SessionIdentity {
  userId: string;
  id: number;
}

function sessionKey({ userId, id }: SessionIdentity) {
  return ["private", userId, id] as const;
}

export const journalKeys = {
  session: sessionKey,
  list: (session: SessionIdentity) => [...sessionKey(session), "journals", "list"] as const,
  detail: (session: SessionIdentity, journalId: string) =>
    [...sessionKey(session), "journals", "detail", journalId] as const,
};

export function retryJournalQuery(failureCount: number, error: AxiosError) {
  return failureCount < 3 && error.response?.status !== 401 && error.code !== "ERR_CANCELED";
}
