import axios from "axios";
import { apiBaseUrl } from "./api-config";

const axiosAuth = axios.create({
  baseURL: `${apiBaseUrl}journals`,
});

axiosAuth.interceptors.request.use(function (config) {
  const token = localStorage.getItem("token");
  config.headers.Authorization = `Bearer ` + token;
  config.headers.withCredentials = true;

  return config;
});

export default axiosAuth;
