import { useContext } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import "./App.css";
import Navigation from "./components/Layout/Navigation";
import AuthContext from "./context/user-context";
import JournalsList from "./pages/JournalsList";
import Login from "./pages/Login";
import Logout from "./pages/Logout";
import Register from "./pages/Register";
import SingleJournal from "./pages/SingleJournal";
import React from "react";
import SnackbarMessage from "./components/UI/SnackbarMessage";

function HomeRoute() {
  const { session } = useContext(AuthContext);
  const { state } = useLocation();

  if (!session) return <Login />;

  const returnTo: unknown = state?.returnTo;
  if (typeof returnTo === "string" && /^\/journals\/[^/?#\\]+\/?(?:[?#].*)?$/i.test(returnTo)) {
    return <Navigate to={returnTo} replace />;
  }
  return <JournalsList key={session.id} />;
}

function JournalRoute() {
  const { session } = useContext(AuthContext);
  const { pathname, search, hash } = useLocation();

  if (!session) {
    return <Navigate to="/" replace state={{ returnTo: pathname + search + hash }} />;
  }
  return <SingleJournal key={session.id} />;
}

function App() {
  const { isLoggedIn } = useContext(AuthContext);

  return (
    <BrowserRouter>
      <Navigation />
      <Routes>
        <Route path="/" element={<HomeRoute />} />
        <Route
          path="/logout"
          element={isLoggedIn ? <Logout /> : <Navigate to="/" replace />}
        />
        <Route
          path="/register"
          element={!isLoggedIn ? <Register /> : <Navigate to="/" />}
        />
        <Route path="/journals/:journalId" element={<JournalRoute />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
      <SnackbarMessage />
    </BrowserRouter>
  );
}

export default App;
