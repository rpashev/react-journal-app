import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import api from "../services/api";
import Login from "./Login";

vi.mock("../services/api-config", () => ({ apiBaseUrl: "https://example.invalid/" }));
vi.mock("../services/api", () => ({
  default: {
    login: vi.fn(async () => ({ data: { token: "fixture-token", userId: "fixture-user" } })),
  },
}));

it("submits a valid sign-in form", async () => {
  const user = userEvent.setup();
  const queryClient = new QueryClient();
  const login = vi.mocked(api.login);

  render(
    <QueryClientProvider client={queryClient}>
      <Login />
    </QueryClientProvider>,
  );

  const submit = screen.getByRole("button", { name: "Login" });
  expect(submit).toBeDisabled();
  await user.type(screen.getByLabelText(/email/i), "writer@example.com");
  await user.type(screen.getByLabelText(/password/i), "example-password");
  await user.click(submit);

  await waitFor(() =>
    expect(login.mock.calls[0]?.[0]).toEqual({
      email: "writer@example.com",
      password: "example-password",
    }),
  );
});
