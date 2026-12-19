import React, { useContext, useEffect, useState } from "react";
import { View, Pressable, ActivityIndicator } from "react-native";
import {
  CalendarDays,
  Clock,
  MapPin,
  UserRound,
  CheckCircle2,
  ArrowRight,
  CalendarClock,
  RefreshCw,
} from "lucide-react-native";
import { Label, Button, s, Preferences, sage, muted } from "./ui";
import { teal } from "./Brand";
import { useResource } from "./directory";
import { request, type Member } from "./account";

export type Clinic = { listing_id: number; doctor: string[]; address: string };
export type Visit = Clinic & {
  id: string;
  member: string;
  member_id: string;
  starts_at: string;
  revision: number;
  status: "upcoming" | "past" | "cancelled";
};
export type Draft = Clinic & {
  requested?: string;
  previous?: Visit;
  start: string;
  memberId: string;
};
type Result = { error?: string; appointment: Visit };
type Session = { owner: string; expired: () => void };
function useText() {
  const { lang } = useContext(Preferences);
  const t = (mr: string, en: string) => (lang ? en : mr);
  const locale = lang ? "en-IN" : "mr-IN";
  const day = (value: string) =>
    new Date(value).toLocaleDateString(locale, {
      timeZone: "Asia/Kolkata",
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  const time = (value: string) =>
    new Date(value).toLocaleTimeString(locale, {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  return { lang, t, day, time };
}
function dateKey(value: string) {
  return new Date(Date.parse(value) + 330 * 60000).toISOString().slice(0, 10);
}
function Demo() {
  const { t } = useText();
  return (
    <View style={s.note}>
      <Label size={15}>
        {t(
          "ही फक्त चाचणी आहे. दवाखान्याला विनंती पाठवली जाणार नाही.",
          "Demo only. No request will be sent to the clinic.",
        )}
      </Label>
    </View>
  );
}
function ClinicInfo({
  clinic,
  member,
  start,
}: {
  clinic: Clinic;
  member?: string;
  start?: string;
}) {
  const { lang, t, day, time } = useText();
  return (
    <View style={{ gap: 9 }}>
      <Label bold left size={21}>
        {clinic.doctor[lang]}
      </Label>
      <View style={[s.row, { justifyContent: "flex-start" }]}>
        <MapPin color={teal} size={20} />
        <Label left color={muted} size={16}>
          {clinic.address}
        </Label>
      </View>
      {member && (
        <View style={[s.row, { justifyContent: "flex-start" }]}>
          <UserRound color={teal} size={20} />
          <Label left>{member}</Label>
        </View>
      )}
      {start && (
        <View style={[s.row, { justifyContent: "flex-start" }]}>
          <CalendarDays color={teal} size={20} />
          <Label left bold color={teal}>
            {day(start)} · {time(start)} {t("भा.वे.", "IST")}
          </Label>
        </View>
      )}
    </View>
  );
}
function Chip({
  title,
  selected,
  press,
}: {
  title: string;
  selected: boolean;
  press: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={press}
      style={({ pressed }) => [
        s.icon,
        {
          minHeight: 50,
          paddingHorizontal: 13,
          paddingVertical: 8,
          borderRadius: 15,
          backgroundColor: selected ? teal : sage,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Label bold size={16} color={selected ? "white" : teal}>
        {title}
      </Label>
    </Pressable>
  );
}
const wrap = { flexDirection: "row", flexWrap: "wrap", gap: 8 } as const;
type Selection = {
  draft: Draft;
  members: Member[];
  owner?: string;
  change: (d: Draft) => void;
  review: () => void;
  login: () => void;
  retryFamily: () => void;
  failed: boolean;
};
export function ChooseSlot({
  draft,
  members,
  owner,
  change,
  review,
  login,
  retryFamily,
  failed,
}: Selection) {
  const { t, day, time } = useText();
  const { data, error, retry } = useResource<{
    slots: string[];
    duration: number;
  }>("providers/" + draft.listing_id + "/slots");
  const [date, setDate] = useState(
    draft.start ? dateKey(draft.start) : (draft.requested ?? ""),
  );
  const [more, setMore] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const slots = data?.slots.filter((value) => Date.parse(value) > now) ?? [];
  const dates = Array.from(new Set(slots.map(dateKey)));
  const active = dates.includes(date) ? date : dates[0];
  const patient =
    members.find((m) => m.id === draft.memberId) ??
    members.find((m) => m.active);
  const valid = slots.includes(draft.start);
  return (
    <>
      <View style={s.card}>
        <ClinicInfo clinic={draft} />
        {draft.previous && (
          <Label left bold>
            {t("सध्याची भेट", "Current appointment")} · {draft.previous.member} ·{" "}
            {day(draft.previous.starts_at)} · {time(draft.previous.starts_at)}
          </Label>
        )}
      </View>
      <Demo />
      {draft.requested && data && (
        <Label left color={teal}>
          {t("पुढील भेटीची तारीख • ", "Follow-up date · ") +
            day(draft.requested + "T12:00:00+05:30")}
          {!dates.includes(draft.requested) &&
            t(
              " • या दिवशी वेळ उपलब्ध नाही. दुसरी तारीख निवडा.",
              " · No slots on this date. Choose another day.",
            )}
        </Label>
      )}
      {owner && !draft.previous && (
        <>
          <Label left bold size={20}>
            {t("रुग्ण निवडा", "Choose patient")}
          </Label>
          {failed ? (
            <Button
              outline
              title={t("पुन्हा प्रयत्न करा", "Retry profiles")}
              onPress={retryFamily}
            />
          ) : !members.length ? (
            <ActivityIndicator color={teal} />
          ) : (
            <View style={wrap}>
              {members.map((m) => (
                <Chip
                  key={m.id}
                  title={m.name}
                  selected={m.id === patient?.id}
                  press={() => change({ ...draft, memberId: m.id })}
                />
              ))}
            </View>
          )}
        </>
      )}
      <View style={{ gap: 4 }}>
        <Label left bold size={20}>
          {t("तारीख निवडा", "Choose date")}
        </Label>
        <Label left color={muted} size={15}>
          {t(
            "पुढील १४ दिवस • सोम ते शनि • पुणे वेळ",
            "Next 14 days · Mon–Sat · Pune time",
          )}
        </Label>
      </View>
      {error ? (
        <Button
          outline
          title={t("वेळा पुन्हा मिळवा", "Retry schedule")}
          onPress={retry}
        />
      ) : !data ? (
        <ActivityIndicator color={teal} />
      ) : !dates.length ? (
        <Label>
          {t("सध्या वेळ उपलब्ध नाही.", "No slots available in this period.")}
        </Label>
      ) : (
        <>
          <View style={wrap}>
            {dates
              .slice(0, more || dates.indexOf(active) >= 4 ? dates.length : 4)
              .map((key) => (
                <Chip
                  key={key}
                  selected={key === active}
                  title={day(key + "T12:00:00+05:30")}
                  press={() => {
                    setDate(key);
                    change({ ...draft, start: "" });
                  }}
                />
              ))}
          </View>
          {dates.length > 4 && dates.indexOf(active) < 4 && (
            <Button
              outline
              small
              title={
                more
                  ? t("कमी तारखा", "Fewer dates")
                  : t("सर्व तारखा", "All dates")
              }
              onPress={() => setMore(!more)}
            />
          )}
          <View style={[s.row, { justifyContent: "flex-start" }]}>
            <Clock color={teal} size={22} />
            <Label left bold size={19}>
              {t("वेळ निवडा", "Choose time")} · {data.duration}{" "}
              {t("मिनिटे", "min")}
            </Label>
          </View>
          <View style={wrap}>
            {slots
              .filter((s) => dateKey(s) === active)
              .map((value) => (
                <Chip
                  key={value}
                  title={time(value)}
                  selected={value === draft.start}
                  press={() => change({ ...draft, start: value })}
                />
              ))}
          </View>
          {draft.start && !valid && (
            <Label>
              {t(
                "ही वेळ उपलब्ध नाही. दुसरी वेळ निवडा.",
                "That time is no longer available. Choose another.",
              )}
            </Label>
          )}
          {valid &&
            (!owner ? (
              <Button
                icon={UserRound}
                title={t("नोंदणीसाठी लॉग इन करा", "Sign in to book")}
                onPress={login}
              />
            ) : (
              (draft.previous || patient) && (
                <Button
                  icon={ArrowRight}
                  title={t("भेट तपासा", "Review appointment")}
                  onPress={() => {
                    change({
                      ...draft,
                      memberId: draft.previous?.member_id ?? patient!.id,
                    });
                    review();
                  }}
                />
              )
            ))}
        </>
      )}
      <Button
        small
        outline
        icon={RefreshCw}
        title={t("वेळा अद्ययावत करा", "Refresh times")}
        onPress={retry}
      />
    </>
  );
}

export function ReviewVisit({
  draft,
  member,
  owner,
  expired,
  done,
  back,
  visits,
}: {
  draft: Draft;
  member?: Member;
  done: (visit: Visit) => void;
  back: () => void;
  visits: () => void;
} & Session) {
  const { t, day, time } = useText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit() {
    if (busy) return;
    setBusy(true);
    try {
      const previous = draft.previous;
      const response = await request<Result>(
        previous
          ? "appointments/" + previous.id + "/reschedule"
          : "appointments",
        "POST",
        previous
          ? { revision: previous.revision, start: draft.start }
          : {
              member: draft.memberId,
              listing: draft.listing_id,
              start: draft.start,
            },
        owner,
      );
      done(response.appointment);
    } catch (e) {
      const message = (e as Error).message;
      if (message === "expired") expired();
      else setError(message);
    } finally {
      setBusy(false);
    }
  }
  const errors: Record<string, string> = {
    unavailable: t(
      "ही वेळ आता उपलब्ध नाही. दुसरी वेळ निवडा.",
      "That slot is no longer available. Choose a different time.",
    ),
    overlap: t(
      "रुग्णाची या वेळेला दुसरी भेट आहे.",
      "This patient already has an appointment at that time.",
    ),
    member: t("प्रोफाइल उपलब्ध नाही.", "Patient profile unavailable."),
    changed: t(
      "भेट बदलली आहे. माझ्या भेटी तपासा.",
      "This appointment changed. Check My appointments.",
    ),
  };
  return (
    <>
      <Demo />
      {draft.previous && (
        <Label left>
          {t("जुनी वेळ", "Replacing")} · {day(draft.previous.starts_at)} ·{" "}
          {time(draft.previous.starts_at)}
        </Label>
      )}
      <View style={s.card}>
        <ClinicInfo
          clinic={draft}
          member={draft.previous?.member ?? member?.name}
          start={draft.start}
        />
        <Label size={15} left color={muted}>
          {t("दवाखान्यात भेट • १५ मिनिटे", "In person · 15 minutes")}
        </Label>
      </View>
      {error && (
        <View accessibilityRole="alert">
          <Label color="#98242A">
            {errors[error] ??
              t(
                "पुन्हा प्रयत्न करण्यापूर्वी माझ्या भेटी तपासा.",
                "Check My appointments before retrying.",
              )}
          </Label>
        </View>
      )}
      {busy ? (
        <ActivityIndicator color={teal} />
      ) : (
        <>
          {error ? (
            <Button
              title={t("माझ्या भेटी", "My appointments")}
              onPress={visits}
            />
          ) : (
            <Button
              icon={CalendarDays}
              title={
                draft.previous
                  ? t("वेळ बदलण्याची पुष्टी करा", "Confirm reschedule")
                  : t("भेट निश्चित करा", "Confirm booking")
              }
              onPress={submit}
            />
          )}
          <Button outline title={t("वेळ बदला", "Change time")} onPress={back} />
        </>
      )}
    </>
  );
}

export function Receipt({
  visit,
  moved,
  open,
}: {
  visit: Visit;
  moved: boolean;
  open: () => void;
}) {
  const { t } = useText();
  return (
    <>
      <View style={[s.center, { paddingVertical: 22 }]}>
        <CheckCircle2 size={70} color={teal} />
        <Label size={24} bold>
          {moved
            ? t("भेटीची वेळ बदलली", "Appointment rescheduled")
            : t("भेट निश्चित झाली", "Appointment booked")}
        </Label>
      </View>
      <Demo />
      <View style={s.card}>
        <ClinicInfo
          clinic={visit}
          member={visit.member}
          start={visit.starts_at}
        />
      </View>
      <Button title={t("माझ्या भेटी", "My appointments")} onPress={open} />
    </>
  );
}

export function Visits({
  owner,
  expired,
  move,
  browse,
}: { move: (v: Visit) => void; browse: () => void } & Session) {
  const { t } = useText();
  const [rows, setRows] = useState<Visit[]>();
  const [refresh, setRefresh] = useState(0);
  const [tab, setTab] = useState("upcoming");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setRows(undefined);
    request<{ error?: string; appointments: Visit[] }>(
      "appointments",
      "GET",
      undefined,
      owner,
    )
      .then((r) => {
        if (live) setRows(r.appointments);
      })
      .catch((e) => {
        if (live) {
          if (e.message === "expired") expired();
          else setError("fetch");
        }
      });
    return () => {
      live = false;
    };
  }, [owner, refresh]);
  async function cancel(v: Visit) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await request<Result>(
        "appointments/" + v.id + "/cancel",
        "POST",
        { revision: v.revision },
        owner,
      );
      setTab("cancelled");
      setConfirm("");
      setRefresh((n) => n + 1);
    } catch (e) {
      if ((e as Error).message === "expired") expired();
      else setError("changed");
    } finally {
      setBusy(false);
    }
  }
  const labels: Record<string, string> = {
    upcoming: t("आगामी", "Upcoming"),
    past: t("मागील", "Past"),
    cancelled: t("रद्द", "Cancelled"),
  };
  const shown = rows?.filter((v) => v.status === tab);
  return (
    <>
      <Demo />
      <View style={wrap}>
        {Object.entries(labels).map(([key, label]) => (
          <Chip
            key={key}
            title={label}
            selected={key === tab}
            press={() => {
              if (!busy) {
                setConfirm("");
                setTab(key);
              }
            }}
          />
        ))}
      </View>
      {error ? (
        <View style={s.card}>
          <Label>
            {t("भेटी पुन्हा तपासा.", "Refresh to check the latest appointments.")}
          </Label>
          <Button
            title={t("पुन्हा प्रयत्न करा", "Refresh")}
            onPress={() => {
              setError("");
              setConfirm("");
              setRefresh((n) => n + 1);
            }}
          />
        </View>
      ) : !shown ? (
        <ActivityIndicator color={teal} />
      ) : !shown.length ? (
        <View style={s.card}>
          <Label>
            {t("या यादीत भेटी नाहीत.", "No appointments in this list.")}
          </Label>
          <Button title={t("डॉक्टर शोधा", "Find doctors")} onPress={browse} />
        </View>
      ) : (
        shown.map((v) => (
          <View key={v.id} style={s.card}>
            <ClinicInfo clinic={v} member={v.member} start={v.starts_at} />
            {v.status === "upcoming" &&
              (confirm === v.id ? (
                <>
                  <Label bold>
                    {t("ही भेट रद्द करायची का?", "Cancel this appointment?")}
                  </Label>
                  {busy ? (
                    <ActivityIndicator color={teal} />
                  ) : (
                    <>
                      <Button
                        title={t("भेट कायम ठेवा", "Keep appointment")}
                        onPress={() => setConfirm("")}
                      />
                      <Button
                        outline
                        title={t("होय, रद्द करा", "Yes, cancel")}
                        onPress={() => cancel(v)}
                      />
                    </>
                  )}
                </>
              ) : (
                <>
                  <Button
                    small
                    outline
                    icon={CalendarClock}
                    title={t("वेळ बदला", "Reschedule")}
                    onPress={() => move(v)}
                  />
                  <Pressable
                    accessibilityRole="button"
                    style={s.icon}
                    onPress={() => setConfirm(v.id)}
                  >
                    <Label bold color="#98242A">
                      {t("भेट रद्द करा", "Cancel appointment")}
                    </Label>
                  </Pressable>
                </>
              ))}
          </View>
        ))
      )}
    </>
  );
}
