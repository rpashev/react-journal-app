import axios, { type AxiosInstance } from "axios";
import type { LoginInputState } from "../pages/Login";
import { apiBaseUrl } from "./api-config";
import type {
  EntryEditInputState,
  EntryInputState,
} from "../components/Entry/EntryFormDialog";
import type { DeleteEntryState, DeleteJournalState } from "../pages/SingleJournal";
import type {
  JournalEditInputState,
  JournalInputState,
} from "../components/Journal/JournalFormDialog";

const api = {
  login(inputs: LoginInputState) {
    return axios.post(`${apiBaseUrl}auth/login`, {
      email: inputs.email,
      password: inputs.password,
    });
  },

  register(formState: any) {
    //to be typed
    return axios.post(`${apiBaseUrl}auth/signup`, {
      ...formState,
    });
  },

  createJournal(axiosAuth: AxiosInstance, data: JournalInputState) {
    return axiosAuth.post("create-journal", data);
  },

  getJournal(axiosAuth: AxiosInstance, id: string, signal?: AbortSignal) {
    return axiosAuth.get(`/${id}`, { signal });
  },

  updateJournal(axiosAuth: AxiosInstance, data: JournalEditInputState) {
    const payload = {
      journalName: data.journalName,
      description: data.description,
    };
    return axiosAuth.patch(`/${data.journalId}`, payload);
  },

  deleteJournal(axiosAuth: AxiosInstance, data: DeleteJournalState) {
    return axiosAuth.delete(`/${data.journalId}`);
  },

  getJournals(axiosAuth: AxiosInstance, signal?: AbortSignal) {
    return axiosAuth.get(`${apiBaseUrl}journals`, { signal });
  },

  createEntry(axiosAuth: AxiosInstance, data: EntryInputState) {
    const payload = {
      title: data.title,
      body: data.body,
      date: data.date,
    };
    return axiosAuth.post(`/${data.id}/create-entry`, payload);
  },

  getEntry(axiosAuth: AxiosInstance, journalID: string, entryID: string) {
    return axiosAuth.get(`/${journalID}/${entryID}`);
  },

  editEntry(axiosAuth: AxiosInstance, data: EntryEditInputState) {
    const payload = { title: data.title, body: data.body };
    return axiosAuth.patch(`/${data.journalId}/${data.entryId}`, payload);
  },

  deleteEntry(axiosAuth: AxiosInstance, data: DeleteEntryState) {
    return axiosAuth.delete(`/${data.journalId}/${data.entryId}`);
  },
};

export default api;
