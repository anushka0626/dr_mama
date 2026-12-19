import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
export type Account = { id: string; name: string; mobile: string };
type Reply = {
  patient?: Account | null;
  registration?: string;
  mockOtp?: string;
  token?: string;
  error?: string;
  resendAfter?: number;
};
const web = Platform.OS === "web";
const key = "dr_mama_local_session";
const host = web
  ? window.location.hostname
  : Platform.OS === "android"
    ? "10.0.2.2"
    : "127.0.0.1";
const base = process.env.EXPO_PUBLIC_API_URL || `http://${host}:4100`;
export async function request<T extends Reply>(
  path: string,
  method: string,
  body?: object,
  owner?: string,
): Promise<T> {
  const token = web ? null : await SecureStore.getItemAsync(key);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(base + "/api/auth/" + path, {
      method,
      credentials: web ? "include" : "omit",
      headers: {
        "Content-Type": "application/json",
        "X-Patient-Client": web ? "web" : "native",
        ...(owner ? { "X-Account-Id": owner } : {}),
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const data: T = await response.json();
    if (!response.ok) throw Error(data.error ?? "network");
    if (!web) {
      if (data.token) await SecureStore.setItemAsync(key, data.token);
      else if (data.patient === null) await SecureStore.deleteItemAsync(key);
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export function accountRequest(
  path: "request" | "verify" | "register" | "session" | "logout" | "account",
  body?: object,
) {
  return request<Reply>(
    path,
    path === "session" ? "GET" : path === "account" ? "DELETE" : "POST",
    body,
  );
}

export type Member = {
  id: string;
  active: boolean;
  name: string;
  relation: string;
  dob: string;
  gender: string;
  blood: string;
  address: string;
  emergency: string;
  history: string;
  photo: string;
};
export async function familyRequest(
  owner: string,
  action: "list" | "save" | "activate" | "remove" = "list",
  member?: Member,
) {
  const path =
    "family" +
    (member?.id ? "/" + member.id : "") +
    (action === "activate" ? "/activate" : "");
  const method =
    action === "list"
      ? "GET"
      : action === "remove"
        ? "DELETE"
        : action === "save" && member?.id
          ? "PUT"
          : "POST";
  const result = await request<Reply & { profiles: Member[] }>(
    path,
    method,
    action === "save" ? member : undefined,
    owner,
  );
  return result.profiles;
}
