import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Quill } from "react-quill";
import { expect, it, vi } from "vitest";
import AuthContext from "../../context/user-context";
import { createAuthenticatedClient } from "../../services/axios";
import { sanitizeEntryHtml } from "../../utils/sanitize-entry-html";
import EntryDetailsDialog from "./EntryDetailsDialog";
import EntryFormDialog from "./EntryFormDialog";

vi.mock("@mui/icons-material", () => ({ Close: () => null }));
vi.mock("../../services/api-config", () => ({ apiBaseUrl: "https://example.invalid/" }));
vi.mock("../../services/axios", () => ({
  createAuthenticatedClient: vi.fn(() => ({ patch: vi.fn(async () => ({})) })),
}));

const formattedBody = [
  '<h2 style="text-align: center;">Weekend notes</h2>',
  '<p><strong>Bold</strong> <em>Italic</em> <u>Underline</u> <s>Strike</s></p>',
  '<ol><li>First item</li><li class="ql-indent-1">Indented item</li></ol>',
  '<ul><li>Bullet item</li></ul>',
  '<p><span style="color: rgb(230, 0, 0); background-color: rgb(255, 255, 0);">Highlighted</span></p>',
  '<p><a href="https://example.com/notes" rel="noopener noreferrer" target="_blank">Reference</a></p>',
  '<p><br></p>',
].join("");

const unsafeBody = [
  '<p onclick="fixture">Body text</p>',
  '<script type="application/json">{}</script><style>p { display: none; }</style>',
  '<img src="https://example.invalid/image" onerror="fixture"><iframe></iframe>',
  '<p><a href="javascript:void(0)">Unsafe link</a></p>',
].join("");

const entry = {
  _id: "entry-1",
  title: "Test entry",
  date: "2026-12-01",
  body: formattedBody + unsafeBody,
};

it("preserves Quill HTML and blank lines", () => {
  expect(sanitizeEntryHtml(formattedBody)).toBe(formattedBody);
  expect(sanitizeEntryHtml('<p class="ql-align-right">&lt;note&gt;&nbsp;</p>')).toBe(
    '<p class="ql-align-right">&lt;note&gt;&nbsp;</p>',
  );
  expect(sanitizeEntryHtml(undefined)).toBe("");
});

it("keeps safe links and Quill styling while discarding unrelated attributes", () => {
  const content = document.createElement("div");
  content.innerHTML = sanitizeEntryHtml([
    '<p id="entry" data-extra="fixture" class="ql-indent-2 ql-align-right ql-editor other"',
    ' style="text-align: right; position: fixed; background-image: url(https://example.invalid/image);">Text</p>',
    '<a href="/reference#note" target="_blank" rel="opener">Reference</a>',
    '<a href="mailto:writer@example.com">Email</a><a href="tel:+15550100">Phone</a>',
    '<a href="data:text/plain,fixture">Data link</a>',
  ].join(""));

  const paragraph = content.querySelector("p");
  expect(paragraph).toHaveAttribute("class", "ql-indent-2 ql-align-right");
  expect(paragraph).toHaveAttribute("style", "text-align: right;");
  expect(paragraph).not.toHaveAttribute("id");
  expect(paragraph).not.toHaveAttribute("data-extra");
  const [reference, email, phone, dataLink] = content.querySelectorAll("a");
  expect(reference).toHaveAttribute("href", "/reference#note");
  expect(reference).toHaveAttribute("target", "_blank");
  expect(reference).toHaveAttribute("rel", "noopener noreferrer");
  expect(email).toHaveAttribute("href", "mailto:writer@example.com");
  expect(phone).toHaveAttribute("href", "tel:+15550100");
  expect(dataLink).not.toHaveAttribute("href");
});

it("renders only sanitized stored HTML in the reader", () => {
  render(<EntryDetailsDialog entry={entry} open handleClose={vi.fn()} />);

  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByRole("heading", { name: "Weekend notes", level: 2 }))
    .toHaveStyle({ textAlign: "center" });
  const indentedItem = within(dialog).getByText("Indented item");
  expect(indentedItem).toHaveClass("ql-indent-1");
  expect(indentedItem.closest(".ql-editor")).toBeInTheDocument();
  expect(within(dialog).getByRole("link", { name: "Reference" }))
    .toHaveAttribute("href", "https://example.com/notes");
  expect(within(dialog).getByText("Unsafe link")).not.toHaveAttribute("href");
  expect(dialog.querySelector("script, style, img, iframe, [onclick]")).toBeNull();
});

it("sanitizes stored HTML before loading Quill and keeps the edit payload shape", async () => {
  const clipboard = vi.spyOn(Quill.import("modules/clipboard").prototype, "convert");
  const queryClient = new QueryClient();
  const isCurrent = () => true;
  const client = createAuthenticatedClient("fixture-token", isCurrent, vi.fn());
  try {
    render(
      <QueryClientProvider client={queryClient}>
        <AuthContext.Provider
          value={{
            session: { id: 1, userId: "fixture-user", client, isCurrent },
            isLoggedIn: true,
            sessionExpired: false,
            login: vi.fn(),
            logout: vi.fn(),
          }}
        >
          <EntryFormDialog entry={entry} open journalId="journal-1" handleClose={vi.fn()} />
        </AuthContext.Provider>
      </QueryClientProvider>,
    );

    const bodyForQuill = formattedBody + "<p>Body text</p><p><a>Unsafe link</a></p>";
    expect(clipboard).toHaveBeenCalledWith(bodyForQuill);

    const dialog = screen.getByRole("dialog");
    const editor = dialog.querySelector(".ql-editor");
    expect(editor?.querySelector("h2")).toHaveStyle({ textAlign: "center" });
    expect(editor?.querySelector("ol li.ql-indent-1")).toHaveTextContent("Indented item");
    expect(editor?.querySelector("span[style]")).toHaveStyle({
      color: "rgb(230, 0, 0)",
      backgroundColor: "rgb(255, 255, 0)",
    });
    expect(editor?.querySelector("a")).toHaveAttribute("href", "https://example.com/notes");

    const editedBody = editor?.innerHTML;
    fireEvent.change(screen.getByLabelText(/entry title/i), { target: { value: "Edited title" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => {
      expect(client.patch).toHaveBeenCalledWith("/journal-1/entry-1", {
        title: "Edited title",
        body: editedBody,
      });
    });
  } finally {
    clipboard.mockRestore();
    queryClient.clear();
  }
});
