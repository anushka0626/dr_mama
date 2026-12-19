import React, { useContext, useState } from "react";
import {
  View,
  TextInput,
  Pressable,
  Image,
  ActivityIndicator,
} from "react-native";
import {
  UserRound,
  UserRoundPlus,
  CheckCircle2,
  Pencil,
  Trash2,
  ImagePlus,
  Check,
  Users,
  ChevronDown,
} from "lucide-react-native";
import * as Picker from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { Preferences, Label, s, Button, ink, sage, muted } from "./ui";
import { teal } from "./Brand";
import { familyRequest, type Member } from "./account";

const relations: Record<string, string[]> = {
  self: ["स्वतः", "Self"],
  parent: ["पालक", "Parent"],
  child: ["मुलगा / मुलगी", "Child"],
  spouse: ["जोडीदार", "Spouse"],
  other: ["इतर", "Other"],
};
const empty: Member = {
  name: "",
  id: "",
  relation: "",
  active: false,
  dob: "",
  emergency: "",
  gender: "",
  blood: "",
  history: "",
  photo: "",
  address: "",
};
const digits = (v: string) =>
  v
    .replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406))
    .replace(/[^0-9]/g, "");
function displayDate(date: string) {
  return date.split("-").reverse().join("/");
}
function age(dob: string) {
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  return (
    +today.slice(0, 4) -
    +dob.slice(0, 4) -
    Number(today.slice(5) < dob.slice(5))
  );
}
function useCopy() {
  const { lang } = useContext(Preferences);
  return (mr: string, en: string) => (lang ? en : mr);
}
export function Avatar({
  member,
  size = 54,
}: {
  member: Member;
  size?: number;
}) {
  const style = {
    height: size,
    width: size,
    borderRadius: size / 2,
    backgroundColor: sage,
  };
  return member.photo ? (
    <Image
      source={{ uri: "data:image/jpeg;base64," + member.photo }}
      style={style}
    />
  ) : (
    <View style={[s.icon, style]}>
      <UserRound color={teal} size={size * 0.56} />
    </View>
  );
}
export function PatientChip({
  active,
  open,
}: {
  active?: Member;
  open: () => void;
}) {
  const t = useCopy();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      style={[
        s.row,
        {
          alignSelf: "stretch",
          backgroundColor: sage,
          borderRadius: 18,
          paddingHorizontal: 14,
          paddingVertical: 10,
        },
      ]}
    >
      <Users color={teal} size={24} />
      <View style={s.fill}>
        <Label left color={teal} bold size={16}>
          {active
            ? t("रुग्ण • ", "Patient · ") + active.name
            : t("माझे कुटुंब", "Family profiles")}
        </Label>
      </View>
      <ChevronDown color={teal} size={20} />
    </Pressable>
  );
}
type Props = {
  owner: string;
  changed: (profiles: Member[]) => void;
  expired: () => void;
};
export function FamilyList({
  owner,
  profiles,
  changed,
  expired,
  edit,
  retry,
  failed,
}: {
  profiles: Member[];
  edit: (profile: Member) => void;
  retry: () => void;
  failed: boolean;
} & Props) {
  const { lang } = useContext(Preferences);
  const t = useCopy();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function choose(p: Member) {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      changed(await familyRequest(owner, "activate", p));
    } catch (e) {
      if ((e as Error).message === "expired") expired();
      else setError(true);
    } finally {
      setBusy(false);
    }
  }
  if (failed)
    return (
      <>
        <Label>{t("प्रोफाइल उघडले नाही.", "Could not load profiles.")}</Label>
        <Button title={t("पुन्हा प्रयत्न करा", "Retry")} onPress={retry} />
      </>
    );
  if (!profiles.length) return <ActivityIndicator size="large" color={teal} />;
  return (
    <>
      <Label left>
        {t("कोणासाठी डॉक्टर शोधत आहात?", "Who are you finding care for?")}
      </Label>
      {error && (
        <Label color="#98242A">
          {t("निवड जतन झाली नाही.", "Could not switch patient. Please retry.")}
        </Label>
      )}
      {profiles.map((p) => (
        <View
          key={p.id}
          style={[s.card, p.active && { borderColor: teal, borderWidth: 2 }]}
        >
          <View style={s.row}>
            <Avatar member={p} />
            <View style={s.fill}>
              <Label left bold size={19}>
                {p.name}
              </Label>
              <Label left size={15} color={muted}>
                {[
                  relations[p.relation][lang],
                  p.dob ? t("वय ", "Age ") + age(p.dob) : "",
                  p.blood,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Label>
            </View>
            {p.active && <CheckCircle2 color={teal} size={25} />}
          </View>
          <View
            style={[
              s.row,
              { flexWrap: "wrap", justifyContent: "space-between" },
            ]}
          >
            {p.active ? (
              <Label color={teal} bold size={16}>
                {t("निवडलेला रुग्ण", "Active patient")}
              </Label>
            ) : (
              <Button
                small
                title={t("निवडा", "Select")}
                onPress={() => choose(p)}
              />
            )}
            <Button
              small
              outline
              icon={Pencil}
              title={t("तपशील बदला", "View & edit")}
              onPress={() => {
                if (!busy) edit(p);
              }}
            />
          </View>
        </View>
      ))}
      {busy ? (
        <ActivityIndicator color={teal} />
      ) : (
        <Button
          icon={UserRoundPlus}
          title={t("सदस्य जोडा", "Add family member")}
          onPress={() => edit(empty)}
        />
      )}
      <Label color={muted} size={15}>
        {t(
          "हे सर्व प्रोफाइल याच खात्यात आहेत. चाचणीसाठी काल्पनिक माहिती वापरा.",
          "All profiles belong to this demo account. Use fictional details only.",
        )}
      </Label>
    </>
  );
}

export function MemberForm({
  owner,
  member,
  changed,
  expired,
}: { member: Member } & Props) {
  const t = useCopy();
  const { scale, lang } = useContext(Preferences);
  const [draft, setDraft] = useState(member);
  const [date, setDate] = useState(displayDate(member.dob));
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const errors: Record<string, string> = {
    appointments: t(
      "आधी या सदस्याच्या आगामी भेटी रद्द करा.",
      "Cancel this member’s upcoming appointments first.",
    ),
    name: t(
      "किमान दोन अक्षरांचे नाव लिहा.",
      "Enter a name with at least two characters.",
    ),
    relation: t("नाते निवडा.", "Select a relationship."),
    dob: t(
      "योग्य जन्मतारीख लिहा. भविष्यातील तारीख वापरू नका.",
      "Enter a valid birth date in DD/MM/YYYY format, no later than today.",
    ),
    emergency: t(
      "१० अंकी मोबाइल क्रमांक लिहा.",
      "Enter a 10-digit Indian emergency mobile number.",
    ),
    photo: t(
      "फोटो जोडता आला नाही. दुसरा फोटो निवडा.",
      "Could not add this photo. Choose another image.",
    ),
    missing: t(
      "प्रोफाइल सापडले नाही. परत जाऊन पुन्हा प्रयत्न करा.",
      "Profile unavailable. Go back and try again.",
    ),
  };
  function update(key: keyof Member, v: string) {
    setError("");
    setDraft((prev) => ({ ...prev, [key]: v }));
  }
  async function save(remove = false) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const dob = date.split("/").reverse().join("-");
      const value = { ...draft, dob, name: draft.name.trim() };
      if (!remove) {
        if (value.name.length < 2) throw Error("name");
        if (!value.relation) throw Error("relation");
        if (date && !/^\d{2}\/\d{2}\/\d{4}$/.test(date)) throw Error("dob");
      }
      const rows = await familyRequest(
        owner,
        remove ? "remove" : "save",
        value,
      );
      changed(rows);
    } catch (e) {
      const message = (e as Error).message;
      if (message === "expired") expired();
      else
        setError(
          errors[message] ??
            t(
              "जतन झाले नाही. पुन्हा प्रयत्न करा.",
              "Could not save. Please try again.",
            ),
        );
    } finally {
      setBusy(false);
    }
  }
  async function pick() {
    setError("");
    setBusy(true);
    try {
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      if (result.canceled) return;
      const image = result.assets[0];
      const side = Math.min(image.width, image.height);
      const output = await manipulateAsync(
        image.uri,
        [
          {
            crop: {
              width: side,
              height: side,
              originX: Math.floor((image.width - side) / 2),
              originY: Math.floor((image.height - side) / 2),
            },
          },
          { resize: { width: 192, height: 192 } },
        ],
        { base64: true, compress: 0.75, format: SaveFormat.JPEG },
      );
      if (!output.base64 || output.base64.length > 100000) throw Error("photo");
      update("photo", output.base64);
    } catch {
      setError(errors.photo);
    } finally {
      setBusy(false);
    }
  }
  function input(
    key: "name" | "dob" | "address" | "history" | "emergency",
    label: string,
    maxLength: number,
    hint?: string,
  ) {
    const multi = key === "history" || key === "address";
    return (
      <View style={{ gap: 6 }}>
        <Label left bold>
          {label}
        </Label>
        <TextInput
          accessibilityLabel={label}
          value={key === "dob" ? date : draft[key]}
          multiline={multi}
          maxLength={maxLength}
          editable={!busy}
          placeholder={hint}
          placeholderTextColor={muted}
          style={[
            s.field,
            { paddingVertical: 12, color: ink, fontSize: 17 * scale },
            multi && { minHeight: 90, textAlignVertical: "top" },
          ]}
          keyboardType={
            key === "dob" || key === "emergency" ? "number-pad" : "default"
          }
          onChangeText={(text) => {
            if (key === "dob") {
              setError("");
              setDate(
                digits(text)
                  .slice(0, 8)
                  .replace(/^(\d\d)(\d)/, "$1/$2")
                  .replace(/^(\d\d\/\d\d)(\d)/, "$1/$2"),
              );
            } else
              update(
                key,
                key === "emergency" ? digits(text).slice(0, 10) : text,
              );
          }}
        />
      </View>
    );
  }
  function choices(
    key: "relation" | "gender" | "blood",
    label: string,
    options: [string, string][],
  ) {
    return (
      <View style={{ gap: 7 }}>
        <Label left bold>
          {label}
        </Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
          {options.map(([value, title]) => {
            const checked = draft[key] === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityState={{ checked }}
                onPress={() => update(key, value)}
                style={[
                  s.icon,
                  {
                    paddingHorizontal: 14,
                    paddingVertical: 6,
                    backgroundColor: checked ? teal : sage,
                    borderRadius: 16,
                  },
                ]}
              >
                <Label size={16} color={checked ? "white" : ink}>
                  {title}
                </Label>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }
  const optional = t("नमूद नाही", "Not specified");
  if (confirm)
    return (
      <View style={[s.card, { marginTop: 20 }]}>
        <Label bold size={21}>
          {member.name}
        </Label>
        <Label>
          {t(
              "हे प्रोफाइल, भेटी, प्रिस्क्रिप्शन व आठवणी कायमच्या हटवायच्या का?",
              "Permanently remove this profile, visits, health records, prescriptions and reminders?",
          )}
        </Label>
        {member.active && (
          <Label>
            {t(
              "तुमचे स्वतःचे प्रोफाइल निवडले जाईल.",
              "Your own profile will become active.",
            )}
          </Label>
        )}
        {!!error && <Label color="#98242A">{error}</Label>}
        <Button
          title={t("प्रोफाइल ठेवा", "Keep profile")}
          onPress={() => setConfirm(false)}
        />
        <Button
          outline
          icon={Trash2}
          title={t("कायमचे हटवा", "Remove permanently")}
          onPress={() => save(true)}
        />
      </View>
    );
  return (
    <>
      <View style={s.note}>
        <Label size={15}>
          {t(
            "नमुना खाते. खरे फोटो किंवा वैद्यकीय माहिती वापरू नका.",
            "Demo account. Use fictional details and a sample image only.",
          )}
        </Label>
      </View>
      <View style={s.center}>
        <Avatar member={draft} size={88} />
        <Button
          small
          outline
          icon={ImagePlus}
          title={
            draft.photo
              ? t("फोटो बदला", "Change photo")
              : t("फोटो जोडा", "Add photo")
          }
          onPress={pick}
        />
        {draft.photo && (
          <Button
            small
            outline
            title={t("फोटो काढा", "Remove photo")}
            onPress={() => update("photo", "")}
          />
        )}
      </View>
      {input("name", t("पूर्ण नाव", "Full name"), 80)}
      {member.relation !== "self" &&
        choices(
          "relation",
          t("तुमच्याशी नाते", "Relationship to you"),
          Object.keys(relations)
            .filter((k) => k !== "self")
            .map((k) => [k, relations[k][lang]]),
        )}
      <Label left bold color={teal} size={20}>
        {t("ऐच्छिक माहिती", "Optional details")}
      </Label>
      {input("dob", t("जन्मतारीख", "Date of birth"), 10, "DD/MM/YYYY")}
      {choices("gender", t("लिंग", "Gender"), [
        ["", optional],
        ["female", t("स्त्री", "Female")],
        ["male", t("पुरुष", "Male")],
        ["other", t("इतर", "Other")],
      ])}
      {choices(
        "blood",
        t("रक्तगट", "Blood group"),
        ["", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((b) => [
          b,
          b || optional,
        ]),
      )}
      {input("address", t("पत्ता", "Address"), 300)}
      {input(
        "emergency",
        t("आपत्कालीन संपर्क क्रमांक", "Emergency contact number"),
        10,
        "98765 43210",
      )}
      {input("history", t("वैद्यकीय इतिहास", "Medical history"), 1000)}
      {!!error && (
        <View accessibilityRole="alert">
          <Label color="#98242A">{error}</Label>
        </View>
      )}
      {busy ? (
        <ActivityIndicator color={teal} />
      ) : (
        <Button
          icon={Check}
          title={t("प्रोफाइल जतन करा", "Save profile")}
          onPress={() => save()}
        />
      )}
      {member.id && member.relation !== "self" && (
        <Button
          icon={Trash2}
          outline
          title={t("सदस्य हटवा", "Remove member")}
          onPress={() => setConfirm(true)}
        />
      )}
    </>
  );
}
