import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContextProvider } from "./context/user-context";
import { SnackbarContextProvider } from "./context/snackbar-context";

const queryClient = new QueryClient();

const root = ReactDOM.createRoot(
  document.getElementById("root") as HTMLElement
);

root.render(
  <QueryClientProvider client={queryClient}>
    <AuthContextProvider>
      <SnackbarContextProvider>
        <App />
      </SnackbarContextProvider>
    </AuthContextProvider>
  </QueryClientProvider>
);
