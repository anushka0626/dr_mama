import React, { useState, useContext, useEffect } from "react";
import {
  View,
  TextInput,
  Pressable,
  Image,
  ActivityIndicator,
  Platform,
} from "react-native";
import {
  CalendarClock,
  Pill,
  FileText,
  History,
  Plus,
  Paperclip,
  Bell,
  Download,
  Trash2,
  Check,
  CalendarDays,
} from "lucide-react-native";
import { Label, s, Button, Preferences, muted, ink, sage } from "./ui";
import { teal } from "./Brand";
import { request, type Member } from "./account";
import { enableAlerts, type useAlerts } from "./alerts";
import {
  chooseFile,
  fetchFile,
  downloadFile,
  type Attachment,
} from "./careFiles";
import { useResource, type Provider } from "./directory";
import type { Clinic } from "./Appointments";

export type Tab = "history" | "rx" | "followup" | "medicine";
type Entry = {
  id: string;
  doctor: string;
  visited: string;
  notes: string;
  mime: string | null;
};
type Event = { id: string; due: string; state: "pending" | "done" | "skipped" };
type Plan = {
  id: string;
  kind: "medicine" | "followup";
  title: string;
  starts: string;
  days: number;
  times: string[];
  instructions: string;
  record_id: string | null;
  events: Event[];
};
type Timeline = {
  records: Entry[];
  plans: Plan[];
  visits: (Clinic & { id: string; starts_at: string })[];
  error?: string;
};
type Props = {
  owner: string;
  patient: Member;
  expired: () => void;
  book: (clinic: Clinic, requested?: string) => void;
  switchMember: () => void;
  alerts: ReturnType<typeof useAlerts>;
  top: () => void;
  initial: Tab;
};
const ist = (ms: number) => new Date(ms + 19800000).toISOString().slice(0, 10);
const display = (d: string) => d.split("-").reverse().join("/");
const digits = (value: string) =>
  value
    .replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406))
    .replace(/\D/g, "");
function emptyForm() {
  return {
    title: "",
    date: display(ist(Date.now())),
    notes: "",
    days: "1",
    times: [""],
    record: "",
    file: null as Attachment | null,
  };
}
export function Care({
  owner,
  patient,
  expired,
  book,
  switchMember,
  alerts,
  top,
  initial,
}: Props) {
  const { scale, lang } = useContext(Preferences);
  const t = (mr: string, en: string) => (lang ? en : mr);
  const tabs = {
    history: t("इतिहास", "History"),
    rx: t("प्रिस्क्रिप्शन", "Prescriptions"),
    followup: t("पुढील भेट", "Follow-ups"),
    medicine: t("औषधे", "Medicines"),
  };
  const icons = {
    history: History,
    rx: FileText,
    followup: CalendarClock,
    medicine: Pill,
  };
  const actions = {
    history: t("जुनी भेट जोडा", "Add past visit"),
    rx: t("प्रिस्क्रिप्शन जोडा", "Upload prescription"),
    followup: t("भेटीची आठवण ठेवा", "Schedule follow-up"),
    medicine: t("औषधाची आठवण ठेवा", "Add medicine reminder"),
  };
  const [tab, setTab] = useState<Tab>(initial);
  const [data, setData] = useState<Timeline>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [confirm, setConfirm] = useState("");
  const [view, setView] = useState<{ id: string; file: Attachment } | null>(
    null,
  );
  const [expanded, setExpanded] = useState("");
  const [pickClinic, setPickClinic] = useState("");
  const [permissionNote, setPermissionNote] = useState(false);
  const directory = useResource<Provider[]>(
    pickClinic ? "providers?area=pilot&kind=doctor" : null,
  );
  const base = "care/" + patient.id;
  const isRecord = tab === "history" || tab === "rx";
  const today = ist(alerts.clock);
  const errors: Record<string, string> = {
    fields: t("नाव लिहा.", "Please enter a name."),
    visited: t(
      "आजची किंवा मागील तारीख लिहा.",
      "Enter a valid date today or earlier.",
    ),
    dates: t(
      "आजची किंवा पुढील तारीख आणि १ ते ९० दिवस निवडा.",
      "Choose today or a future date and a duration of 1–90 days.",
    ),
    time: t(
      "वेगवेगळ्या वेळा २४ तास पद्धतीत लिहा.",
      "Enter distinct times in 24-hour format (HH:MM).",
    ),
    future: t("पुढील वेळ निवडा.", "Choose a time in the future."),
    file: t("योग्य PDF, JPG किंवा PNG निवडा.", "Select a valid PDF, JPG or PNG."),
    size: t("५ MB पर्यंतची फाइल निवडा.", "Choose a file up to 5 MB."),
    missing: t("नोंद उपलब्ध नाही.", "Record no longer available."),
  };
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      const code = (e as Error).message;
      if (code === "expired") expired();
      else
        setError(
          errors[code] ??
            t(
              "विनंती पूर्ण झाली नाही. पुन्हा प्रयत्न करा.",
              "Could not complete the request. Try again.",
            ),
        );
    } finally {
      setBusy(false);
    }
  }
  async function reload() {
    setData(await request<Timeline>(base, "GET", undefined, owner));
  }
  useEffect(() => {
    void run(reload);
  }, []);
  function reset(next: Tab) {
    setTab(next);
    setAdding(false);
    setConfirm("");
    setExpanded("");
    setView(null);
    setPickClinic("");
    setError("");
    top();
  }
  function add(next: Tab, record?: Entry, doctor = "") {
    reset(next);
    setAdding(true);
    setForm({
      ...emptyForm(),
      record: record?.id ?? "",
      title: next === "followup" ? (record?.doctor ?? doctor) : doctor,
    });
  }
  async function mutate(path: string, method: string, body?: object) {
    await request(base + "/" + path, method, body, owner);
    alerts.sync();
    setConfirm("");
    setView(null);
    if (adding) reset(tab);
    await reload();
  }
  async function save() {
    const date = form.date.split("/").reverse().join("-");
    if (!form.title.trim()) throw Error("fields");
    if (isRecord) {
      if (tab === "rx" && !form.file) throw Error("file");
      await mutate("records", "POST", {
        doctor: form.title,
        visited: date,
        notes: form.notes,
        ...form.file,
      });
    } else {
      await mutate("plans", "POST", {
        kind: tab,
        title: form.title,
        instructions: form.notes,
        record_id: form.record || null,
        starts: date,
        days: Number(form.days),
        times: form.times,
      });
    }
  }
  function field(
    label: string,
    key: "title" | "date" | "days" | "notes",
    limit: number,
    placeholder?: string,
  ) {
    const numeric = key === "date" || key === "days";
    return (
      <View style={{ gap: 5 }}>
        <Label bold left>
          {label}
        </Label>
        <TextInput
          accessibilityLabel={label}
          editable={!busy}
          value={form[key]}
          maxLength={limit}
          placeholder={placeholder}
          placeholderTextColor={muted}
          multiline={key === "notes"}
          keyboardType={numeric ? "number-pad" : "default"}
          style={[
            s.field,
            { paddingVertical: 12, fontSize: 17 * scale, color: ink },
            key === "notes" && { minHeight: 86, textAlignVertical: "top" },
          ]}
          onChangeText={(raw) => {
            const v =
              key === "date"
                ? digits(raw)
                    .slice(0, 8)
                    .replace(/^(\d\d)(\d)/, "$1/$2")
                    .replace(/^(\d\d\/\d\d)(\d)/, "$1/$2")
                : numeric
                  ? digits(raw)
                  : raw;
            setForm({ ...form, [key]: v });
            setError("");
          }}
        />
      </View>
    );
  }
  function remove(resource: "records" | "plans", id: string) {
    return confirm === id ? (
      <View style={s.note}>
        <Label>
          {resource === "records"
            ? t(
                "नोंद व फाइल हटवायची? आठवणी कायम राहतील.",
                "Delete this record and its file? Reminders will remain.",
              )
            : t(
                "आठवणी आणि नोंदी हटवायच्या का?",
                "Delete this schedule and its reminder log?",
              )}
        </Label>
        <Button
          small
          title={t("कायम ठेवा", "Keep")}
          onPress={() => setConfirm("")}
        />
        <Button
          small
          outline
          title={t("हटवण्याची पुष्टी करा", "Confirm delete")}
          onPress={() => run(() => mutate(resource + "/" + id, "DELETE"))}
        />
      </View>
    ) : (
      <Pressable
        accessibilityRole="button"
        onPress={() => setConfirm(id)}
        style={[s.row, s.icon]}
      >
        <Trash2 size={18} color="#953D38" />
        <Label size={16} color="#953D38">
          {t("हटवा", "Delete")}
        </Label>
      </Pressable>
    );
  }
  function clinicPicker(id: string, requested: string) {
    if (pickClinic !== id)
      return (
        <Button
          small
          outline
          icon={CalendarDays}
          title={t("भेट बुक करा", "Book follow-up")}
          onPress={() => setPickClinic(id)}
        />
      );
    return (
      <View style={s.stack}>
        <Label left bold>
          {t("दवाखाना निवडा", "Choose a clinic")}
        </Label>
        {directory.error ? (
          <Button
            title={t("पुन्हा प्रयत्न करा", "Retry")}
            onPress={directory.retry}
          />
        ) : !directory.data ? (
          <ActivityIndicator color={teal} />
        ) : (
          directory.data.map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              onPress={() =>
                book(
                  {
                    doctor: p.name,
                    address: p.address ?? "",
                    listing_id: p.id,
                  },
                  requested,
                )
              }
              style={{ padding: 12, borderRadius: 14, backgroundColor: sage }}
            >
              <Label left bold>
                {p.name[lang]}
              </Label>
              <Label left size={15}>
                {p.address?.split(",")[0]}
              </Label>
            </Pressable>
          ))
        )}
        <Button
          small
          outline
          title={t("बंद करा", "Close")}
          onPress={() => setPickClinic("")}
        />
      </View>
    );
  }
  function recordCard(r: Entry) {
    const selected = view?.id === r.id ? view.file : null;
    return (
      <View style={s.card} key={r.id}>
        <Label left color={muted} size={15}>
          {display(r.visited)} ·{" "}
          {r.mime ? tabs.rx : t("स्वतः नोंदवलेली भेट", "Self-reported visit")}
        </Label>
        <Label left bold size={20}>
          {r.doctor}
        </Label>
        {!!r.notes && <Label left>{r.notes}</Label>}
        {r.mime &&
          (!selected ? (
            <Button
              small
              icon={FileText}
              title={t("प्रिस्क्रिप्शन उघडा", "Open prescription")}
              onPress={() =>
                run(async () =>
                  setView({
                    id: r.id,
                    file: await fetchFile(owner, patient.id, r.id),
                  }),
                )
              }
            />
          ) : (
            <>
              {selected.mime.startsWith("image/") ? (
                <Image
                  source={{
                    uri: "data:" + selected.mime + ";base64," + selected.data,
                  }}
                  resizeMode="contain"
                  style={{ width: "100%", height: 270 }}
                />
              ) : Platform.OS === "web" ? (
                <Button
                  outline
                  title={t("PDF पहा", "View PDF")}
                  onPress={() => run(() => downloadFile(selected, true))}
                />
              ) : (
                <Label>PDF</Label>
              )}
              <Button
                icon={Download}
                title={
                  Platform.OS === "web"
                    ? t("डाउनलोड करा", "Download")
                    : t("उघडा किंवा जतन करा", "Open or save")
                }
                onPress={() => run(() => downloadFile(selected))}
              />
              <Button
                small
                outline
                title={t("बंद करा", "Close")}
                onPress={() => setView(null)}
              />
            </>
          ))}
        <Button
          small
          outline
          icon={CalendarClock}
          title={actions.followup}
          onPress={() => add("followup", r)}
        />
        {r.mime && (
          <Button
            small
            outline
            icon={Pill}
            title={actions.medicine}
            onPress={() => add("medicine", r)}
          />
        )}
        {remove("records", r.id)}
      </View>
    );
  }
  function planCard(p: Plan) {
    const medicine = p.kind === "medicine";
    const record = data?.records.find((r) => r.id === p.record_id);
    const current = p.events.filter((e) => ist(Date.parse(e.due)) === today);
    const next = p.events.find(
      (e) => e.state === "pending" && Date.parse(e.due) > alerts.clock,
    );
    const events = expanded === p.id || !medicine ? p.events : current;
    return (
      <View key={p.id} style={s.card}>
        <Label bold left size={20}>
          {p.title}
        </Label>
        {!!p.instructions && <Label left>{p.instructions}</Label>}
        {!!record && (
          <Label size={15} left color={muted}>
            {t("संबंधित नोंद • ", "Linked record · ")}
            {record.doctor} · {display(record.visited)}
          </Label>
        )}
        {medicine && (
          <Label left color={teal}>
            {display(p.starts)} · {p.days} {t("दिवस", "days")} ·{" "}
            {p.times.join(", ")}
          </Label>
        )}
        {!events.length && (
          <Label>
            {next
              ? t("पुढील आठवण • ", "Next reminder · ") +
                display(ist(Date.parse(next.due)))
              : t("वेळापत्रक संपले", "Schedule ended")}
          </Label>
        )}
        {events.map((e) => {
          const date = ist(Date.parse(e.due));
          const time = new Date(Date.parse(e.due) + 19800000)
            .toISOString()
            .slice(11, 16);
          const due = Date.parse(e.due) <= alerts.clock;
          const state =
            e.state === "done"
              ? medicine
                ? t("घेतले", "Taken")
                : t("पूर्ण", "Done")
              : e.state === "skipped"
                ? t("वगळले", "Skipped")
                : due
                  ? t("नोंद बाकी", "Pending")
                  : t("नियोजित", "Scheduled");
          return (
            <View
              key={e.id}
              style={{
                gap: 8,
                paddingTop: 10,
                borderTopWidth: 1,
                borderColor: sage,
              }}
            >
              <Label left bold>
                {date === today ? t("आज", "Today") : display(date)} · {time} IST
              </Label>
              <Label left color={muted} size={15}>
                {state}
              </Label>
              {e.state !== "pending" ? (
                <Button
                  small
                  outline
                  title={t("नोंद मागे घ्या", "Undo")}
                  onPress={() =>
                    run(() =>
                      mutate("events/" + e.id, "PUT", { state: "pending" }),
                    )
                  }
                />
              ) : (
                <View style={[s.row, { flexWrap: "wrap" }]}>
                  <Button
                    small
                    icon={Check}
                    title={
                      medicine
                        ? t("घेतले म्हणून नोंदवा", "Mark taken")
                        : t("पूर्ण झाले", "Mark done")
                    }
                    onPress={() =>
                      run(() =>
                        mutate("events/" + e.id, "PUT", { state: "done" }),
                      )
                    }
                  />
                  <Button
                    small
                    outline
                    title={t("वगळा", "Skip")}
                    onPress={() =>
                      run(() =>
                        mutate("events/" + e.id, "PUT", { state: "skipped" }),
                      )
                    }
                  />
                </View>
              )}
            </View>
          );
        })}
        {medicine && p.events.length > current.length && (
          <Button
            outline
            small
            title={
              expanded === p.id
                ? t("आजचे", "Today only")
                : t("सर्व नोंदी", "Full schedule")
            }
            onPress={() => setExpanded(expanded === p.id ? "" : p.id)}
          />
        )}
        {!medicine &&
          p.events[0].state === "pending" &&
          clinicPicker(p.id, p.starts)}
        {remove("plans", p.id)}
      </View>
    );
  }
  const records =
    data?.records.filter((r) => tab === "history" || r.mime) ?? [];
  const plans = data?.plans.filter((p) => p.kind === tab) ?? [];
  const feedback = (
    <>
      {busy && <ActivityIndicator size="large" color={teal} />}
      {!!error && (
        <View accessibilityRole="alert">
          <Label color="#98242A">{error}</Label>
        </View>
      )}
    </>
  );
  return (
    <>
      <Pressable
        accessibilityRole="button"
        style={[
          s.row,
          {
            padding: 13,
            borderRadius: 16,
            backgroundColor: sage,
            justifyContent: "space-between",
          },
        ]}
        onPress={switchMember}
      >
        <Label left bold>
          {patient.name}
        </Label>
        <Label color={teal} size={15}>
          {t("रुग्ण बदला", "Switch patient")}
        </Label>
      </Pressable>
      {adding ? (
        <>
          <Label bold size={22}>
            {actions[tab]}
          </Label>
          <View style={s.note}>
            <Label size={15}>
              {t(
                "फक्त काल्पनिक माहिती वापरा. वेळ पुण्याची आहे.",
                "Use fictional details only. All times are in Pune (IST).",
              )}
            </Label>
          </View>
          {field(
            tab === "medicine"
              ? t("औषधाचे नाव", "Medicine name")
              : t("डॉक्टर किंवा दवाखाना", "Doctor or clinic"),
            "title",
            120,
          )}
          {field(
            isRecord
              ? t("भेटीची तारीख", "Visit date")
              : tab === "followup"
                ? t("पुढील भेटीची तारीख", "Follow-up date")
                : t("सुरू होण्याची तारीख", "Start date"),
            "date",
            10,
            "DD/MM/YYYY",
          )}
          {!isRecord && (
            <>
              {tab === "medicine" &&
                field(
                  t("किती दिवस (१–९०)", "Duration in days (1–90)"),
                  "days",
                  2,
                )}
              <Label left bold>
                {t("वेळ • २४ तास", "Time · 24-hour clock")}
              </Label>
              {form.times.map((v, i) => (
                <View style={s.row} key={i}>
                  <TextInput
                    accessibilityLabel={t("वेळ ", "Time ") + (i + 1)}
                    style={[
                      s.field,
                      {
                        flex: 1,
                        color: ink,
                        fontSize: 18 * scale,
                        paddingVertical: 10,
                      },
                    ]}
                    value={v}
                    placeholder="HH:MM"
                    placeholderTextColor={muted}
                    keyboardType="number-pad"
                    maxLength={5}
                    onChangeText={(raw) =>
                      setForm({
                        ...form,
                        times: form.times.map((old, j) =>
                          i === j
                            ? digits(raw)
                                .slice(0, 4)
                                .replace(/^(\d\d)(\d)/, "$1:$2")
                            : old,
                        ),
                      })
                    }
                  />
                  {i > 0 && (
                    <Button
                      outline
                      small
                      title={t("काढा", "Remove")}
                      onPress={() =>
                        setForm({
                          ...form,
                          times: form.times.filter((_, j) => i !== j),
                        })
                      }
                    />
                  )}
                </View>
              ))}
              {tab === "medicine" && form.times.length < 4 && (
                <Button
                  outline
                  small
                  icon={Plus}
                  title={t("आणखी वेळ", "Add another time")}
                  onPress={() =>
                    setForm({ ...form, times: [...form.times, ""] })
                  }
                />
              )}
              {tab === "followup" && (
                <Label left size={15}>
                  {t(
                    "ही आठवण आहे. दवाखान्याची भेट वेगळी बुक करा.",
                    "This saves a reminder. Book the clinic appointment separately.",
                  )}
                </Label>
              )}
            </>
          )}
          {field(
            tab === "medicine"
              ? t("प्रिस्क्रिप्शनवरील सूचना", "Instructions from prescription")
              : t("नोंदी", "Notes"),
            "notes",
            isRecord ? 1600 : 300,
          )}
          {isRecord && (
            <>
              <Button
                outline
                icon={Paperclip}
                title={
                  form.file
                    ? t("फाइल बदला", "Replace file")
                    : t("फाइल निवडा", "Choose file")
                }
                onPress={() =>
                  run(async () => {
                    const file = await chooseFile();
                    if (file) setForm({ ...form, file });
                  })
                }
              />
              <Label size={15} color={muted}>
                {form.file
                  ? t("फाइल जोडली • ", "Attached · ") + form.file.mime
                  : (tab === "history" ? t("ऐच्छिक • ", "Optional · ") : "") +
                    "PDF / PNG / JPG · 5 MB"}
              </Label>
            </>
          )}
          {feedback}
          {!busy && (
            <>
              <Button title={t("जतन करा", "Save")} onPress={() => run(save)} />
              <Button
                outline
                title={t("रद्द करा", "Cancel")}
                onPress={() => reset(tab)}
              />
            </>
          )}
        </>
      ) : (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {(Object.keys(tabs) as Tab[]).map((k) => {
              const Icon = icons[k];
              return (
                <Pressable
                  key={k}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: k === tab }}
                  onPress={() => reset(k)}
                  style={[
                    s.icon,
                    {
                      flexBasis: "47%",
                      flexGrow: 1,
                      gap: 5,
                      backgroundColor: tab === k ? teal : "white",
                      padding: 10,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: sage,
                    },
                  ]}
                >
                  <Icon size={24} color={tab === k ? "white" : teal} />
                  <Label size={16} bold color={tab === k ? "white" : teal}>
                    {tabs[k]}
                  </Label>
                </Pressable>
              );
            })}
          </View>
          {feedback}
          {!data && !busy && (
            <Button
              outline
              title={t("पुन्हा प्रयत्न करा", "Retry")}
              onPress={() => run(reload)}
            />
          )}
          {data && (
            <>
              <Button
                icon={Plus}
                title={actions[tab]}
                onPress={() => add(tab)}
              />
              {isRecord ? (
                <>
                  <Label color={muted} size={15}>
                    {t(
                      "नमुना खाते • फक्त काल्पनिक माहिती वापरा.",
                      "Demo account · Use fictional records only.",
                    )}
                  </Label>
                  {tab === "history" && patient.history !== "" && (
                    <View style={s.card}>
                      <Label left bold>
                        {t("वैद्यकीय इतिहास", "Medical history")}
                      </Label>
                      <Label left>{patient.history}</Label>
                    </View>
                  )}
                  {tab === "history" &&
                    data.visits.map((v) => (
                      <View style={s.card} key={v.id}>
                        <Label left size={15}>
                          {display(ist(Date.parse(v.starts_at)))} ·{" "}
                          {t("मागील नमुना भेट", "Past demo appointment")}
                        </Label>
                        <Label bold left>
                          {v.doctor[lang]}
                        </Label>
                        <Label left>{v.address}</Label>
                        <Button
                          small
                          outline
                          title={actions.rx}
                          onPress={() => {
                            add("rx", undefined, v.doctor[lang]);
                            setForm((f) => ({
                              ...f,
                              date: display(ist(Date.parse(v.starts_at))),
                            }));
                          }}
                        />
                        <Button
                          small
                          title={t("भेट बुक करा", "Book follow-up")}
                          onPress={() => book(v)}
                        />
                      </View>
                    ))}
                  {records.map(recordCard)}
                  {!records.length &&
                    (tab !== "history" || !data.visits.length) && (
                      <Label color={muted}>
                        {tab === "rx"
                          ? t("प्रिस्क्रिप्शन नाही.", "No prescriptions yet.")
                          : t("भेटींची नोंद नाही.", "No visits recorded yet.")}
                      </Label>
                    )}
                </>
              ) : (
                <>
                  <View style={s.card}>
                    <Label size={15}>
                      {Platform.OS === "web"
                        ? t(
                            "वेब सूचना मिळण्यासाठी टॅब उघडा ठेवा.",
                            "Keep this tab open for browser reminders.",
                          )
                        : t(
                            "सूचना या उपकरणावर येतील.",
                            "Alerts are scheduled on this device.",
                          )}
                    </Label>
                    {alerts.status === "on" ? (
                      <Label color={teal}>
                        {t("सूचना सुरू आहेत", "Notifications enabled")}
                      </Label>
                    ) : (
                      <>
                        <Button
                          outline
                          small
                          icon={Bell}
                          title={t("सूचना सुरू करा", "Enable notifications")}
                          onPress={() =>
                            run(async () => {
                              setPermissionNote(!(await enableAlerts()));
                              alerts.sync();
                            })
                          }
                        />
                        <Label size={15} color={muted}>
                          {alerts.status === "limited"
                            ? t(
                                "फक्त जवळच्या सूचना नियोजित आहेत.",
                                "Only the nearest reminders fit on this device. Reopen the app to refresh.",
                              )
                            : permissionNote
                              ? t(
                                  "सूचनांची परवानगी नाही.",
                                  "Notifications unavailable. Check device settings.",
                                )
                              : t(
                                  "सध्या फक्त अ‍ॅपमध्ये आठवणी दिसतील.",
                                  "Reminders are currently in-app only.",
                                )}
                        </Label>
                      </>
                    )}
                  </View>
                  {plans.map(planCard)}
                  {!plans.length && (
                    <Label color={muted}>
                      {t("आठवणी नाहीत.", "No reminders yet.")}
                    </Label>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
