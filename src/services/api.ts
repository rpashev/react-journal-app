import axios from "axios";
import type { LoginInputState } from "../pages/Login";
import { apiBaseUrl } from "./api-config";
import axiosAuth from "./axios";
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

  createJournal(data: JournalInputState) {
    return axiosAuth.post("create-journal", data);
  },

  getJournal(id: string | undefined) {
    return axiosAuth.get(`/${id}`);
  },

  updateJournal(data: JournalEditInputState) {
    const payload = {
      journalName: data.journalName,
      description: data.description,
    };
    return axiosAuth.patch(`/${data.journalId}`, payload);
  },

  deleteJournal(data: DeleteJournalState) {
    return axiosAuth.delete(`/${data.journalId}`);
  },

  getJournals() {
    return axiosAuth.get(`${apiBaseUrl}journals`);
  },

  createEntry(data: EntryInputState) {
    const payload = {
      title: data.title,
      body: data.body,
      date: data.date,
    };
    return axiosAuth.post(`/${data.id}/create-entry`, payload);
  },

  getEntry(journalID: string, entryID: string) {
    return axiosAuth.get(`/${journalID}/${entryID}`);
  },

  editEntry(data: EntryEditInputState) {
    const payload = { title: data.title, body: data.body };
    return axiosAuth.patch(`/${data.journalId}/${data.entryId}`, payload);
  },

  deleteEntry(data: DeleteEntryState) {
    return axiosAuth.delete(`/${data.journalId}/${data.entryId}`);
  },
};

export default api;
