import { Care, type Tab } from "./Care";
import { useAlerts } from "./alerts";
import { ClipboardList, Bell } from "lucide-react-native";
import {
  ChooseSlot,
  ReviewVisit,
  Visits,
  Receipt,
  type Draft,
  type Visit,
} from "./Appointments";
import { Avatar, FamilyList, MemberForm, PatientChip } from "./Family";
import { familyRequest, type Member } from "./account";
import AccountScreen from "./AccountScreen";
import { type Account, accountRequest } from "./account";
import {
  Favourite,
  ClinicActions,
  FilterPanel,
  Locate,
  DistanceLabel,
} from "./DiscoveryControls";
import { initialFilters, refine, type Point } from "./discovery";
import React, { useState, useEffect } from "react";
import {
  Linking,
  ActivityIndicator,
  AppState,
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Storage from "@react-native-async-storage/async-storage";
import { useFonts } from "expo-font";
import {
  CalendarDays,
  ArrowLeft,
  ArrowRight,
  MapPin,
  House,
  HeartPulse,
  Heart,
  Microscope,
  Eye,
  ScanLine,
  Venus,
  Bone,
  Baby,
  Search,
  SlidersHorizontal,
  History,
  Settings,
  ChevronDown,
  Stethoscope,
  Hospital,
  Check,
  ChevronRight,
  Type,
  Languages,
  UserRound,
  Trash2,
  Square,
  Phone,
  Clock,
  IndianRupee,
  MapPinned,
  Share2,
  LucideIcon,
} from "lucide-react-native";
import { Fort, Mark, teal } from "./Brand";
import { useResource, type Catalog, type Provider } from "./directory";
import {
  fonts,
  Label,
  Button,
  Field,
  VoiceButton,
  Preferences,
  stone,
  sage,
  s,
  muted,
} from "./ui";

type Page =
  | "splash"
  | "language"
  | "home"
  | "nearby"
  | "recent"
  | "family"
  | "member"
  | "care"
  | "booking"
  | "review"
  | "visits"
  | "receipt"
  | "account"
  | "settings"
  | "area"
  | "voice"
  | "confirm"
  | "results"
  | "detail"
  | "saved"
  | "size";
const initial = {
  lang: 0,
  area: 0,
  scale: 1,
  saved: [] as number[],
  recent: [] as number[],
};
const key = "dr-mama-ui-v1";
export default function App() {
  return (
    <SafeAreaProvider>
      <Patient />
    </SafeAreaProvider>
  );
}
function SpecialtyIcon({
  index,
  large = false,
}: {
  index: number;
  large?: boolean;
}) {
  const Icon =
    [
      Stethoscope,
      Stethoscope,
      HeartPulse,
      Bone,
      Baby,
      Hospital,
      Stethoscope,
      Microscope,
      ScanLine,
      Eye,
      Venus,
    ][index] ?? Stethoscope;
  const [color, backgroundColor] = [
    ["", ""],
    [teal, sage],
    ["#9F4146", "#FBE6E2"],
    ["#345F85", "#E4EFF7"],
    ["#885126", "#F7EAD5"],
    ["#495A86", "#E8E9F6"],
  ][index] ?? [teal, sage];
  const size = large ? 98 : 54;
  return (
    <View
      style={[
        s.icon,
        {
          backgroundColor,
          width: size,
          height: size,
          borderRadius: large ? 49 : 17,
        },
      ]}
    >
      <Icon size={large ? 50 : 29} color={color} />
    </View>
  );
}
function Patient() {
  const [loaded, error] = useFonts(fonts);
  const [patient, setPatient] = useState<Account | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [editing, setEditing] = useState<Member | null>(null);
  const [familyError, setFamilyError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const owner = patient?.id;
  const activeMember = members.find((member) => member.active);
  const [prefs, setPrefs] = useState(initial);
  const { lang, scale, area, recent } = prefs;
  const [stack, setStack] = useState<Page[]>(["splash"]);
  const page = stack[stack.length - 1];
  const scroll = React.useRef<ScrollView | null>(null);
  const [careTab, setCareTab] = useState<Tab>("history");
  const [restored, setRestored] = useState(false);
  const alerts = useAlerts(
    owner,
    lang,
    refresh,
    page !== "splash" && (restored || !!owner),
  );
  const pendingAlerts = alerts.due.filter(
    (e) => e.member_id === activeMember?.id,
  );
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState(0);
  const [specialty, setSpecialty] = useState(0);
  const [origin, setOrigin] = useState<Point | null>(null);
  const [extra, setExtra] = useState(initialFilters);
  const [advanced, setAdvanced] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);
  function resetExtra() {
    setExtra(initialFilters);
    setAdvanced(false);
  }
  const count = (Object.keys(extra) as (keyof typeof extra)[]).filter(
    (k) => extra[k] !== initialFilters[k],
  ).length;
  const savedList = useResource<Provider[]>(
    page === "saved" && prefs.saved.length
      ? "providers?ids=" + prefs.saved.join(",")
      : null,
  );
  const [filters, setFilters] = useState(false);
  const listY = React.useRef(0);
  const restoreY = React.useRef(0);
  const [booking, setBooking] = useState<Draft | null>(null);
  const [receipt, setReceipt] = useState<Visit | null>(null);
  const [current, setCurrent] = useState(0);
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const { width, height } = useWindowDimensions();
  const desktop = Platform.OS === "web" && width > 580;
  const compact = height < 760 || width < 360;
  const t = (mr: string, en: string) => (lang ? en : mr);
  const catalog = useResource<Catalog>("catalog");
  const areas: string[][] = [];
  const specialties: string[][] = [["सर्व", "All"]];
  for (const item of catalog.data?.areas ?? []) areas[item.id] = item.name;
  for (const item of catalog.data?.specialties ?? [])
    specialties[item.id] = item.name;
  const selectedArea = areas[area] ?? areas.find(Boolean);
  const activeArea = areas.indexOf(selectedArea);
  const resultsPage = page === "nearby" || page === "results";
  const path =
    resultsPage && selectedArea
      ? `providers?area=${origin ? "pilot" : activeArea}&kind=${["all", "doctor", "hospital"][kind]}&specialty=${specialty}&q=${encodeURIComponent(query.trim())}`
      : null;
  const results = useResource<Provider[]>(path, query ? 180 : 0);
  const history = useResource<Provider[]>(
    page === "recent" && recent.length
      ? "providers?ids=" + recent.join(",")
      : null,
  );
  const detail = useResource<Provider>(
    page === "detail" ? "providers/" + current : null,
  );
  function pending(resource: { error?: number; retry: () => void }) {
    return resource.error ? (
      <View style={s.card}>
        <Label>
          {resource.error === 404
            ? t("नोंद उपलब्ध नाही", "Listing unavailable")
            : t("सर्व्हरशी संपर्क झाला नाही", "Could not connect to the directory")}
        </Label>
        <Button
          outline
          title={t("पुन्हा प्रयत्न करा", "Retry")}
          onPress={resource.retry}
        />
      </View>
    ) : (
      <View style={[s.center, { padding: 20 }]}>
        <ActivityIndicator color={teal} />
        <Label>{t("माहिती आणत आहोत…", "Loading…")}</Label>
      </View>
    );
  }
  const go = (p: Page) => setStack((old) => [...old, p]);
  const back = () =>
    setStack((old) => (old.length > 1 ? old.slice(0, -1) : old));
  const change = (values: Partial<typeof initial>) => {
    const next = { ...prefs, ...values };
    setPrefs(next);
    Storage.setItem(
      patient ? key + "-" + patient.id : key,
      JSON.stringify(next),
    ).catch(() => setStorageError(true));
  };
  async function switchAccount(next: Account | null, deleted = false) {
    const nextKey = next ? key + "-" + next.id : key;
    let stored = {};
    try {
      if (deleted && patient) await Storage.removeItem(key + "-" + patient.id);
      stored = JSON.parse((await Storage.getItem(nextKey)) ?? "{}");
    } catch {
      setStorageError(true);
    }
    const updated = { ...initial, lang, area, scale, ...stored };
    setPrefs(updated);
    setMembers([]);
    setEditing(null);
    setFamilyError(false);
    setPatient(next);
    setRestored(true);
    setOrigin(null);
    setQuery("");
    resetExtra();
    setSpecialty(0);
    setKind(0);
    const resume = !!next && stack[stack.length - 2] === "booking";
    if (!resume) {
      setBooking(null);
      setReceipt(null);
    }
    setStack(resume ? stack.slice(0, -1) : ["home", "settings"]);
    await Storage.setItem(nextKey, JSON.stringify(updated)).catch(() =>
      setStorageError(true),
    );
  }
  useEffect(() => {
    let active = true;
    Promise.all([
      accountRequest("session")
        .then((data) => {
          if (active) setRestored(true);
          return data.patient ?? null;
        })
        .catch(() => null),
      Storage.getItem(key).catch(() => null),
      new Promise((r) => setTimeout(r, 1550)),
    ]).then(async ([account, guest]) => {
      const saved = account
        ? await Storage.getItem(key + "-" + account.id).catch(() => null)
        : guest;
      if (!active) return;
      setPatient(account);
      if (saved) {
        try {
          setPrefs({ ...initial, ...JSON.parse(saved) });
          setStack(["home"]);
          return;
        } catch {
          setStorageError(true);
        }
      }
      setStack(["language"]);
    });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (stack.length < 2) return false;
      back();
      return true;
    });
    return () => listener.remove();
  }, [stack.length]);
  function familyChanged(rows: Member[]) {
    alerts.sync();
    setMembers(rows);
    setFamilyError(false);
    const self = rows.find((p) => p.relation === "self");
    if (self)
      setPatient((prev) => (prev ? { ...prev, name: self.name } : null));
  }
  useEffect(() => {
    if (!owner) return;
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") setRefresh((n) => n + 1);
    });
    return () => listener.remove();
  }, [owner]);
  useEffect(() => {
    if (!owner) return;
    let active = true;
    setFamilyError(false);
    familyRequest(owner)
      .then((rows) => {
        if (active) familyChanged(rows);
      })
      .catch((e) => {
        if (!active) return;
        if (e.message === "expired") void switchAccount(null);
        else setFamilyError(true);
      });
    return () => {
      active = false;
    };
  }, [owner, refresh]);
  const titles: Record<Page, string> = {
    booking: booking?.previous
      ? t("वेळ बदला", "Reschedule")
      : t("भेट ठरवा", "Book appointment"),
    visits: t("माझ्या भेटी", "My appointments"),
    review: t("भेट तपासा", "Review appointment"),
    receipt: t("भेटीचा तपशील", "Appointment details"),
    care: t("आरोग्य नोंदी", "Health records"),
    family: t("माझे कुटुंब", "Family profiles"),
    member: editing?.id
      ? t("प्रोफाइल बदला", "Edit profile")
      : t("सदस्य जोडा", "Add family member"),
    splash: "Dr Mama",
    language: t("भाषा निवडा", "Language"),
    home: "Dr Mama",
    nearby: t("जवळचे", "Nearby"),
    saved: t("आवडते", "Favourites"),
    recent: t("मागील नोंदी", "Recent activity"),
    account: patient
      ? t("माझे खाते", "My account")
      : t("लॉग इन किंवा नोंदणी", "Sign in or register"),
    settings: t("माझे प्रोफाइल", "My profile"),
    area: t("ठिकाण निवडा", "Choose area"),
    voice: t("बोलून सांगा", "Voice search"),
    confirm: t("मजकूर तपासा", "Check your words"),
    results: t("शोध परिणाम", "Search results"),
    detail: t("तपशील", "Details"),
    size: t("अक्षरांचा आकार", "Text size"),
  };
  function browse(type = 0, term = "") {
    resetExtra();
    setQuery(term);
    setFilters(false);
    setKind(type);
    setSpecialty(0);
    go("results");
  }
  function open(id: number) {
    restoreY.current = listY.current;
    setCurrent(id);
    setNotice(false);
    change({ recent: [id, ...recent.filter((x) => x !== id)].slice(0, 10) });
    go("detail");
  }
  const location = (
    <Pressable
      accessibilityRole="button"
      onPress={() => go("area")}
      style={[
        s.row,
        {
          alignSelf: "center",
          backgroundColor: "#EFE9DC",
          minHeight: 48,
          paddingHorizontal: 19,
          borderRadius: 26,
        },
      ]}
    >
      <MapPin size={20} color={teal} />
      <Label size={16}>
        {origin
          ? t("माझ्या जवळ • दोन्ही परिसर", "Near me · Both areas")
          : selectedArea?.[lang] + t(", पुणे", ", Pune")}
      </Label>
      <ChevronDown size={18} color={teal} />
    </Pressable>
  );
  function row(
    icon: LucideIcon,
    title: string,
    action: () => void,
    description?: string,
  ) {
    const Icon = icon;
    return (
      <Pressable
        accessibilityRole="button"
        onPress={action}
        style={({ pressed }) => [
          s.row,
          { minHeight: 63, opacity: pressed ? 0.65 : 1, paddingVertical: 7 },
        ]}
      >
        <Icon color={teal} size={26} />
        <View style={s.fill}>
          <Label bold left>
            {title}
          </Label>
          {description && (
            <Label left size={15} color={muted}>
              {description}
            </Label>
          )}
        </View>
        <ChevronRight color={teal} />
      </Pressable>
    );
  }
  const sample = t(
    "नमुना माहिती • प्रत्यक्ष सेवा उपलब्ध नाही",
    "Sample listings • Demo only",
  );
  function heart(d: Provider) {
    const saved = prefs.saved.includes(d.id);
    return (
      <Favourite
        name={d.name[lang]}
        saved={saved}
        toggle={() =>
          change({
            saved: saved
              ? prefs.saved.filter((x) => x !== d.id)
              : [d.id, ...prefs.saved],
          })
        }
      />
    );
  }
  function cards(items: Provider[]) {
    return items.map((d) => {
      return (
        <View key={d.id} style={s.card}>
          <View style={s.row}>
            <Pressable
              style={s.fill}
              accessibilityRole="button"
              onPress={() => open(d.id)}
            >
              <View style={s.row}>
                <SpecialtyIcon index={d.specialty} />
                <View style={s.fill}>
                  <Label left bold size={19}>
                    {d.name[lang]}
                  </Label>
                  <Label size={16} left>
                    {specialties[d.specialty][lang]}
                  </Label>
                </View>
              </View>
            </Pressable>
            {heart(d)}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("तपशील", "Details") + " " + d.name[lang]}
            onPress={() => open(d.id)}
            style={{ gap: 8 }}
          >
            <DistanceLabel item={d} origin={origin} />
            <View
              style={[
                s.row,
                {
                  borderTopWidth: 1,
                  borderColor: sage,
                  paddingTop: 10,
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                },
              ]}
            >
              {d.address &&
                (!origin || d.landmark !== d.address.split(",")[0]) && (
                  <View
                    style={[
                      s.row,
                      { justifyContent: "flex-start", width: "100%" },
                    ]}
                  >
                    <MapPin size={18} color={teal} />
                    <Label left size={16}>
                      {d.address.split(",")[0]}
                    </Label>
                  </View>
                )}
              {d.unverified ? (
                <Label size={15} color={muted}>
                  {t("पडताळणी बाकी", "Unverified")}
                </Label>
              ) : (
                <View style={[s.row, { gap: 5 }]}>
                  <Clock size={17} color={muted} />
                  <Label size={15} color={muted}>
                    {d.hours}
                  </Label>
                </View>
              )}
              {(d.fee ?? d.demo_fee) != null && (
                <Label size={17} bold color={teal}>
                  {d.fee === null ? t("नमुना ", "Demo ") : ""}₹
                  {d.fee ?? d.demo_fee}
                </Label>
              )}
            </View>
            {d.sample && items.some((other) => !other.sample) && (
              <Label size={15}>{t("नमुना माहिती", "Sample listing")}</Label>
            )}
            {(page === "recent" || page === "saved" || origin !== null) && (
              <Label left color={muted} size={15}>
                {areas[d.area][lang]}
              </Label>
            )}
          </Pressable>
        </View>
      );
    });
  }
  function content() {
    if (!intro && page !== "language" && page !== "account" && !catalog.data)
      return pending(catalog);
    if (!intro && catalog.data && !selectedArea)
      return <Label>{t("परिसर उपलब्ध नाही", "No areas available")}</Label>;
    switch (page) {
      case "splash":
        return (
          <View style={[s.fill, s.center, { paddingBottom: 85 }]}>
            <Mark size={138} />
            <Label bold color={teal} size={49}>
              Dr Mama
            </Label>
            <Label size={20} color={teal}>
              Your health, closer to home.
            </Label>
          </View>
        );
      case "language":
        return (
          <View
            style={[
              s.fill,
              s.stack,
              {
                justifyContent: "center",
                paddingBottom: stack.length === 1 ? 100 : 0,
              },
            ]}
          >
            <View style={[s.center, { marginBottom: 18 }]}>
              <Mark size={78} />
              <Label bold size={32}>
                {t("नमस्कार!", "Hello!")}
              </Label>
              <Label bold size={22}>
                {t("Dr Mama मध्ये आपले स्वागत आहे.", "Welcome to Dr Mama.")}
              </Label>
            </View>
            <Label size={17}>भाषा निवडा / Select language</Label>
            {["मराठी", "English"].map((title, i) => (
              <Button
                key={i}
                title={title}
                selected={lang === i}
                outline={lang !== i}
                onPress={() =>
                  stack.length === 1
                    ? setPrefs({ ...prefs, lang: i })
                    : change({ lang: i })
                }
              />
            ))}
            <View style={{ height: 8 }} />
            <Button
              icon={ArrowRight}
              title={t("पुढे जा", "Continue")}
              onPress={() => {
                change({ lang });
                stack.length === 1 ? setStack(["home"]) : back();
              }}
            />
          </View>
        );
      case "home":
        return (
          <>
            {location}
            {patient && (
              <>
                <PatientChip active={activeMember} open={() => go("family")} />
                <Button
                  small
                  outline
                  icon={pendingAlerts.length ? Bell : ClipboardList}
                  title={
                    pendingAlerts.length
                      ? t("आठवणी", "Reminders") +
                        " (" +
                        pendingAlerts.length +
                        ")"
                      : titles.care
                  }
                  onPress={() => {
                    setCareTab(pendingAlerts[0]?.kind ?? "history");
                    go("care");
                  }}
                />
              </>
            )}
            <View>
              <Label bold color={teal} size={compact ? 20 : 23}>
                {t("नमस्कार!", "Hello!")}
              </Label>
              <Label bold size={24}>
                {t("काय त्रास होत आहे?", "How can we help you?")}
              </Label>
            </View>
            <VoiceButton
              title={t("बोलून सांगा", "Speak now")}
              onPress={() => go("voice")}
            />
            <View style={s.row}>
              <View
                style={{ flex: 1, height: 1, backgroundColor: "#BCCAC0" }}
              />
              <Label size={15} color={muted}>
                {t("किंवा", "or")}
              </Label>
              <View
                style={{ flex: 1, height: 1, backgroundColor: "#BCCAC0" }}
              />
            </View>
            <Field
              edit
              hint={t("डॉक्टरचे नाव किंवा शाखा", "Doctor or specialty")}
              value={query}
              update={setQuery}
              submit={() => browse(1, query)}
            />
            <Button
              icon={Search}
              title={t("डॉक्टर शोधा", "Find doctors")}
              onPress={() => browse(1, query)}
            />
            <View style={[s.row, { alignItems: "stretch" }]}>
              {[Stethoscope, Hospital].map((Icon, i) => (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    s.tile,
                    { opacity: pressed ? 0.7 : 1 },
                  ]}
                  onPress={() => browse(i + 1)}
                >
                  <Icon size={33} color={teal} />
                  <Label bold>
                    {i
                      ? t("रुग्णालये", "Hospitals")
                      : t("सर्व डॉक्टर", "All doctors")}
                  </Label>
                </Pressable>
              ))}
            </View>
          </>
        );
      case "area":
        return (
          <View style={[s.stack, { marginTop: 36 }]}>
            <View style={[s.center, { paddingVertical: 24 }]}>
              <MapPinned color={teal} size={70} />
              <Label bold size={24}>
                {t("पुण्यातील परिसर निवडा", "Choose your area in Pune")}
              </Label>
            </View>
            <Locate
              choose={(point) => {
                setOrigin(point);
                setExtra({ ...extra, sort: "nearest" });
                back();
              }}
            />
            {areas.map((a, i) => (
              <Button
                key={i}
                title={a[lang]}
                selected={!origin && activeArea === i}
                outline={!!origin || activeArea !== i}
                onPress={() => {
                  setOrigin(null);
                  setExtra({ ...extra, radius: 0 });
                  change({ area: i });
                  back();
                }}
              />
            ))}
          </View>
        );
      case "voice":
        return (
          <View style={[s.fill, s.center]}>
            <Label size={24} bold>
              {t("आवाज शोधाचे प्रात्यक्षिक", "Voice search preview")}
            </Label>
            <VoiceButton
              title={t("नमुना पहा", "Try sample")}
              onPress={() => {
                setDraft(t("अस्थिरोग", "Orthopaedic"));
                go("confirm");
              }}
            />
            <View style={[s.row, { gap: 5, height: 65 }]}>
              {[
                8, 14, 23, 16, 34, 25, 45, 18, 55, 40, 25, 38, 16, 24, 10, 15,
                6,
              ].map((v, i) => (
                <View
                  key={i}
                  style={{
                    width: 4,
                    height: v,
                    borderRadius: 3,
                    backgroundColor: teal,
                  }}
                />
              ))}
            </View>
            <View style={s.note}>
              <Label>
                {t(
                  "आवाज रेकॉर्ड केला जात नाही. नमुना मजकूर वापरून पहा.",
                  "No audio is recorded. Try a sample transcript.",
                )}
              </Label>
            </View>
            <Button
              outline
              icon={Square}
              title={t("बंद करा", "Close")}
              onPress={back}
            />
          </View>
        );
      case "confirm":
        return (
          <View style={[s.fill, s.stack, { justifyContent: "center" }]}>
            <Label size={24} bold>
              {t("हे बरोबर आहे का?", "Is this correct?")}
            </Label>
            <Field
              edit
              hint={t("मजकूर बदला", "Edit text")}
              value={draft}
              update={setDraft}
              submit={() => browse(0, draft)}
            />
            <Button
              title={t("होय, शोधा", "Yes, search")}
              icon={Check}
              onPress={() => browse(0, draft)}
            />
            <Button
              outline
              title={t("पुन्हा प्रयत्न करा", "Try again")}
              onPress={back}
            />
          </View>
        );
      case "nearby":
      case "results": {
        const items =
          results.data && refine(results.data, extra, origin, prefs.saved, now);
        return (
          <>
            {location}
            <Field
              hint={t("नाव किंवा विशेषता", "Name or specialty")}
              value={query}
              update={setQuery}
              submit={() => {}}
            />
            <View
              style={[
                s.row,
                { backgroundColor: sage, borderRadius: 18, padding: 4, gap: 2 },
              ]}
            >
              {[
                t("सर्व", "All"),
                t("डॉक्टर", "Doctors"),
                t("रुग्णालये", "Hospitals"),
              ].map((title, i) => (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  accessibilityState={{ selected: kind === i }}
                  onPress={() => {
                    setKind(i);
                    setSpecialty(0);
                    setFilters(false);
                  }}
                  style={[
                    s.icon,
                    {
                      flex: i ? 1.45 : 1,
                      borderRadius: 15,
                      paddingVertical: 6,
                      backgroundColor: kind === i ? teal : "transparent",
                    },
                  ]}
                >
                  <Label
                    bold
                    size={compact ? 14 : 16}
                    color={kind === i ? "white" : teal}
                  >
                    {title}
                  </Label>
                </Pressable>
              ))}
            </View>
            {kind !== 2 && (
              <View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: filters }}
                  onPress={() => setFilters(!filters)}
                  style={[s.row, { minHeight: 48 }]}
                >
                  <SlidersHorizontal size={21} color={teal} />
                  <View style={s.fill}>
                    <Label left bold color={teal}>
                      {specialty
                        ? specialties[specialty][lang]
                        : t("शाखा निवडा", "Choose specialty")}
                    </Label>
                  </View>
                  <ChevronDown
                    color={teal}
                    style={{
                      transform: [{ rotate: filters ? "180deg" : "0deg" }],
                    }}
                  />
                </Pressable>
                {filters && (
                  <View style={{ gap: 6 }}>
                    {specialties.map((spec, i) =>
                      i === 5 ? null : (
                        <Pressable
                          key={i}
                          accessibilityRole="button"
                          accessibilityState={{ selected: specialty === i }}
                          style={[
                            s.row,
                            {
                              backgroundColor: specialty === i ? sage : "white",
                              borderRadius: 14,
                              minHeight: 52,
                              paddingHorizontal: 14,
                            },
                          ]}
                          onPress={() => {
                            setSpecialty(i);
                            setFilters(false);
                          }}
                        >
                          <View style={s.fill}>
                            <Label left>{spec[lang]}</Label>
                          </View>
                          {specialty === i && <Check color={teal} />}
                        </Pressable>
                      ),
                    )}
                  </View>
                )}
              </View>
            )}
            <Button
              small
              outline
              icon={SlidersHorizontal}
              title={
                t("अधिक पर्याय", "Filters") + (count ? " (" + count + ")" : "")
              }
              onPress={() => {
                setAdvanced(!advanced);
                setFilters(false);
              }}
            />
            {advanced && (
              <FilterPanel
                gps={!!origin}
                onLocate={() => go("area")}
                value={extra}
                onChange={setExtra}
                done={() => setAdvanced(false)}
              />
            )}
            {origin && (
              <Label size={15} color={muted}>
                {t(
                  "दिलेल्या ठिकाणापर्यंतचे अंदाजे सरळ अंतर",
                  "Approximate straight-line distance to each named landmark",
                )}
              </Label>
            )}
            {!items ? (
              pending(results)
            ) : (
              <>
                <View
                  style={[
                    s.row,
                    { justifyContent: "space-between", flexWrap: "wrap" },
                  ]}
                >
                  <Label bold size={17}>
                    {items.length}{" "}
                    {t("निकाल", items.length === 1 ? "result" : "results")}
                  </Label>
                  <Label size={15} color={muted}>
                    {items.length > 0 && items.every((d) => d.sample)
                      ? t("नमुना माहिती", "Sample listings")
                      : ""}
                  </Label>
                </View>
                {items.length ? (
                  cards(items)
                ) : (
                  <View style={s.card}>
                    <Label bold>
                      {t("काहीही सापडले नाही", "No matches found")}
                    </Label>
                    <Button
                      outline
                      title={t("सर्व दाखवा", "Show all")}
                      onPress={() => {
                        resetExtra();
                        setQuery("");
                        setKind(0);
                        setSpecialty(0);
                      }}
                    />
                  </View>
                )}
              </>
            )}
          </>
        );
      }
      case "detail": {
        const d = detail.data;
        if (!d) return pending(detail);
        return (
          <>
            <View style={[s.center, { paddingVertical: 12 }]}>
              <View
                style={[
                  s.row,
                  { width: "100%", justifyContent: "space-between" },
                ]}
              >
                <View style={s.icon} />
                <SpecialtyIcon index={d.specialty} large />
                {heart(d)}
              </View>
              <Label bold size={25}>
                {d.name[lang]}
              </Label>
              <Label color={teal}>
                {[specialties[d.specialty][lang], d.degree]
                  .filter(Boolean)
                  .join(" • ")}
              </Label>
            </View>
            <View style={s.card}>
              <View style={[s.row, { justifyContent: "flex-start" }]}>
                <MapPin color={teal} />
                <View style={s.fill}>
                  <Label left bold>
                    {d.address?.split(",")[0] ?? areas[d.area][lang]}
                  </Label>
                  <Label size={16} left color={muted}>
                    {d.address?.split(",").slice(1).join(",").trim() ||
                      t("पुणे", "Pune")}
                  </Label>
                  <DistanceLabel item={d} origin={origin} />
                </View>
              </View>
              <View style={[s.row, { justifyContent: "flex-start" }]}>
                <Clock color={teal} />
                <View style={s.fill}>
                  <Label left bold>
                    {t("नोंदवलेली वेळ", "Listed hours")}
                  </Label>
                  <Label left size={16} color={muted}>
                    {d.hours}
                  </Label>
                </View>
              </View>
              <View style={[s.row, { justifyContent: "flex-start" }]}>
                <IndianRupee color={teal} />
                <Label>
                  {d.fee === null && d.demo_fee != null
                    ? t("नमुना तपासणी शुल्क", "Demo consultation fee") +
                      " ₹" +
                      d.demo_fee
                    : d.fee === null
                      ? t("शुल्क नमूद केलेले नाही", "Fee not listed")
                      : t("तपासणी शुल्क", "Consultation fee") + " ₹" + d.fee}
                </Label>
              </View>
            </View>
            {!!d.languages.length && (
              <Label size={15} color={muted}>
                {t("भाषा • ", "Languages · ")}
                {d.languages.length
                  ? d.languages.join(", ")
                  : t("माहिती उपलब्ध नाही", "Not listed")}
              </Label>
            )}
            {(d.unverified || d.sample) && (
              <View style={s.note}>
                <Label size={16}>
                  {d.unverified
                    ? t(
                        "पडताळणी बाकी. जाण्यापूर्वी पत्ता आणि वेळ तपासा.",
                        "Unverified listing. Confirm the address and hours before visiting.",
                      )
                    : notice
                      ? t(
                          "नमुना नोंदींसाठी कॉल, नकाशा आणि शेअर उपलब्ध नाहीत.",
                          "Calls, directions and sharing are unavailable for sample listings.",
                        )
                      : sample}
                </Label>
              </View>
            )}
            {!d.sample && !d.hospital && (
              <Button
                icon={CalendarDays}
                title={t("भेट ठरवा", "Book appointment")}
                onPress={() => {
                  setBooking({
                    listing_id: d.id,
                    doctor: d.name,
                    address: d.address ?? areas[d.area][lang],
                    start: "",
                    memberId: "",
                  });
                  go("booking");
                }}
              />
            )}
            {!d.sample ? (
              <>
                {d.phones?.map((phone, i) => {
                  const dial =
                    phone.length === 10
                      ? "+91" + phone
                      : phone.length === 8
                        ? "+9120" + phone
                        : phone;
                  return (
                    <View style={{ gap: 4 }} key={phone}>
                      {phone.length === 7 && (
                        <Label size={15} color={muted}>
                          {t(
                            "जुना स्थानिक क्रमांक • अंक तपासा",
                            "Older local number · Check digits",
                          )}
                        </Label>
                      )}
                      <Button
                        outline={i !== 0}
                        icon={Phone}
                        title={t("फोन करा", "Call") + "  " + phone}
                        onPress={() => {
                          setNotice(false);
                          Linking.openURL("tel:" + dial).catch(() =>
                            setNotice(true),
                          );
                        }}
                      />
                    </View>
                  );
                })}
                <ClinicActions
                  item={d}
                  specialty={specialties[d.specialty][lang]}
                />
                {notice && (
                  <Label>
                    {t(
                      "फोन अ‍ॅप उघडले नाही. वरचा क्रमांक वापरा.",
                      "Could not open a dialer. Use the number above.",
                    )}
                  </Label>
                )}
                <Label size={15} color={muted}>
                  {d.source_file} · {t("पृष्ठ", "page")} {d.source_page}
                </Label>
              </>
            ) : (
              <>
                <Button
                  icon={Phone}
                  title={t("फोन करा", "Call clinic")}
                  onPress={() => setNotice(true)}
                />
                <View
                  style={{
                    flexDirection: scale > 1 || compact ? "column" : "row",
                    gap: 10,
                  }}
                >
                  <View style={{ flexGrow: 1 }}>
                    <Button
                      outline
                      icon={MapPinned}
                      title={t("नकाशात पहा", "View map")}
                      onPress={() => setNotice(true)}
                    />
                  </View>
                  <View style={{ flexGrow: 1 }}>
                    <Button
                      outline
                      icon={Share2}
                      title={t("शेअर करा", "Share")}
                      onPress={() => setNotice(true)}
                    />
                  </View>
                </View>
              </>
            )}
          </>
        );
      }
      case "saved":
        if (prefs.saved.length && !savedList.data) return pending(savedList);
        return savedList.data?.length ? (
          <>{cards(savedList.data)}</>
        ) : (
          <View style={[s.fill, s.center]}>
            <Heart color={teal} size={52} />
            <Label>
              {t(
                "आवडते डॉक्टर जतन करण्यासाठी हृदयावर टॅप करा.",
                "Tap the heart on a listing to save it here.",
              )}
            </Label>
            <Button
              title={t("डॉक्टर शोधा", "Find doctors")}
              onPress={() => browse(1)}
            />
          </View>
        );
      case "recent":
        if (recent.length && !history.data) return pending(history);
        return history.data?.length ? (
          <>
            {history.data.every((d) => d.sample) && (
              <Label size={15}>{sample}</Label>
            )}
            {cards(history.data)}
            <Button
              outline
              title={t("इतिहास पुसा", "Clear history")}
              icon={Trash2}
              onPress={() => change({ recent: [] })}
            />
          </>
        ) : (
          <View style={[s.fill, s.center]}>
            <History size={56} color={teal} />
            <Label>
              {t(
                "तुम्ही पाहिलेले डॉक्टर आणि रुग्णालये येथे दिसतील.",
                "Doctors and hospitals you view will appear here.",
              )}
            </Label>
            <Button
              title={t("डॉक्टर शोधा", "Find doctors")}
              onPress={() => browse(1)}
            />
          </View>
        );
      case "care":
        if (!owner || !activeMember)
          return familyError ? (
            <Button
              title={t("पुन्हा प्रयत्न करा", "Retry")}
              onPress={() => setRefresh((n) => n + 1)}
            />
          ) : (
            <ActivityIndicator color={teal} />
          );
        return (
          <Care
            key={activeMember.id}
            owner={owner}
            patient={activeMember}
            initial={careTab}
            expired={() => void switchAccount(null)}
            alerts={alerts}
            switchMember={() => go("family")}
            top={() => scroll.current?.scrollTo({ y: 0, animated: false })}
            book={(clinic, requested) => {
              setBooking({
                ...clinic,
                requested,
                start: "",
                memberId: activeMember.id,
              });
              go("booking");
            }}
          />
        );
      case "booking":
        return (
          booking && (
            <ChooseSlot
              draft={booking}
              members={members}
              owner={owner}
              change={setBooking}
              review={() => go("review")}
              login={() => go("account")}
              failed={familyError}
              retryFamily={() => setRefresh((n) => n + 1)}
            />
          )
        );
      case "review":
        return (
          owner &&
          booking && (
            <ReviewVisit
              owner={owner}
              expired={() => void switchAccount(null)}
              draft={booking}
              member={members.find((m) => m.id === booking.memberId)}
              back={back}
              visits={() => setStack(["home", "visits"])}
              done={(v) => {
                setReceipt(v);
                setStack(["home", "visits", "receipt"]);
              }}
            />
          )
        );
      case "receipt":
        return (
          receipt && (
            <Receipt visit={receipt} moved={!!booking?.previous} open={back} />
          )
        );
      case "visits":
        return (
          owner && (
            <Visits
              owner={owner}
              expired={() => void switchAccount(null)}
              browse={() => browse(1)}
              move={(v) => {
                setBooking({
                  listing_id: v.listing_id,
                  doctor: v.doctor,
                  address: v.address,
                  previous: v,
                  start: "",
                  memberId: v.member_id,
                });
                go("booking");
              }}
            />
          )
        );
      case "family":
        return (
          patient && (
            <FamilyList
              owner={patient.id}
              profiles={members}
              changed={familyChanged}
              expired={() => void switchAccount(null)}
              failed={familyError}
              retry={() => setRefresh((n) => n + 1)}
              edit={(profile) => {
                setEditing(profile);
                go("member");
              }}
            />
          )
        );
      case "member":
        return (
          patient &&
          editing && (
            <MemberForm
              owner={patient.id}
              member={editing}
              expired={() => void switchAccount(null)}
              changed={(rows) => {
                familyChanged(rows);
                setEditing(null);
                back();
              }}
            />
          )
        );
      case "account":
        return (
          <AccountScreen
            patient={patient}
            complete={switchAccount}
            cancel={back}
          />
        );
      case "settings":
        return (
          <>
            <View style={[s.center, { paddingVertical: 22 }]}>
              {patient && members[0] ? (
                <Avatar member={members[0]} size={84} />
              ) : (
                <UserRound size={64} color={teal} />
              )}
              <Label bold size={24}>
                {patient?.name ?? t("अतिथी वापरकर्ता", "Guest user")}
              </Label>
              {patient && <Label color={muted}>+91 {patient.mobile}</Label>}
            </View>
            {patient && (
              <>
                {activeMember && (
                  <Label color={teal} bold>
                    {t("रुग्ण • ", "Patient · ") + activeMember.name}
                  </Label>
                )}
                <Button
                  icon={ClipboardList}
                  title={titles.care}
                  onPress={() => {
                    setCareTab("history");
                    go("care");
                  }}
                />
                <Button
                  outline
                  icon={CalendarDays}
                  title={titles.visits}
                  onPress={() => go("visits")}
                />
                <Button
                  outline
                  title={titles.family}
                  onPress={() => go("family")}
                />
              </>
            )}
            <Button
              outline={!!patient}
              icon={UserRound}
              title={titles.account}
              onPress={() => go("account")}
            />
            <View style={s.card}>
              {row(
                Languages,
                t("भाषा", "Language"),
                () => go("language"),
                t("मराठी", "English"),
              )}
              {row(
                Type,
                t("अक्षरांचा आकार", "Text size"),
                () => go("size"),
                Math.round(scale * 100) + "%",
              )}
              {row(
                MapPin,
                t("माझे ठिकाण", "My location"),
                () => go("area"),
                selectedArea?.[lang],
              )}
              {row(Heart, titles.saved, () => go("saved"))}
              {row(History, t("मागील नोंदी", "Recent activity"), () =>
                go("recent"),
              )}
            </View>
            <Label size={15} color={muted}>
              {t(
                "तुमच्या आवडी आणि इतिहास या उपकरणावर जतन केले जातात.",
                "Preferences and history are stored on this device.",
              )}
            </Label>
          </>
        );
      case "size":
        return (
          <>
            <View style={[s.card, { marginVertical: 20 }]}>
              <Label bold size={23}>
                {t("नमस्कार!", "Hello!")}
              </Label>
              <Label>{t("जवळचे डॉक्टर शोधा", "Find nearby doctors")}</Label>
            </View>
            {[1, 1.15, 1.3].map((v, i) => (
              <Button
                key={i}
                selected={scale === v}
                outline={scale !== v}
                title={
                  [
                    t("सामान्य", "Standard"),
                    t("मोठा", "Large"),
                    t("खूप मोठा", "Extra large"),
                  ][i]
                }
                onPress={() => change({ scale: v })}
              />
            ))}
          </>
        );
    }
  }
  const tabs: [Page, LucideIcon, string][] = [
    ["home", House, t("मुख्य", "Home")],
    ["nearby", MapPin, t("जवळचे", "Nearby")],
    ["recent", History, t("मागील", "Recent")],
  ];
  const intro =
    page === "splash" || (page === "language" && stack.length === 1);
  return (
    <Preferences.Provider value={{ lang, scale, loaded: loaded && !error }}>
      <View
        style={[
          s.fill,
          {
            backgroundColor: "#DAE5DF",
            alignItems: "center",
            justifyContent: "center",
          },
        ]}
      >
        <View
          style={[
            {
              width: "100%",
              backgroundColor: intro ? stone : teal,
              overflow: "hidden",
            },
            desktop
              ? {
                  maxWidth: 440,
                  height: Math.min(920, height - 32),
                  borderRadius: 28,
                  boxShadow: "0 16px 60px rgba(28,62,54,0.18)",
                }
              : { flex: 1 },
          ]}
        >
          <StatusBar barStyle={intro ? "dark-content" : "light-content"} />
          <SafeAreaView edges={["top"]} style={s.fill}>
            {!intro && (
              <View
                style={[
                  s.row,
                  { paddingHorizontal: 15, minHeight: 66, paddingVertical: 5 },
                ]}
              >
                {stack.length > 1 ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={back}
                    style={[s.row, { minHeight: 48, gap: 4 }]}
                  >
                    <ArrowLeft color="white" />
                    <Label size={15} color="white">
                      {t("मागे", "Back")}
                    </Label>
                  </Pressable>
                ) : (
                  <Mark size={37} light />
                )}
                <View style={s.fill}>
                  <Label
                    size={page === "home" ? 25 : 20}
                    left
                    color="white"
                    bold
                  >
                    {titles[page]}
                  </Label>
                </View>
                {["home", "nearby", "results", "recent"].includes(page) && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={titles.saved}
                    style={s.icon}
                    onPress={() => go("saved")}
                  >
                    <Heart
                      color="white"
                      size={25}
                      fill={prefs.saved.length ? "white" : "transparent"}
                    />
                  </Pressable>
                )}
                {patient && page === "home" && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={titles.visits}
                    style={s.icon}
                    onPress={() => go("visits")}
                  >
                    <CalendarDays color="white" size={25} />
                  </Pressable>
                )}
                {stack.length === 1 && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t("सेटिंग्ज", "Settings")}
                    style={s.icon}
                    onPress={() => go("settings")}
                  >
                    <Settings size={27} color="white" />
                  </Pressable>
                )}
              </View>
            )}
            <SafeAreaView
              edges={["bottom"]}
              style={[s.fill, { backgroundColor: stone }]}
            >
              {intro && <Fort />}
              {storageError && (
                <Label>
                  {t("बदल जतन झाले नाहीत", "Could not save changes")}
                </Label>
              )}
              <ScrollView
                key={page}
                ref={(node) => {
                  scroll.current = node;
                  if (
                    node &&
                    restoreY.current &&
                    ["results", "nearby", "recent", "saved"].includes(page)
                  ) {
                    const y = restoreY.current;
                    restoreY.current = 0;
                    requestAnimationFrame(() =>
                      node.scrollTo({ y, animated: false }),
                    );
                  }
                }}
                scrollEventThrottle={32}
                onScroll={(e) => {
                  if (["results", "nearby", "recent", "saved"].includes(page))
                    listY.current = e.nativeEvent.contentOffset.y;
                }}
                onLayout={() => {
                  if (page === "detail") listY.current = 0;
                }}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{
                  flexGrow: 1,
                  paddingHorizontal: compact ? 14 : 20,
                  paddingVertical: compact ? 10 : 16,
                  gap:
                    page === "home"
                      ? compact
                        ? 7
                        : 11
                      : page === "results" || page === "nearby"
                        ? 10
                        : 15,
                  justifyContent:
                    page === "home" ? "space-evenly" : "flex-start",
                }}
              >
                {content()}
              </ScrollView>
              {tabs.some(([p]) => p === page) && (
                <View
                  style={[
                    s.row,
                    {
                      backgroundColor: "white",
                      borderTopWidth: 1,
                      borderColor: "#D5DCD7",
                      paddingHorizontal: 10,
                    },
                  ]}
                >
                  {tabs.map(([p, Icon, title]) => (
                    <Pressable
                      key={p}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: p === page }}
                      style={[
                        s.fill,
                        s.icon,
                        {
                          gap: 3,
                          paddingVertical: 8,
                          borderBottomWidth: 4,
                          borderColor: p === page ? teal : "transparent",
                        },
                      ]}
                      onPress={() => {
                        setFilters(false);
                        resetExtra();
                        setQuery("");
                        setKind(0);
                        setSpecialty(0);
                        setStack(p === "home" ? ["home"] : ["home", p]);
                      }}
                    >
                      <Icon
                        size={25}
                        color={p === page ? teal : muted}
                        strokeWidth={p === page ? 2.8 : 2}
                      />
                      <Label
                        size={15}
                        bold={p === page}
                        color={p === page ? teal : muted}
                      >
                        {title}
                      </Label>
                    </Pressable>
                  ))}
                </View>
              )}
            </SafeAreaView>
          </SafeAreaView>
        </View>
      </View>
    </Preferences.Provider>
  );
}
