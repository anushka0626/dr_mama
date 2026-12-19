import { useEffect, useState } from "react";
import { Platform } from "react-native";

export type Provider = {
  id: number;
  name: string[];
  area: number;
  specialty: number;
  degree: string;
  hours: string;
  fee: number | null;
  demo_fee: number | null;
  phones?: string[];
  address: string | null;
  source_file: string | null;
  source_page: number | null;
  unverified: boolean;
  hospital: boolean;
  sample: boolean;
  windows: number[][];
  languages: string[];
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
};
type Entry = { id: number; name: string[] };
export type Catalog = { areas: Entry[]; specialties: Entry[] };
const host = Platform.OS === "android" ? "10.0.2.2" : "127.0.0.1";
export const base = (
  process.env.EXPO_PUBLIC_API_URL || `http://${host}:4100`
).replace(/\/+$/, "");

export function useResource<T>(path: string | null, delay = 0) {
  const [attempt, retry] = useState(0);
  const [state, setState] = useState<{
    path: string;
    data?: T;
    error?: number;
  }>();
  useEffect(() => {
    if (!path) return;
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(base + "/api/" + path, {
          signal: controller.signal,
        });
        if (!response.ok) {
          if (active) setState({ path, error: response.status });
          return;
        }
        const data: T = await response.json();
        if (active) setState({ path, data });
      } catch {
        if (active) setState({ path, error: 503 });
      } finally {
        clearTimeout(timeout);
      }
    }, delay);
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(timeout);
      controller.abort();
    };
  }, [path, attempt, delay]);
  const current = state?.path === path ? state : undefined;
  return {
    data: current?.data,
    error: current?.error,
    retry: () => {
      setState(undefined);
      retry((x) => x + 1);
    },
  };
}
