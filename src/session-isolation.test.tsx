import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axios, { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { useContext, useEffect } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "./App";
import { SnackbarContextProvider } from "./context/snackbar-context";
import AuthContext, { AuthContextProvider, type AuthSession } from "./context/user-context";
import api from "./services/api";
import { journalKeys } from "./services/journal-queries";

vi.mock("./services/api-config", () => ({ apiBaseUrl: "https://example.invalid/" }));
vi.mock("@mui/icons-material", () => {
  const Icon = () => null;
  return {
    Add: Icon, ArrowBack: Icon, Close: Icon, Delete: Icon, Edit: Icon,
    Menu: Icon, Search: Icon, Visibility: Icon,
  };
});

const originalAdapter = axios.defaults.adapter;
const accountA = { token: "fixture-token-a", userId: "account-a" };
const accountB = { token: "fixture-token-b", userId: "account-b" };
const nextJournal = "/journals/journal-1?view=notes#entry";
let queryClient: QueryClient;

beforeEach(() => {
  localStorage.clear();
  queryClient = new QueryClient();
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  axios.defaults.adapter = originalAdapter;
  window.history.replaceState(null, "", "/");
  localStorage.clear();
});

function renderApp(url: string, adapter: AxiosAdapter, account?: typeof accountA, returnTo?: string) {
  axios.defaults.adapter = adapter;
  window.history.replaceState(returnTo ? { usr: { returnTo } } : null, "", url);
  if (account) {
    localStorage.setItem("token", account.token);
    localStorage.setItem("userId", account.userId);
  }
  let active: AuthSession | null = null;
  function ObserveSession() {
    const { session } = useContext(AuthContext);
    useEffect(() => { active = session; }, [session]);
    return null;
  }
  render(
    <QueryClientProvider client={queryClient}>
      <AuthContextProvider>
        <SnackbarContextProvider>
          <App />
          <ObserveSession />
        </SnackbarContextProvider>
      </AuthContextProvider>
    </QueryClientProvider>,
  );
  return () => active!;
}

function response(config: InternalAxiosRequestConfig, data: unknown, status = 200): AxiosResponse {
  return { config, data, status, statusText: String(status), headers: {} };
}

function unauthorized(config: InternalAxiosRequestConfig, message = "Expired") {
  return new AxiosError(message, "ERR_BAD_REQUEST", config, undefined, response(config, { message }, 401));
}

function requestPath(config: InternalAxiosRequestConfig) {
  return new URL(axios.getUri(config)).pathname;
}

function journal(journalName: string) {
  return { id: "journal-1", journalName, description: "Fixture description", entriesAmount: 0, entries: [] };
}

function submitLogin(email = "writer@example.com") {
  fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: email } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "fixture-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Login" }));
}

it("cancels the old account's reads and hides cached journals during account switching", async () => {
  const lateRead = Promise.withResolvers<AxiosResponse>();
  const nextList = Promise.withResolvers<AxiosResponse>();
  let oldRequest: InternalAxiosRequestConfig | undefined;
  let newRequest: InternalAxiosRequestConfig | undefined;
  let detailReads = 0;
  const adapter: AxiosAdapter = async (config) => {
    const path = requestPath(config);
    const bearer = config.headers.get("Authorization");
    if (path === "/auth/login") {
      expect(bearer).toBeUndefined();
      return response(config, accountB);
    }
    if (path === "/journals/journal-1") {
      expect(bearer).toBe("Bearer fixture-token-a");
      if (++detailReads === 1) return response(config, journal("Account A detail"));
      oldRequest = config;
      return lateRead.promise;
    }
    expect(path).toBe("/journals");
    if (bearer === "Bearer fixture-token-a") return response(config, [journal("Account A journal")]);
    expect(bearer).toBe("Bearer fixture-token-b");
    newRequest = config;
    return nextList.promise;
  };

  localStorage.setItem("theme", "purple");
  const getSession = renderApp("/", adapter, accountA);
  fireEvent.click(await screen.findByText("Account A journal"));
  await screen.findByText("Account A detail");
  const oldSession = getSession();
  void queryClient.invalidateQueries({ queryKey: journalKeys.detail(oldSession, "journal-1") });
  await waitFor(() => expect(oldRequest?.signal).toBeDefined());

  fireEvent.click(screen.getByRole("button", { name: "LOGOUT" }));
  await screen.findByLabelText(/^Email/);
  expect(oldRequest?.signal?.aborted).toBe(true);
  expect(localStorage.getItem("token")).toBeNull();
  expect(localStorage.getItem("userId")).toBeNull();
  expect(localStorage.getItem("theme")).toBe("purple");
  await waitFor(() => expect(queryClient.getQueriesData(journalKeys.session(oldSession))).toEqual([]));

  submitLogin();
  await waitFor(() => expect(newRequest).toBeDefined());
  expect(screen.queryByText(/Account A/)).not.toBeInTheDocument();
  await act(async () => {
    lateRead.resolve(response(oldRequest!, journal("Late account A detail")));
    nextList.resolve(response(newRequest!, [journal("Account B journal")]));
  });
  expect(await screen.findByText("Account B journal")).toBeInTheDocument();
  expect(queryClient.getQueriesData(journalKeys.session(oldSession))).toEqual([]);
});

it("resumes a signed-out deep link after successful sign-in with its search and hash", async () => {
  const adapter = vi.fn<AxiosAdapter>(async (config) => {
    if (requestPath(config) === "/auth/login") {
      const { email } = JSON.parse(config.data);
      if (email === "wrong@example.com") throw unauthorized(config, "Invalid credentials");
      return response(config, accountA);
    }
    expect(requestPath(config)).toBe("/journals/journal-1");
    return response(config, journal("Deep-linked journal"));
  });

  renderApp(nextJournal, adapter);
  await screen.findByLabelText(/^Email/);
  expect(location.pathname).toBe("/");
  expect(adapter).not.toHaveBeenCalled();

  submitLogin("wrong@example.com");
  expect(await screen.findByText("Invalid credentials")).toBeInTheDocument();
  expect(screen.queryByText(/session ended/i)).not.toBeInTheDocument();

  submitLogin();
  expect(await screen.findByText("Deep-linked journal")).toBeInTheDocument();
  expect(location.pathname + location.search + location.hash).toBe(nextJournal);
});

it.each(["sign-in", "registration"])("keeps the active account when an earlier %s finishes late", async (form) => {
  const delayedLogin = Promise.withResolvers<AxiosResponse>();
  let oldLoginRequest: InternalAxiosRequestConfig | undefined;
  const adapter: AxiosAdapter = async (config) => {
    const path = requestPath(config);
    if (path === "/auth/login" || path === "/auth/signup") {
      if (JSON.parse(config.data).email === "earlier@example.com") {
        oldLoginRequest = config;
        return delayedLogin.promise;
      }
      return response(config, accountB);
    }
    return response(config, [journal(
      config.headers.get("Authorization") === "Bearer fixture-token-b" ? "Current account" : "Earlier account",
    )]);
  };

  const getSession = renderApp(form === "sign-in" ? "/" : "/register", adapter);
  if (form === "sign-in") {
    submitLogin("earlier@example.com");
  } else {
    for (const [label, value] of [
      [/^First Name/, "Fixture"],
      [/^Last Name/, "Writer"],
      [/^Email/, "earlier@example.com"],
      [/^Password/, "fixture-password"],
      [/^Confirm Password/, "fixture-password"],
    ] as const) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    fireEvent.click(screen.getByRole("button", { name: "Register" }));
  }
  await waitFor(() => expect(oldLoginRequest).toBeDefined());
  const [olderMutation] = queryClient.getMutationCache().getAll();

  if (form === "sign-in") {
    fireEvent.click(screen.getByRole("button", { name: "SIGN UP" }));
    await screen.findByLabelText(/^First Name/);
  }
  fireEvent.click(screen.getByRole("button", { name: "LOGIN" }));
  await screen.findByLabelText(/^Email/);
  submitLogin("current@example.com");
  await screen.findByText("Current account");
  const currentSession = getSession();

  await act(async () => delayedLogin.resolve(response(oldLoginRequest!, accountA)));
  await waitFor(() => expect(olderMutation.state.status).toBe("success"));
  expect(getSession().id).toBe(currentSession.id);
  expect(localStorage.getItem("userId")).toBe(accountB.userId);
  expect(screen.getByText("Current account")).toBeInTheDocument();
});

it("ignores a return destination outside the journal routes", async () => {
  const adapter: AxiosAdapter = async (config) => response(config, [journal("My journal")]);
  renderApp("/", adapter, accountA, "//example.invalid/journals/journal-1");

  expect(await screen.findByText("My journal")).toBeInTheDocument();
  expect(location.pathname).toBe("/");
});

it("ends an expired session once for concurrent protected 401s and resumes its journal", async () => {
  const detail = Promise.withResolvers<AxiosResponse>();
  const other = Promise.withResolvers<AxiosResponse>();
  let detailRequest: InternalAxiosRequestConfig | undefined;
  let otherRequest: InternalAxiosRequestConfig | undefined;
  let expiredDetailRequests = 0;
  const adapter: AxiosAdapter = async (config) => {
    const path = requestPath(config);
    if (path === "/auth/login") return response(config, accountB);
    if (config.headers.get("Authorization") === "Bearer fixture-token-b") {
      return response(config, journal("Journal after sign-in"));
    }
    if (path === "/journals/journal-1") {
      expiredDetailRequests++;
      detailRequest = config;
      return detail.promise;
    }
    otherRequest = config;
    return other.promise;
  };

  const cancel = vi.spyOn(queryClient, "cancelQueries");
  const getSession = renderApp(nextJournal, adapter, accountA);
  const request = api.getJournals(getSession().client).catch(() => undefined);
  await waitFor(() => {
    expect(detailRequest).toBeDefined();
    expect(otherRequest).toBeDefined();
  });
  await act(async () => {
    detail.reject(unauthorized(detailRequest!));
    other.reject(unauthorized(otherRequest!));
    await request;
  });

  expect(await screen.findAllByText(/session ended/i)).toHaveLength(1);
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(expiredDetailRequests).toBe(1);
  expect(location.pathname).toBe("/");
  submitLogin();
  expect(await screen.findByText("Journal after sign-in")).toBeInTheDocument();
  expect(location.pathname + location.search + location.hash).toBe(nextJournal);
});

it("ignores an earlier session's 401 and edit callback after the same account signs back in", async () => {
  const late401 = Promise.withResolvers<AxiosResponse>();
  const lateEdit = Promise.withResolvers<AxiosResponse>();
  const releaseCleanup = Promise.withResolvers<void>();
  let oldListRequest: InternalAxiosRequestConfig | undefined;
  let oldEditRequest: InternalAxiosRequestConfig | undefined;
  let listReads = 0;
  let editedName = "Fixture journal";
  const adapter: AxiosAdapter = async (config) => {
    const path = requestPath(config);
    if (path === "/auth/login") return response(config, accountA);
    if (path === "/journals") {
      if (++listReads === 1) {
        oldListRequest = config;
        return late401.promise;
      }
      return response(config, [journal("Current session journal")]);
    }
    expect(path).toBe("/journals/journal-1");
    if (config.method === "patch") {
      if (!oldEditRequest) {
        oldEditRequest = config;
        return lateEdit.promise;
      }
      editedName = JSON.parse(config.data).journalName;
      return response(config, {});
    }
    return response(config, journal(editedName));
  };

  const cancelQueries = queryClient.cancelQueries.bind(queryClient);
  vi.spyOn(queryClient, "cancelQueries").mockImplementation(async (...args) => {
    await cancelQueries(...args);
    await releaseCleanup.promise;
  });
  const invalidate = vi.spyOn(queryClient, "invalidateQueries");
  const getSession = renderApp("/journals/journal-1", adapter, accountA);
  await screen.findByText("Fixture journal");
  const originalSession = getSession();
  const request = api.getJournals(originalSession.client).catch(() => undefined);
  fireEvent.click(screen.getByRole("button", { name: "edit" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(/^Journal Name/), { target: { value: "Old edit" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Submit" }));
  await waitFor(() => expect(oldEditRequest).toBeDefined());
  expect(JSON.parse(oldEditRequest!.data)).toEqual({
    journalName: "Old edit", description: "Fixture description",
  });

  const [pendingEdit] = queryClient.getMutationCache().findAll({
    mutationKey: journalKeys.session(originalSession),
  });
  // Use browser navigation to leave the modal and trigger the actual logout route.
  act(() => {
    window.history.pushState(null, "", "/logout");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await screen.findByLabelText(/^Email/);
  submitLogin();
  await screen.findByText("Current session journal");
  const latestSession = getSession();
  expect(latestSession.id).not.toBe(originalSession.id);
  expect(latestSession.userId).toBe(originalSession.userId);

  await act(async () => {
    releaseCleanup.resolve();
    late401.reject(unauthorized(oldListRequest!));
    lateEdit.resolve(response(oldEditRequest!, {}));
    await request;
  });
  await waitFor(() => expect(pendingEdit.state.status).toBe("success"));
  expect(screen.queryByText(/session ended|successfully modified journal/i)).not.toBeInTheDocument();
  expect(screen.getByText("Current session journal")).toBeInTheDocument();
  expect(invalidate).not.toHaveBeenCalled();
  expect(queryClient.getQueriesData(journalKeys.session(originalSession))).toEqual([]);
  expect(queryClient.getQueryData(journalKeys.list(latestSession))).toBeDefined();
  expect(queryClient.getMutationCache().findAll({ mutationKey: journalKeys.session(originalSession) })).toEqual([]);
  expect(localStorage.getItem("token")).toBe(accountA.token);

  fireEvent.click(screen.getByText("Current session journal"));
  await screen.findByText("Fixture journal");
  fireEvent.click(screen.getByRole("button", { name: "edit" }));
  const currentDialog = screen.getByRole("dialog");
  fireEvent.change(within(currentDialog).getByLabelText(/^Journal Name/), {
    target: { value: "Current edit" },
  });
  fireEvent.click(within(currentDialog).getByRole("button", { name: "Submit" }));
  expect(await screen.findByText("Current edit")).toBeInTheDocument();
  expect(invalidate).toHaveBeenCalledWith({ queryKey: journalKeys.detail(latestSession, "journal-1") });
});

it("keeps a second tab's replacement credentials when the first tab ends its session", async () => {
  const adapter: AxiosAdapter = async (config) => response(config, [journal("First tab journal")]);
  const getSession = renderApp("/", adapter, accountA);
  await screen.findByText("First tab journal");
  const originalSession = getSession();
  act(() => {
    localStorage.setItem("token", accountB.token);
    localStorage.setItem("userId", accountB.userId);
    window.dispatchEvent(new StorageEvent("storage", { key: "userId", storageArea: localStorage }));
  });
  expect(await screen.findByText(/session ended/i)).toBeInTheDocument();
  expect(screen.queryByText("First tab journal")).not.toBeInTheDocument();
  expect(originalSession.isCurrent()).toBe(false);
  expect(localStorage.getItem("token")).toBe(accountB.token);
  expect(localStorage.getItem("userId")).toBe(accountB.userId);
});
