// # Text records use separate localStorage namespaces; attachments use IndexedDB.
import { createWorkspace, validateWorkspace } from "./model.js";
export const PREFIX = "phd-command-center:v1:";
let dbPromise;
export function openFiles() {
  if (!dbPromise)
    dbPromise = new Promise((resolve, reject) => {
      const r = indexedDB.open("phd-command-center-files-v1", 1);
      r.onupgradeneeded = () => {
        if (!r.result.objectStoreNames.contains("files"))
          r.result.createObjectStore("files", { keyPath: "id" });
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => {
        dbPromise = null;
        reject(
          new Error(
            "File storage is unavailable. Check browser storage permissions.",
          ),
        );
      };
    });
  return dbPromise;
}
export async function fileTransaction(mode, operation) {
  const db = await openFiles();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("files", mode),
      request = operation(tx.objectStore("files"));
    tx.oncomplete = () => resolve(request?.result);
    tx.onerror = tx.onabort = () =>
      reject(tx.error || new Error("File storage transaction failed."));
  });
}
export const getFile = (id) => fileTransaction("readonly", (s) => s.get(id));
export const putFile = (record) =>
  fileTransaction("readwrite", (s) => s.put(record));
export const deleteFile = (id) =>
  fileTransaction("readwrite", (s) => s.delete(id));
export const getAllFiles = () => fileTransaction("readonly", (s) => s.getAll());
export async function restoreFiles(files) {
  await fileTransaction("readwrite", (store) => {
    for (const f of files) store.put(f);
  });
}
export function readWorkspace(name) {
  const raw = localStorage.getItem(PREFIX + name);
  if (!raw) return createWorkspace(name === "demo");
  try {
    return validateWorkspace(JSON.parse(raw));
  } catch (error) {
    throw new Error(
      `Your saved workspace could not be read: ${error.message} The original storage has been preserved.`,
    );
  }
}
export function saveWorkspace(name, data) {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(data));
    localStorage.setItem(PREFIX + "active", name);
  } catch {
    throw new Error(
      "Changes could not be saved. Browser storage may be full or disabled. Export a JSON backup before closing this page.",
    );
  }
}
export function referencedFileIds(data) {
  return new Set(
    [
      ...data.documents.map((d) => d.fileId),
      ...data.proposals.flatMap((p) => p.versions.map((v) => v.fileId)),
    ].filter(Boolean),
  );
}
