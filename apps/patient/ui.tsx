import React, { createContext, useContext } from "react";
import {
  Pressable,
  Text,
  TextInput,
  View,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import {
  CheckCircle2,
  Mic,
  Pencil,
  XCircle,
  Search,
  LucideIcon,
} from "lucide-react-native";
import { teal } from "./Brand";

export const ink = "#203733",
  stone = "#FAF7F1",
  sage = "#E3EBE4",
  muted = "#506760";
export const Preferences = createContext({ lang: 0, scale: 1, loaded: false });
export const fonts = {
  Marathi: require("@expo-google-fonts/noto-sans-devanagari/600SemiBold/NotoSansDevanagari_600SemiBold.ttf"),
  MarathiBold: require("@expo-google-fonts/noto-sans-devanagari/700Bold/NotoSansDevanagari_700Bold.ttf"),
  English: require("@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf"),
  EnglishBold: require("@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf"),
};
export function Label({
  children,
  size = 17,
  color = ink,
  bold = false,
  left = false,
}: {
  children: React.ReactNode;
  size?: number;
  color?: string;
  bold?: boolean;
  left?: boolean;
}) {
  const { scale, loaded } = useContext(Preferences);
  const mr = /[\u0900-\u097F]/.test(React.Children.toArray(children).join(""));
  return (
    <Text
      style={{
        fontFamily: loaded
          ? (mr ? "Marathi" : "English") + (bold ? "Bold" : "")
          : undefined,
        color,
        fontSize: size * scale,
        lineHeight: Math.ceil(size * scale * (mr ? 1.5 : 1.35)),
        textAlign: left ? "left" : "center",
        flexShrink: 1,
        paddingTop: mr ? 3 : 0,
      }}
    >
      {children}
    </Text>
  );
}
export function Button({
  title,
  onPress,
  icon: Icon,
  outline = false,
  selected,
  small = false,
}: {
  title: string;
  onPress: () => void;
  icon?: LucideIcon;
  outline?: boolean;
  selected?: boolean;
  small?: boolean;
}) {
  const color = outline ? teal : "white";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        s.row,
        s.button,
        {
          backgroundColor: outline ? "white" : teal,
          opacity: pressed ? 0.74 : 1,
          minHeight: small ? 48 : 58,
        },
      ]}
    >
      {Icon && <Icon size={23} color={color} />}
      <Label size={small ? 16 : 19} bold color={color}>
        {title}
      </Label>
      {selected && <CheckCircle2 color={color} size={22} />}
    </Pressable>
  );
}
export function Field({
  value,
  update,
  submit,
  hint,
  edit = false,
}: {
  value: string;
  update: (v: string) => void;
  submit: () => void;
  hint: string;
  edit?: boolean;
}) {
  const [focused, setFocused] = React.useState(false);
  const { scale, lang, loaded } = useContext(Preferences);
  return (
    <View
      style={[s.row, s.field, focused && { borderColor: teal, borderWidth: 2 }]}
    >
      {edit ? (
        <Pencil color={teal} size={22} />
      ) : (
        <Search color={teal} size={22} />
      )}
      <TextInput
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChangeText={update}
        maxLength={120}
        accessibilityLabel={hint}
        placeholder={hint}
        placeholderTextColor={muted}
        onSubmitEditing={submit}
        returnKeyType="search"
        style={{
          flex: 1,
          minWidth: 0,
          fontFamily: loaded ? (lang ? "English" : "Marathi") : undefined,
          fontSize: 17 * scale,
          color: ink,
          paddingVertical: 10,
        }}
      />
      {!!value && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={lang ? "Clear search" : "शोध पुसा"}
          onPress={() => update("")}
          style={[s.icon, { marginRight: -12 }]}
        >
          <XCircle color={muted} size={24} />
        </Pressable>
      )}
    </View>
  );
}
export function VoiceButton({
  title,
  onPress,
}: {
  title: string;
  onPress: () => void;
}) {
  const { scale } = useContext(Preferences);
  const { height } = useWindowDimensions();
  const width = (height < 750 ? 120 : 146) * scale;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => ({
        padding: 8,
        borderRadius: 140,
        backgroundColor: "#E9EEE5",
        alignSelf: "center",
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <View
        style={{ padding: 8, borderRadius: 130, backgroundColor: "#D2E1D8" }}
      >
        <View
          style={{
            width,
            height: width,
            borderRadius: 120,
            backgroundColor: teal,
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
          }}
        >
          <Mic size={height < 750 ? 46 : 57} color="white" strokeWidth={2.4} />
          <Label size={18} bold color="white">
            {title}
          </Label>
        </View>
      </View>
    </Pressable>
  );
}
export const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  button: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: teal,
  },
  field: {
    backgroundColor: "white",
    paddingHorizontal: 17,
    minHeight: 54,
    borderRadius: 18,
    borderWidth: 1.4,
    borderColor: "#B8C9C1",
  },
  card: {
    backgroundColor: "white",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#D5DCD7",
    shadowColor: "#163E35",
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
    padding: 16,
    gap: 12,
  },
  stack: { gap: 14 },
  center: { alignItems: "center", justifyContent: "center", gap: 12 },
  fill: { flex: 1 },
  tile: {
    flex: 1,
    backgroundColor: sage,
    borderRadius: 18,
    padding: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  icon: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 48,
    minHeight: 48,
  },
  note: { backgroundColor: "#F9EAD5", padding: 14, borderRadius: 16, gap: 6 },
});
