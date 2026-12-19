import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { request } from "./account";

type AlertItem = {
  id: string;
  kind: "medicine" | "followup";
  member_id: string;
  due: string;
};
type Status = "on" | "off" | "limited" | "error";
const native = Platform.OS !== "web";
const prefix = "drmama-care-";
let queue = Promise.resolve();
const notifications = () => import("expo-notifications");

export async function enableAlerts() {
  if (!native) {
    if (!("Notification" in window)) return false;
    return (await Notification.requestPermission()) === "granted";
  }
  const api = await notifications();
  if (Platform.OS === "android")
    await api.setNotificationChannelAsync("care", {
      name: "Dr Mama",
      importance: api.AndroidImportance.HIGH,
    });
  return (await api.requestPermissionsAsync()).granted;
}

const message = (kind: AlertItem["kind"], lang: number) =>
  kind === "medicine"
    ? lang
      ? "Check your medicine reminder"
      : "औषधाची आठवण तपासा"
    : lang
      ? "Check your follow-up reminder"
      : "पुढील भेटीची आठवण तपासा";

async function reconcile(items: AlertItem[], lang: number): Promise<Status> {
  if (!native)
    return "Notification" in window && Notification.permission === "granted"
      ? "on"
      : "off";
  const api = await notifications();
  api.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  const existing = await api.getAllScheduledNotificationsAsync();
  const allowed = (await api.getPermissionsAsync()).granted;
  const future = items.filter((i) => Date.parse(i.due) > Date.now());
  const limit = Platform.OS === "ios" ? 60 : 400;
  const desired = new Map(
    (allowed ? future.slice(0, limit) : []).map((i) => [
      prefix + lang + "-" + i.id,
      i,
    ]),
  );
  for (const entry of existing) {
    if (!entry.identifier.startsWith(prefix)) continue;
    if (!desired.delete(entry.identifier))
      await api.cancelScheduledNotificationAsync(entry.identifier);
  }
  if (!allowed) return "off";
  for (const [identifier, i] of desired) {
    await api.scheduleNotificationAsync({
      identifier,
      content: {
        title: "Dr Mama",
        body: message(i.kind, lang),
        sound: "default",
      },
      trigger: {
        type: api.SchedulableTriggerInputTypes.DATE,
        date: new Date(i.due),
        channelId: "care",
      },
    });
  }
  return future.length > limit ? "limited" : "on";
}

export function useAlerts(
  owner: string | undefined,
  lang: number,
  refresh: number,
  ready: boolean,
) {
  const [version, setVersion] = useState(0);
  const [status, setStatus] = useState<Status>("off");
  const [items, setItems] = useState<AlertItem[]>([]);
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    if (!owner) setItems([]);
    async function sync() {
      try {
        const alerts = owner
          ? (
              await request<{ alerts: AlertItem[]; error?: string }>(
                "care/alerts",
                "GET",
                undefined,
                owner,
              )
            ).alerts
          : [];
        if (!live) return;
        setItems(alerts);
        queue = queue
          .then(async () => {
            if (live) {
              const next = await reconcile(alerts, lang);
              if (live) setStatus(next);
            }
          })
          .catch(() => {
            if (live) setStatus("error");
          });
      } catch {
        if (live) setStatus("error");
      }
    }
    void sync();
    return () => {
      live = false;
    };
  }, [owner, lang, version, refresh, ready]);
  useEffect(() => {
    if (!owner) return;
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      if (!native && status === "on") {
        for (const i of items) {
          const due = Date.parse(i.due);
          if (due > last && due <= now) {
            try {
              new Notification("Dr Mama", {
                body: message(i.kind, lang),
                tag: i.id,
              });
            } catch {
              setStatus("error");
            }
          }
        }
      }
      last = now;
      setClock(now);
    }, 10000);
    return () => clearInterval(timer);
  }, [items, status, lang, owner]);
  return {
    status,
    clock,
    due: items.filter(
      (i) =>
        Date.parse(i.due) <= clock &&
        (i.kind === "followup" ||
          new Date(Date.parse(i.due) + 19800000).toISOString().slice(0, 10) ===
            new Date(clock + 19800000).toISOString().slice(0, 10)),
    ),
    sync: () => setVersion((n) => n + 1),
  };
}
