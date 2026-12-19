import React, { useState, useContext, useEffect } from "react";
import { View, Pressable, Platform, Linking, Share, Text } from "react-native";
import * as Location from "expo-location";
import {
  LocateFixed,
  MapPinned,
  Navigation,
  Share2,
  MessageCircle,
  Heart,
  Copy,
} from "lucide-react-native";
import { Preferences, Label, Button, s, muted, sage } from "./ui";
import { teal } from "./Brand";
import {
  initialFilters,
  mapUrl,
  km,
  type Filters,
  type Point,
} from "./discovery";
import type { Provider } from "./directory";

function useLanguage() {
  const { lang } = useContext(Preferences);
  return (mr: string, en: string) => (lang ? en : mr);
}

export function Locate({ choose }: { choose: (point: Point) => void }) {
  const t = useLanguage();
  const [state, setState] = useState("idle");
  const alive = React.useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  async function locate() {
    if (state === "waiting") return;
    setState("waiting");
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const point = await Promise.race([
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("timeout")), 20000);
        }),
        (async () => {
          if (Platform.OS === "web") {
            return new Promise<Point>((resolve, reject) =>
              navigator.geolocation.getCurrentPosition(
                (p) =>
                  resolve({
                    latitude: p.coords.latitude,
                    longitude: p.coords.longitude,
                  }),
                reject,
                { timeout: 15000, maximumAge: 60000, enableHighAccuracy: true },
              ),
            );
          }
          const permission = await Location.requestForegroundPermissionsAsync();
          if (!permission.granted || !alive.current) throw Error("denied");
          const { coords } = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.High,
          });
          return { latitude: coords.latitude, longitude: coords.longitude };
        })(),
      ]);
      if (alive.current) choose(point);
    } catch {
      if (alive.current) setState("failed");
    } finally {
      clearTimeout(timer);
    }
  }
  return (
    <View style={s.stack}>
      <Button
        icon={LocateFixed}
        title={
          state === "waiting"
            ? t("स्थान शोधत आहोत…", "Locating…")
            : t("माझे स्थान वापरा", "Use my location")
        }
        onPress={locate}
      />
      <Label color={muted} size={15}>
        {state === "failed"
          ? t(
              "स्थान मिळाले नाही. परवानगी तपासा किंवा परिसर निवडा.",
              "Location unavailable. Check permissions or choose an area below.",
            )
          : t(
              "दोन्ही परिसरांतील अंतर या उपकरणावर मोजले जाते. तुमचे स्थान जतन होत नाही.",
              "Compare both areas. Your location stays on this device for this session.",
            )}
      </Label>
    </View>
  );
}

export function FilterPanel({
  value,
  onChange,
  gps,
  onLocate,
  done,
}: {
  value: Filters;
  onChange: (v: Filters) => void;
  gps: boolean;
  onLocate: () => void;
  done: () => void;
}) {
  const t = useLanguage();
  const any = t("सर्व", "Any");
  function group(
    key: keyof Filters,
    title: string,
    choices: [string | number | boolean, string][],
  ) {
    return (
      <View style={{ gap: 7 }}>
        <Label left bold>
          {title}
        </Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
          {choices.map(([v, label]) => {
            const selected = value[key] === v;
            return (
              <Pressable
                key={String(v)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => onChange({ ...value, [key]: v })}
                style={[
                  s.icon,
                  {
                    paddingHorizontal: 13,
                    borderRadius: 15,
                    backgroundColor: selected ? teal : sage,
                  },
                ]}
              >
                <Label size={15} color={selected ? "white" : teal}>
                  {label}
                </Label>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }
  return (
    <View style={s.card}>
      {group("sort", t("क्रम", "Sort by"), [
        [
          "nearest",
          gps ? t("जवळचे प्रथम", "Nearest first") : t("मूळ क्रम", "Default"),
        ],
        ["price", t("कमी शुल्क", "Lowest fee")],
        ["name", t("नाव", "Name")],
      ])}
      {group("price", t("कमाल शुल्क • नमुना", "Maximum fee · demo"), [
        [0, any],
        [400, "₹400"],
        [600, "₹600"],
        [800, "₹800"],
      ])}
      {group("hours", t("दिलेल्या वेळेनुसार", "Listed hours"), [
        ["", any],
        ["now", t("आत्ताची वेळ", "Current hour")],
        ["morning", t("सकाळ", "Morning")],
        ["afternoon", t("दुपार", "Afternoon")],
        ["evening", t("संध्याकाळ", "Evening")],
      ])}
      <Label left size={15} color={muted}>
        {t(
          "वार दिलेले नाहीत. जाण्यापूर्वी फोन करा.",
          "Pune time. Working days are unknown. Call to confirm.",
        )}
      </Label>
      {gps ? (
        group("radius", t("कमाल अंदाजे अंतर", "Approximate radius"), [
          [0, any],
          [1, "1 km"],
          [3, "3 km"],
          [5, "5 km"],
          [10, "10 km"],
        ])
      ) : (
        <Button
          small
          outline
          icon={LocateFixed}
          title={t("अंतरासाठी स्थान निवडा", "Use GPS for distance")}
          onPress={onLocate}
        />
      )}
      {gps && (
        <Label left size={15} color={muted}>
          {t(
            "अंतर माहीत नसलेले दवाखाने या मर्यादेत दिसणार नाहीत.",
            "Radius excludes listings without coordinates.",
          )}
        </Label>
      )}
      {group("language", t("डॉक्टरांची भाषा", "Spoken language"), [
        ["", any],
        ["mr", "मराठी"],
        ["hi", "हिन्दी"],
        ["en", "English"],
      ])}
      <Label left size={15} color={muted}>
        {t(
          "फक्त नोंदवलेल्या भाषा वापरल्या जातात.",
          "Choose a language to see only doctors who have listed it.",
        )}
      </Label>
      {group("saved", t("यादी", "Show"), [
        [false, t("सर्व", "All listings")],
        [true, t("आवडते", "Favourites only")],
      ])}
      <Button title={t("निकाल पहा", "View results")} onPress={done} />
      <Button
        outline
        title={t("सर्व फिल्टर काढा", "Reset filters")}
        onPress={() => onChange(initialFilters)}
      />
    </View>
  );
}

export function Favourite({
  saved,
  toggle,
  name,
}: {
  saved: boolean;
  toggle: () => void;
  name: string;
}) {
  const t = useLanguage();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: saved }}
      accessibilityLabel={
        (saved
          ? t("आवडत्यांतून काढा", "Remove favourite")
          : t("आवडते म्हणून जतन करा", "Save favourite")) +
        " " +
        name
      }
      onPress={toggle}
      style={[
        s.icon,
        { borderRadius: 24, backgroundColor: saved ? "#FBE6E2" : sage },
      ]}
    >
      <Heart
        size={23}
        color={saved ? "#993E43" : teal}
        fill={saved ? "#993E43" : "transparent"}
      />
    </Pressable>
  );
}

export function DistanceLabel({
  item,
  origin,
}: {
  item: Provider;
  origin: Point | null;
}) {
  const t = useLanguage();
  if (!origin || item.sample) return null;
  const n = km(item, origin);
  return (
    <Label left size={15} color={muted}>
      {n == null
        ? t("अंतर उपलब्ध नाही", "Distance unavailable")
        : (n < 0.1 ? "<0.1" : "≈ " + n.toFixed(1)) +
          t(" किमी • ", " km · ") +
          (item.landmark ?? t("दवाखाना", "Clinic"))}
    </Label>
  );
}

export function ClinicActions({
  item,
  specialty,
}: {
  item: Provider;
  specialty: string;
}) {
  const { lang } = useContext(Preferences);
  const t = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState("");
  if (!item.address || item.sample) return null;
  const message = [
    item.name[lang],
    specialty,
    item.address,
    item.phones?.join(", "),
    t("जाण्यापूर्वी माहिती तपासा.", "Please confirm details before visiting."),
    mapUrl(item),
  ]
    .filter(Boolean)
    .join("\n");
  const open = (url: string) =>
    Linking.openURL(url).catch(() =>
      setStatus(t("लिंक उघडली नाही", "Could not open link")),
    );
  async function share() {
    try {
      if (Platform.OS !== "web") await Share.share({ message });
      else if (navigator.share) await navigator.share({ text: message });
      else {
        await navigator.clipboard.writeText(message);
        setStatus(t("माहिती कॉपी केली", "Clinic details copied"));
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        setStatus(t("खालील माहिती कॉपी करा", "Copy the details below"));
    }
  }
  return (
    <View style={{ gap: 10 }}>
      <Button
        icon={Navigation}
        title={t("दिशा पहा", "Get directions")}
        outline
        onPress={() => open(mapUrl(item, true))}
      />
      <View style={[s.row, { flexWrap: "wrap" }]}>
        <View style={{ flexGrow: 1 }}>
          <Button
            small
            outline
            icon={MapPinned}
            title={t("नकाशा", "Map")}
            onPress={() => open(mapUrl(item))}
          />
        </View>
        <View style={{ flexGrow: 1 }}>
          <Button
            small
            outline
            icon={Share2}
            title={t("शेअर करा", "Share")}
            onPress={() => setExpanded(!expanded)}
          />
        </View>
      </View>
      {expanded && (
        <View style={s.card}>
          <Text selectable style={{ fontSize: 16, color: teal }}>
            {message}
          </Text>
          <Button
            icon={MessageCircle}
            title="WhatsApp"
            onPress={() =>
              open("https://wa.me/?text=" + encodeURIComponent(message))
            }
          />
          <Button
            outline
            icon={Platform.OS === "web" && !navigator.share ? Copy : Share2}
            title={
              Platform.OS === "web" && !navigator.share
                ? t("कॉपी करा", "Copy details")
                : t("इतर पर्याय", "More options")
            }
            onPress={share}
          />
        </View>
      )}
      {!!status && <Label color={muted}>{status}</Label>}
    </View>
  );
}
