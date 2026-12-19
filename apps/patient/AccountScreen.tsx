import React, { useContext, useEffect, useState } from "react";
import { TextInput, View, ActivityIndicator } from "react-native";
import {
  Smartphone,
  MessageSquareText,
  UserRound,
  LogOut,
  Trash2,
} from "lucide-react-native";
import { Button, Label, s, Preferences, ink, muted } from "./ui";
import { teal } from "./Brand";
import { accountRequest, type Account } from "./account";

export default function AccountScreen({
  patient,
  complete,
  cancel,
}: {
  patient: Account | null;
  complete: (account: Account | null, deleted?: boolean) => Promise<void>;
  cancel: () => void;
}) {
  const { lang, scale } = useContext(Preferences);
  const t = (mr: string, en: string) => (lang ? en : mr);
  const [mobile, setMobile] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [otp, setOtp] = useState("");
  const [registration, setRegistration] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!cooldown) return;
    const id = setTimeout(() => setCooldown((n) => Math.max(0, n - 1)), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);
  const errors: Record<string, string> = {
    mobile: t(
      "१० अंकी मोबाइल क्रमांक लिहा.",
      "Enter a valid 10-digit Indian mobile number.",
    ),
    incorrect: t("OTP चुकीचा आहे. पुन्हा प्रयत्न करा.", "Incorrect OTP. Try again."),
    locked: t(
      "खूप प्रयत्न झाले. नवीन OTP मागवा.",
      "Too many attempts. Request a new OTP.",
    ),
    expired: t(
      "मुदत संपली. नवीन OTP मागवा.",
      "Session expired. Request a new OTP.",
    ),
    wait: t(
      "नवीन OTP साठी ३० सेकंद थांबा.",
      "Wait 30 seconds before requesting another code.",
    ),
    name: t(
      "कृपया तुमचे नाव लिहा.",
      "Enter your name using at least two characters.",
    ),
    disabled: t("नमुना लॉगिन उपलब्ध नाही.", "Mock sign-in is disabled."),
  };
  async function run(
    action: "request" | "verify" | "register" | "logout" | "account",
  ) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (action === "request" && !/^[6-9]\d{9}$/.test(mobile))
        throw Error("mobile");
      if (action === "verify" && code.length !== 6) throw Error("incorrect");
      const payload =
        action === "request"
          ? { mobile }
          : action === "verify"
            ? { mobile, code }
            : action === "register"
              ? { registration, name }
              : undefined;
      const result = await accountRequest(action, payload);
      if (result.mockOtp) {
        setOtp(result.mockOtp);
        setCode("");
        setCooldown(result.resendAfter ?? 30);
      } else if (result.registration) {
        setRegistration(result.registration);
        setOtp("");
        setCode("");
      } else if (result.patient !== undefined)
        await complete(result.patient, action === "account");
    } catch (e) {
      const key = (e as Error).message;
      if (key === "expired" && patient) {
        await complete(null);
        return;
      }
      if (key === "expired") {
        setRegistration("");
        setOtp("");
        setCode("");
      }
      setError(
        errors[key] ??
          t(
            "संपर्क झाला नाही. पुन्हा प्रयत्न करा.",
            "Could not connect. Please try again.",
          ),
      );
    } finally {
      setBusy(false);
    }
  }
  const action = registration ? "register" : otp ? "verify" : "request";
  const title = registration
    ? t("तुमचे नाव", "Your name")
    : otp
      ? t("OTP तपासा", "Verify OTP")
      : t("मोबाइल क्रमांक", "Mobile number");
  const Icon =
    registration || patient ? UserRound : otp ? MessageSquareText : Smartphone;
  const digits = (value: string) =>
    value
      .replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406))
      .replace(/\D/g, "");
  return (
    <View style={[s.stack, { paddingVertical: 15 }]}>
      <View style={s.center}>
        <Icon size={50} color={teal} />
        <Label bold size={24}>
          {patient ? patient.name : title}
        </Label>
        {(patient || otp || registration) && (
          <Label color={muted}>+91 {patient?.mobile ?? mobile}</Label>
        )}
      </View>
      {!patient && (
        <View style={s.note}>
          <Label size={16}>
            {t(
              "फक्त चाचणीसाठी. काल्पनिक क्रमांक आणि नाव वापरा. SMS पाठवला जाणार नाही.",
              "Local demo only. Use a fictional number and name. No SMS will be sent.",
            )}
          </Label>
          {otp && (
            <>
              <Label bold size={25} color={teal}>
                {t("नमुना OTP", "Mock OTP")} · {otp}
              </Label>
              <Label size={15}>
                {t("५ मिनिटांसाठी वैध", "Valid for 5 minutes")}
              </Label>
            </>
          )}
        </View>
      )}
      {!patient && (
        <View style={[s.row, s.field]}>
          {action === "request" && <Label bold>+91</Label>}
          <TextInput
            key={action}
            accessibilityLabel={title}
            style={{
              flex: 1,
              minWidth: 0,
              paddingVertical: 12,
              color: ink,
              fontSize: 19 * scale,
              letterSpacing: registration ? 0 : 1,
            }}
            placeholder={
              registration
                ? t("पूर्ण नाव", "Full name")
                : otp
                  ? t("६ अंकी OTP", "6-digit OTP")
                  : "98765 43210"
            }
            placeholderTextColor={muted}
            keyboardType={registration ? "default" : "number-pad"}
            autoCapitalize={registration ? "words" : "none"}
            maxLength={registration ? 80 : otp ? 6 : 16}
            editable={!busy}
            value={registration ? name : otp ? code : mobile}
            onChangeText={(v) => {
              setError("");
              if (registration) setName(v);
              else if (otp) setCode(digits(v).slice(0, 6));
              else
                setMobile(
                  digits(v)
                    .replace(/^91(?=\d{10}$)/, "")
                    .slice(0, 10),
                );
            }}
            onSubmitEditing={() => run(action)}
          />
        </View>
      )}
      {error && (
        <View accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Label color="#98242A">{error}</Label>
        </View>
      )}
      {busy ? (
        <ActivityIndicator size="large" color={teal} />
      ) : patient ? (
        confirm ? (
          <>
            <Label>
              {t(
                  "खाते, कुटुंबाची प्रोफाइल, भेटी, आरोग्य नोंदी, प्रिस्क्रिप्शन आणि आठवणी कायमच्या हटवायच्या का?",
                  "Permanently delete this demo account, family profiles, visits, health records, prescriptions, reminders and saved activity on this device?",
              )}
            </Label>
            <Button
              title={t("खाते ठेवा", "Keep account")}
              onPress={() => setConfirm(false)}
            />
            <Button
              outline
              icon={Trash2}
              title={t("कायमचे हटवा", "Delete permanently")}
              onPress={() => run("account")}
            />
          </>
        ) : (
          <>
            <Button
              title={t("लॉग आउट", "Log out")}
              icon={LogOut}
              onPress={() => run("logout")}
            />
            <Button
              outline
              icon={Trash2}
              title={t("खाते हटवा", "Delete account")}
              onPress={() => setConfirm(true)}
            />
          </>
        )
      ) : (
        <>
          <Button
            title={
              registration
                ? t("खाते तयार करा", "Create account")
                : otp
                  ? t("OTP पडताळा", "Verify code")
                  : t("नमुना OTP मिळवा", "Get mock OTP")
            }
            onPress={() => run(action)}
          />
          {otp &&
            (cooldown ? (
              <Label size={16} color={muted}>
                {t("पुन्हा OTP मागवा • ", "Resend in ")}
                {cooldown} s
              </Label>
            ) : (
              <Button
                outline
                title={t("पुन्हा OTP मागवा", "Resend code")}
                onPress={() => run("request")}
              />
            ))}
          {otp || registration ? (
            <Button
              outline
              title={t("क्रमांक बदला", "Change number")}
              onPress={() => {
                setCode("");
                setRegistration("");
                setOtp("");
                setError("");
                setName("");
              }}
            />
          ) : (
            <Button
              outline
              title={t("अतिथी म्हणून पुढे जा", "Continue as guest")}
              onPress={cancel}
            />
          )}
        </>
      )}
    </View>
  );
}
