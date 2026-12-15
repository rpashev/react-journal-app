import { useContext, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import AuthContext from "../context/user-context";
import SnackbarContext from "../context/snackbar-context";

const Logout = () => {
  const { showMessage } = useContext(SnackbarContext);
  const { logout } = useContext(AuthContext);
  const navigate = useNavigate();

  useEffect(() => {
    logout();
    navigate("/", { replace: true });
    showMessage("You logged out successfully!");
  }, [logout, navigate, showMessage]);

  return null;
};
export default Logout;
