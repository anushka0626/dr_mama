import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Pressable,
  Linking,
  AppState,
  ActivityIndicator,
  TextInput,
} from "react-native";
import { Phone, Square, RotateCcw } from "lucide-react-native";
import { recommendation } from "./voiceRecommendation";
import { SpeechService, type AnalysisResult } from "./speechService";
import { useResource, type Provider } from "./directory";
import { Button, Label, s, VoiceButton, sage, muted, ink } from "./ui";

type Mode = { sample: boolean; silent: boolean; external: boolean };
function locationFor(result: AnalysisResult, current: number) {
  const place = result.extractedLocation?.trim() || "";
  const words = result.originalText + " " + place;
  if (/कात्रज|katraj/i.test(words)) return 0;
  if (/बिबवेवाडी|बिबेवाडी|bib[wv]e[wv]adi/i.test(words)) return 1;
  return !place || /^(pune|पुणे)$/i.test(place) ? current : -1;
}
export function VoiceSearch({
  lang,
  current,
  areas,
  specialties,
  search,
  openDoctor,
}: {
  lang: number;
  current: number;
  areas: string[][];
  specialties: string[][];
  search: (area: number, specialty: number) => void;
  openDoctor: (id: number) => void;
}) {
  const t = (mr: string, en: string) => (lang ? en : mr);
  const mode = useResource<Mode>("voice/status");
  const [text, setText] = useState("");
  const [stage, setStage] = useState<
    "idle" | "starting" | "recording" | "processing"
  >("idle");
  const [result, setResult] = useState<AnalysisResult>();
  const [error, setError] = useState("");
  const session = useRef(new SpeechService());
  const busy = useRef(false);
  const area = result ? locationFor(result, current) : current;
  const uncertain = !!result && result.confidence < 0.6;
  const category = uncertain ? "General Physician" : result?.specialty;
  const specialty = specialties.findIndex(
    (entry) =>
      entry?.[1].toLowerCase() ===
      (category === "Ophthalmologist"
        ? "eye surgeon"
        : category?.toLowerCase()),
  );
  const preview = useResource<Provider[]>(
    result && !result.isEmergency && area >= 0 && specialty > 0
      ? "providers?area=pilot&kind=doctor&specialty=" + specialty
      : null,
  );
  const reply =
    category && preview.data && area >= 0 && !result?.isEmergency
      ? recommendation(category, uncertain, area, areas, preview.data)
      : undefined;
  const reset = () => {
    session.current.stopSpeaking();
    setResult(undefined);
    setError("");
  };
  useEffect(() => {
    session.current = new SpeechService();
    const listener = AppState.addEventListener("change", (next) => {
      if (next === "background") {
        session.current.close();
        session.current = new SpeechService();
        busy.current = false;
        setStage("idle");
      }
    });
    return () => {
      listener.remove();
      session.current.close();
    };
  }, []);
  function speak(message: string) {
    const service = session.current;
    void service.speakMarathi(message).catch(() => {
      if (service === session.current)
        setError(
          t("आवाज ऐकवता आला नाही.", "Could not play the voice response."),
        );
    });
  }
  useEffect(() => {
    if (!result) return;
    if (result.isEmergency) {
      speak(result.emergencyMessageMr || "कृपया 108 वर कॉल करा.");
    } else if (area < 0) {
      speak("सध्या फक्त कात्रज आणि बिबवेवाडी येथील डॉक्टरांच्या नोंदी उपलब्ध आहेत.");
    } else if (reply) {
      speak(
        (uncertain
          ? ""
          : "तुमच्या वर्णनानुसार सुचवलेली शाखा आहे " +
            specialties[specialty][0] +
            ". ") +
          reply.next[0] +
          " " +
          reply.availability[0],
      );
    }
  }, [result, preview.data]);
  async function run(action: "record" | "stop" | "analyze", value = text) {
    if (busy.current || !mode.data) return;
    busy.current = true;
    const service = session.current;
    reset();
    try {
      if (action === "record") {
        setStage("starting");
        await service.startRecording();
        if (service === session.current) setStage("recording");
        return;
      }
      setStage("processing");
      const words =
        action === "stop" ? await service.stopAndTranscribe() : value.trim();
      if (service !== session.current) return;
      setText(words);
      if (!words) throw Error();
      const response = await service.analyzeProblem(words);
      if (service === session.current) setResult(response);
    } catch {
      if (service === session.current)
        setError(
          action === "record"
            ? t(
                "माइकची परवानगी तपासा किंवा खाली लिहा.",
                "Check microphone permission or type below.",
              )
            : t(
                "शोध घेता आला नाही. पुन्हा प्रयत्न करा.",
                "Could not process your words. Please retry.",
              ),
        );
    } finally {
      if (service === session.current) {
        busy.current = false;
        setStage((old) =>
          old === "recording" && action === "record" ? old : "idle",
        );
      }
    }
  }
  useEffect(() => {
    if (stage !== "recording") return;
    const timeout = setTimeout(() => void run("stop"), 30000);
    return () => clearTimeout(timeout);
  }, [stage]);
  if (mode.error)
    return <Button title={t("पुन्हा प्रयत्न करा", "Retry")} onPress={mode.retry} />;
  if (!mode.data) return <ActivityIndicator />;
  if (result?.isEmergency)
    return (
      <View style={[s.stack, { paddingVertical: 22 }]}>
        <View
          style={[
            s.stack,
            { backgroundColor: "#FFEBEB", padding: 20, borderRadius: 20 },
          ]}
        >
          <Label bold color="#98242B" size={24}>
            {t("तातडीची मदत", "Emergency help")}
          </Label>
          <Label>
            {lang
              ? "This may be an emergency. Call 108 for an ambulance."
              : result.emergencyMessageMr}
          </Label>
          <Pressable
            accessibilityRole="button"
            style={[
              s.row,
              { padding: 18, borderRadius: 18, backgroundColor: "#AB2229" },
            ]}
            onPress={() =>
              void Linking.openURL("tel:108").catch(() =>
                setError(t("108 डायल करा", "Dial 108 manually")),
              )
            }
          >
            <Phone color="white" />
            <Label bold size={22} color="white">
              {t("108 वर कॉल करा", "Call 108")}
            </Label>
          </Pressable>
        </View>
        <Label>{text}</Label>
        {!!error && <Label>{error}</Label>}
        <Button outline title={t("मजकूर बदला", "Edit text")} onPress={reset} />
      </View>
    );
  return (
    <View style={[s.stack, { paddingVertical: 10 }]}>
      {(mode.data.sample || mode.data.silent) && (
        <View style={s.note}>
          {mode.data.sample && (
            <Label>
              {t(
                "सराव • रेकॉर्ड केल्यावर नमुना मजकूर दिसेल. शोधण्यासाठी खाली लिहा.",
                "Demo • Recording returns sample words. Type below for your own search.",
              )}
            </Label>
          )}
          {mode.data.silent && (
            <Label size={15}>
              {t("नमुना ध्वनी मूक आहे.", "Spoken replies are silent in demo mode.")}
            </Label>
          )}
        </View>
      )}
      {mode.data.external && (
        <Label color={muted}>
          {t(
            "आवाज आणि मजकूर प्रक्रियेसाठी Sarvam कडे पाठवला जाऊ शकतो.",
            "Audio and text may be sent to Sarvam for processing.",
          )}
        </Label>
      )}
      {stage === "idle" ? (
        <>
          {!result && (
            <View style={s.center}>
              <VoiceButton
                title={t("बोला", "Record")}
                onPress={() => void run("record")}
              />
              <Label color={muted}>
                {t(
                  "मराठी किंवा इंग्रजीत सांगा • ३० सेकंद",
                  "Marathi or English • Up to 30 seconds",
                )}
              </Label>
            </View>
          )}
          <Label bold left>
            {t("तुमचे शब्द", "Your words")}
          </Label>
          <TextInput
            multiline
            maxLength={1500}
            accessibilityLabel={t("तुमचे शब्द", "Your words")}
            placeholder={t(
              "उदा. कात्रजमध्ये डोळ्यांचे डॉक्टर",
              "Example: eye doctor in Katraj",
            )}
            placeholderTextColor={muted}
            value={text}
            onChangeText={(v) => {
              reset();
              setText(v);
            }}
            style={{
              borderColor: muted,
              borderWidth: 1,
              borderRadius: 16,
              padding: 14,
              minHeight: 84,
              fontSize: 18,
              color: ink,
              backgroundColor: "white",
            }}
          />
          {result ? (
            <>
              {area < 0 ? (
                <Label>
                  {t(
                    "सध्या कात्रज किंवा बिबवेवाडी निवडा.",
                    "Please use Katraj or Bibwewadi for this pilot.",
                  )}
                </Label>
              ) : specialty < 1 ? (
                <Label>
                  {t("शाखा सापडली नाही.", "Specialty unavailable.")}
                </Label>
              ) : (
                <>
                  <View
                    style={[
                      s.stack,
                      { backgroundColor: sage, borderRadius: 16, padding: 16 },
                    ]}
                  >
                    <Label color={muted} size={15}>
                      {t("सुचवलेली शाखा", "Suggested specialty")}
                    </Label>
                    <Label bold size={20}>
                      {specialties[specialty][lang]} · {areas[area][lang]}
                    </Label>
                    {reply ? (
                      <>
                        <Label left>{reply.next[lang]}</Label>
                        <Label left>{reply.availability[lang]}</Label>
                        {reply.match && (
                          <>
                            <Label color={muted} size={15}>
                              {t(
                                "नोंदीची पडताळणी बाकी आहे.",
                                "Listing pending verification.",
                              )}
                            </Label>
                            <Button
                              title={t(
                                "डॉक्टरचे प्रोफाइल पहा",
                                "View doctor profile",
                              )}
                              onPress={() => openDoctor(reply.match.id)}
                            />
                          </>
                        )}
                      </>
                    ) : preview.error ? (
                      <Button
                        title={t("पुन्हा प्रयत्न करा", "Retry")}
                        onPress={preview.retry}
                      />
                    ) : (
                      <ActivityIndicator />
                    )}
                  </View>
                  {reply && (
                    <Button
                      outline
                      title={
                        reply.match
                          ? t("सर्व जुळणारे डॉक्टर पहा", "See all matches")
                          : t("या भागातील सर्व डॉक्टर", "Browse local doctors")
                      }
                      onPress={() =>
                        search(
                          reply.match?.area ?? area,
                          reply.match ? specialty : 0,
                        )
                      }
                    />
                  )}
                </>
              )}
              <Button
                outline
                icon={RotateCcw}
                title={t("पुन्हा बोला", "Record again")}
                onPress={() => void run("record")}
              />
            </>
          ) : text.trim() ? (
            <Button
              title={t("मजकूर तपासा", "Check my words")}
              onPress={() => void run("analyze")}
            />
          ) : mode.data.sample ? (
            <Button
              outline
              title={t("नमुना पहा", "Try sample")}
              onPress={() => void run("analyze", "कात्रजमध्ये गुडघा दुखतो")}
            />
          ) : null}
        </>
      ) : stage === "recording" ? (
        <>
          <Label bold size={23} color="#AB2229">
            {t("ऐकत आहे…", "Listening…")}
          </Label>
          <Button
            title={t("थांबा आणि तपासा", "Stop and review")}
            icon={Square}
            onPress={() => void run("stop")}
          />
        </>
      ) : (
        <ActivityIndicator />
      )}
      {!!error && <Label color="#98242B">{error}</Label>}
      <Label color={muted} size={15}>
        {t(
          "फक्त डॉक्टर शोधण्यासाठी. आपत्कालीन मदतीसाठी 108 वर कॉल करा.",
          "For doctor search only. In an emergency, call 108.",
        )}
      </Label>
    </View>
  );
}
