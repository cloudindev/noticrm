"use client";

// Opens the Google Picker (https://developers.google.com/drive/picker) and resolves with the ids of
// the files the user chose. Works with the drive.file scope: picking grants NotiCRM access to them.

type PickerDoc = { id: string };
type PickerData = { action: string; docs?: PickerDoc[] };
type PickerApi = {
  ViewId: { DOCS: string };
  Action: { PICKED: string; CANCEL: string };
  Feature: { MULTISELECT_ENABLED: string; SUPPORT_DRIVES: string };
  DocsView: new (viewId?: string) => { setIncludeFolders(v: boolean): unknown; setSelectFolderEnabled(v: boolean): unknown; setOwnedByMe?(v: boolean): unknown };
  DocsUploadView: new () => unknown;
  PickerBuilder: new () => PickerBuilder;
};
type PickerBuilder = {
  addView(v: unknown): PickerBuilder;
  enableFeature(f: string): PickerBuilder;
  setOAuthToken(t: string): PickerBuilder;
  setDeveloperKey(k: string): PickerBuilder;
  setAppId(id: string): PickerBuilder;
  setLocale(l: string): PickerBuilder;
  setTitle(t: string): PickerBuilder;
  setCallback(cb: (d: PickerData) => void): PickerBuilder;
  build(): { setVisible(v: boolean): void };
};
declare global {
  interface Window {
    gapi?: { load(name: string, cb: () => void): void };
    google?: { picker?: PickerApi };
  }
}

let loading: Promise<PickerApi> | null = null;

function loadPicker(): Promise<PickerApi> {
  if (window.google?.picker) return Promise.resolve(window.google.picker);
  loading ??= new Promise((resolve, reject) => {
    const done = () => window.gapi!.load("picker", () => (window.google?.picker ? resolve(window.google.picker) : reject(new Error("picker"))));
    if (window.gapi) return done();
    const s = document.createElement("script");
    s.src = "https://apis.google.com/js/api.js";
    s.async = true;
    s.onload = done;
    s.onerror = () => {
      loading = null;
      reject(new Error("No se pudo cargar Google Drive"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export async function pickDriveFiles(cfg: { token: string; apiKey: string; appId: string }): Promise<string[]> {
  const picker = await loadPicker();
  return new Promise((resolve) => {
    const view = new picker.DocsView(picker.ViewId.DOCS);
    view.setIncludeFolders(true);
    view.setSelectFolderEnabled(true);
    new picker.PickerBuilder()
      .addView(view)
      .addView(new picker.DocsUploadView())
      .enableFeature(picker.Feature.MULTISELECT_ENABLED)
      .enableFeature(picker.Feature.SUPPORT_DRIVES)
      .setOAuthToken(cfg.token)
      .setDeveloperKey(cfg.apiKey)
      .setAppId(cfg.appId)
      .setLocale("es")
      .setTitle("Elige archivos de Google Drive")
      .setCallback((d) => {
        if (d.action === picker.Action.PICKED) resolve((d.docs ?? []).map((x) => x.id));
        else if (d.action === picker.Action.CANCEL) resolve([]);
      })
      .build()
      .setVisible(true);
  });
}
