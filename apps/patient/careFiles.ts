import { Platform } from "react-native";
import * as Picker from "expo-document-picker";
import { request } from "./account";

export type Attachment = { data: string; mime: string };
export async function chooseFile() {
  const selection = await Picker.getDocumentAsync({
    type: ["image/jpeg", "image/png", "application/pdf"],
    multiple: false,
    copyToCacheDirectory: true,
  });
  if (selection.canceled) return null;
  const file = selection.assets[0];
  try {
    if ((file.size ?? 0) > 5242880) throw Error("size");
    const mime = file.mimeType;
    if (!mime || !["image/jpeg", "image/png", "application/pdf"].includes(mime))
      throw Error("file");
    const data =
      Platform.OS === "web"
        ? file.base64?.split(",").pop()
        : await (
            await import("expo-file-system/legacy")
          ).readAsStringAsync(file.uri, { encoding: "base64" });
    if (!data) throw Error("file");
    if (data.length > 6990508) throw Error("size");
    return { data, mime };
  } finally {
    if (Platform.OS === "web") URL.revokeObjectURL(file.uri);
    else {
      const fs = await import("expo-file-system/legacy");
      if (fs.cacheDirectory && file.uri.startsWith(fs.cacheDirectory))
        await fs.deleteAsync(file.uri, { idempotent: true }).catch(() => {});
    }
  }
}
export async function fetchFile(owner: string, member: string, id: string) {
  return request<Attachment & { error?: string }>(
    "care/" + member + "/records/" + id,
    "GET",
    undefined,
    owner,
  );
}
export async function downloadFile(file: Attachment, preview = false) {
  const name =
    "prescription-" +
    Date.now() +
    "." +
    (file.mime === "application/pdf"
      ? "pdf"
      : file.mime === "image/jpeg"
        ? "jpg"
        : "png");
  if (Platform.OS === "web") {
    const bytes = Uint8Array.from(atob(file.data), (v) => v.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: file.mime }));
    const link = document.createElement("a");
    link.href = url;
    if (preview) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    } else link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  } else {
    const fs = await import("expo-file-system/legacy");
    const sharing = await import("expo-sharing");
    if (!fs.cacheDirectory || !(await sharing.isAvailableAsync()))
      throw Error("file");
    const path = fs.cacheDirectory + name;
    try {
      await fs.writeAsStringAsync(path, file.data, { encoding: "base64" });
      await sharing.shareAsync(path, { mimeType: file.mime });
    } finally {
      await fs.deleteAsync(path, { idempotent: true }).catch(() => {});
    }
  }
}
