import { useMutation, type UseMutationOptions } from "@tanstack/react-query";
import type { AxiosError, AxiosInstance } from "axios";
import type { AuthSession } from "../context/user-context";
import { journalKeys } from "../services/journal-queries";

export function useSessionMutation<TData, TVariables>(
  session: AuthSession,
  mutation: (client: AxiosInstance, variables: TVariables) => Promise<TData>,
  options: Pick<UseMutationOptions<TData, AxiosError, TVariables>, "onSuccess" | "onError">,
) {
  return useMutation<TData, AxiosError, TVariables>(
    (variables) => mutation(session.client, variables),
    {
      mutationKey: journalKeys.session(session),
      onSuccess: (...args) => {
        if (session.isCurrent()) return options.onSuccess?.(...args);
      },
      onError: (...args) => {
        if (session.isCurrent()) return options.onError?.(...args);
      },
    },
  );
}
