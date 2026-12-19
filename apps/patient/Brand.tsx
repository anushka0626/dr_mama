import Svg, { Path, G, Circle } from "react-native-svg";
import { View } from "react-native";

export const teal = "#1D605A";
export function Mark({ size = 92, light = false }) {
  const ink = light ? teal : "#fff";
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path
        fill={light ? "white" : teal}
        d="M50 94C38 85 3 63 3 34C3 9 30-4 50 14C70-4 97 9 97 34C97 63 62 85 50 94Z"
      />
      <G stroke={ink} strokeWidth={4} fill="none" strokeLinecap="round">
        <Path d="M34 24Q23 21 27 36C31 56 50 56 54 36Q58 21 47 24M40 51V58A13 13 0 0 0 66 58V49" />
        <Circle cx="66" cy="43" r="6" />
      </G>
      <Circle cx="34" cy="24" r="3.5" fill={ink} />
      <Circle cx="47" cy="24" r="3.5" fill={ink} />
    </Svg>
  );
}

export function Fort() {
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", bottom: 0, left: 0, right: 0 }}
    >
      <Svg
        width="100%"
        height={160}
        viewBox="0 0 400 160"
        preserveAspectRatio="none"
      >
        <Path fill="#E5E9DE" d="M0 118C99 59 189 126 333 40L400 4V160H0Z" />
        <Path fill="#D6E0D6" d="M0 77Q111 137 245 104T400 99V160H0Z" />
        <G fill="#A9BFB4">
          <Path d="M0 128H400V160H0ZM70 107H330V151H70Z" />
          {[44, 108, 292, 356].map((x) => (
            <G
              key={x}
              transform={`translate(${x} ${x === 44 || x === 356 ? 22 : 0})`}
            >
              <Path d="M-17 125V86H17V125ZM-23 86L0 72L23 86ZM-2 74L0 63L2 74Z" />
              {[-9, 0, 9].map((i) => (
                <Path key={i} fill="#829F96" d={`M${i - 2} 98v-6h4v6Z`} />
              ))}
            </G>
          ))}
        </G>
        <G fill="#8DA99E">
          <Path d="M125 149V95H153V76H247V95H275V149H218V124Q200 92 182 124V149ZM142 76L172 65H228L258 76ZM170 66V54H230V66ZM163 54L200 41L237 54ZM199 45V19H201V45Z" />
          {Array.from({ length: 13 }, (_, i) => (
            <Path key={i} d={`M${127 + i * 11.5} 98v-8h7v8Z`} />
          ))}
          {[-20, -10, 0, 10, 20].map((i) => (
            <Path key={i} fill="#DBE4DB" d={`M${198 + i} 65v-8h4v8Z`} />
          ))}
          <Path fill="#C58D58" d="M201 19L225 23L216 26L225 30L201 32Z" />
        </G>
        <Path fill="#C0D1C6" d="M0 136Q82 129 152 147T400 126V160H0Z" />
      </Svg>
    </View>
  );
}
