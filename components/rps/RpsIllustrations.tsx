// components/rps/RpsIllustrations.tsx
// High-fidelity 3D vector graphics for Rock Paper Scissors:
// - Robotic Hand (Opponent, electric blue joints, metallic shell)
// - Human Hand (Player, crimson wrist gadget, navy sleeve, natural tones)
// - Rock, Paper, Scissors selection card 3D illustrations
import React, { useId } from 'react';
import Svg, {
  G,
  Path,
  Rect,
  Circle,
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
  Polygon,
} from 'react-native-svg';
import { Pose } from '../../lib/rps/rpsTypes';

function useSvgUid(prefix: string): string {
  const raw = useId();
  return `${prefix}_${raw.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

// ────────────────────────────────────────────────────────────────────────────
// 1. ROBOTIC HAND (Opponent — Facing Right towards center)
// ────────────────────────────────────────────────────────────────────────────
export function RoboticHandIllustration({
  pose = 'fist',
  width = 280,
  height = 190,
}: {
  pose?: Pose;
  width?: number;
  height?: number;
}) {
  const uid = useSvgUid('robo');
  const normalizedPose = pose === 'rock' ? 'fist' : pose;

  return (
    <Svg width={width} height={height} viewBox="0 0 340 230" fill="none">
      <Defs>
        <LinearGradient id={`${uid}_arm`} x1="0" y1="0" x2="1" y2="0.6">
          <Stop offset="0%" stopColor="#8EA3BE" />
          <Stop offset="30%" stopColor="#D5E3F2" />
          <Stop offset="70%" stopColor="#9AB0CB" />
          <Stop offset="100%" stopColor="#607693" />
        </LinearGradient>

        <LinearGradient id={`${uid}_joint`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#0B2B5C" />
          <Stop offset="50%" stopColor="#0052CC" />
          <Stop offset="100%" stopColor="#051937" />
        </LinearGradient>

        <LinearGradient id={`${uid}_glow`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0%" stopColor="#00DAF3" />
          <Stop offset="50%" stopColor="#0091FF" />
          <Stop offset="100%" stopColor="#00DAF3" />
        </LinearGradient>

        <LinearGradient id={`${uid}_finger`} x1="0" y1="0" x2="0.5" y2="1">
          <Stop offset="0%" stopColor="#FFFFFF" />
          <Stop offset="35%" stopColor="#CDDCED" />
          <Stop offset="80%" stopColor="#8A9FB9" />
          <Stop offset="100%" stopColor="#4A607A" />
        </LinearGradient>
      </Defs>

      {/* Forearm & Cuff */}
      <Path
        d="M0 64 L104 74 C118 76 126 84 129 98 L134 152 C131 166 118 174 102 174 L0 182 Z"
        fill={`url(#${uid}_arm)`}
      />
      <Path d="M26 67 L30 179" stroke="#485D77" strokeWidth="2.2" />
      <Path d="M74 71 L79 175" stroke="#485D77" strokeWidth="2.2" />

      {/* Blue LED accent strip along arm */}
      <Path
        d="M8 122 L94 124"
        stroke={`url(#${uid}_glow)`}
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Mechanical Wrist Collar */}
      <Rect
        x="106"
        y="78"
        width="28"
        height="90"
        rx="8"
        fill={`url(#${uid}_joint)`}
        stroke="#00DAF3"
        strokeWidth="1.5"
      />
      <Circle cx="120" cy="123" r="7" fill="#00DAF3" />
      <Circle cx="120" cy="123" r="3" fill="#FFFFFF" />

      {/* Palm Core Housing */}
      <Path
        d="M132 88 C142 78 168 76 196 84 C218 90 228 104 228 126 C228 148 214 162 186 165 C158 168 138 156 132 146 Z"
        fill={`url(#${uid}_arm)`}
        stroke="#607693"
        strokeWidth="1.5"
      />
      <Circle cx="176" cy="124" r="13" fill={`url(#${uid}_joint)`} stroke="#00DAF3" strokeWidth="1.5" />
      <Circle cx="176" cy="124" r="5.5" fill="#00DAF3" />

      {normalizedPose === 'scissors' ? (
        <G>
          {/* Index Finger (Extended upward-right) */}
          <G transform="rotate(-11 200 94)">
            <Circle cx="204" cy="94" r="8.5" fill={`url(#${uid}_joint)`} stroke="#00DAF3" strokeWidth="1.5" />
            <Rect x="209" y="86" width="40" height="16" rx="6" fill={`url(#${uid}_finger)`} />
            <Circle cx="249" cy="94" r="7.5" fill={`url(#${uid}_joint)`} stroke="#00DAF3" strokeWidth="1" />
            <Path
              d="M251 87 L300 89 C308 90 312 95 310 100 C308 104 302 104 296 103 L251 101 Z"
              fill={`url(#${uid}_finger)`}
            />
          </G>

          {/* Middle Finger (Extended lower-right) */}
          <G transform="rotate(10 202 118)">
            <Circle cx="206" cy="118" r="8.5" fill={`url(#${uid}_joint)`} stroke="#00DAF3" strokeWidth="1.5" />
            <Rect x="211" y="110" width="42" height="16" rx="6" fill={`url(#${uid}_finger)`} />
            <Circle cx="253" cy="118" r="7.5" fill={`url(#${uid}_joint)`} stroke="#00DAF3" strokeWidth="1" />
            <Path
              d="M255 111 L308 113 C316 114 320 119 318 124 C316 128 310 128 304 127 L255 125 Z"
              fill={`url(#${uid}_finger)`}
            />
          </G>

          {/* Curled Ring & Pinky */}
          <Rect x="188" y="138" width="28" height="15" rx="7.5" fill={`url(#${uid}_finger)`} stroke="#4A607A" strokeWidth="1" />
          <Rect x="180" y="152" width="24" height="14" rx="7" fill={`url(#${uid}_finger)`} stroke="#4A607A" strokeWidth="1" />

          {/* Thumb clamping curled ring & pinky cleanly */}
          <Path
            d="M158 134 C170 128 190 132 204 142 C212 148 210 158 200 162 C186 166 168 158 158 146 Z"
            fill={`url(#${uid}_finger)`}
            stroke="#607693"
            strokeWidth="1.5"
          />
          <Circle cx="192" cy="146" r="5.5" fill={`url(#${uid}_joint)`} stroke="#00DAF3" strokeWidth="1" />
        </G>
      ) : normalizedPose === 'paper' ? (
        <G>
          {/* Index */}
          <G transform="rotate(-10 198 86)">
            <Rect x="200" y="79" width="42" height="14" rx="6" fill={`url(#${uid}_finger)`} />
            <Circle cx="242" cy="86" r="7" fill={`url(#${uid}_joint)`} stroke="#00DAF3" strokeWidth="1" />
            <Path d="M244 80 L295 82 C302 83 305 88 302 92 C300 96 294 96 288 95 L244 93 Z" fill={`url(#${uid}_finger)`} />
          </G>
          {/* Middle */}
          <G transform="rotate(-2 204 106)">
            <Rect x="206" y="99" width="46" height="15" rx="6" fill={`url(#${uid}_finger)`} />
            <Circle cx="252" cy="106" r="7" fill={`url(#${uid}_joint)`} stroke="#00DAF3" strokeWidth="1" />
            <Path d="M254 100 L312 102 C320 103 322 108 320 112 C317 116 312 116 306 115 L254 113 Z" fill={`url(#${uid}_finger)`} />
          </G>
          {/* Ring */}
          <G transform="rotate(6 202 126)">
            <Rect x="202" y="119" width="42" height="14" rx="6" fill={`url(#${uid}_finger)`} />
            <Circle cx="244" cy="126" r="7" fill={`url(#${uid}_joint)`} stroke="#00DAF3" strokeWidth="1" />
            <Path d="M246 120 L298 122 C305 123 308 128 305 132 C302 136 296 136 290 135 L246 133 Z" fill={`url(#${uid}_finger)`} />
          </G>
          {/* Pinky */}
          <G transform="rotate(14 194 146)">
            <Rect x="194" y="139" width="36" height="13" rx="5.5" fill={`url(#${uid}_finger)`} />
            <Circle cx="230" cy="145" r="6" fill={`url(#${uid}_joint)`} stroke="#00DAF3" strokeWidth="1" />
            <Path d="M232 140 L276 142 C282 143 284 147 282 150 C280 153 275 153 270 152 L232 150 Z" fill={`url(#${uid}_finger)`} />
          </G>
          {/* Outstretched Thumb below palm */}
          <G transform="rotate(34 170 154)">
            <Rect x="172" y="148" width="32" height="15" rx="7" fill={`url(#${uid}_finger)`} />
            <Circle cx="204" cy="155.5" r="6.5" fill={`url(#${uid}_joint)`} stroke="#00DAF3" strokeWidth="1" />
            <Path d="M206 149 L244 151 C250 152 252 156 250 160 C248 163 243 163 238 162 L206 161 Z" fill={`url(#${uid}_finger)`} />
          </G>
        </G>
      ) : (
        <G>
          {/* FIST / ROCK */}
          <Rect x="198" y="80" width="38" height="20" rx="9" fill={`url(#${uid}_finger)`} stroke="#4A607A" strokeWidth="1" />
          <Circle cx="228" cy="90" r="5.5" fill={`url(#${uid}_joint)`} stroke="#00DAF3" strokeWidth="1" />

          <Rect x="206" y="100" width="40" height="20" rx="9" fill={`url(#${uid}_finger)`} stroke="#4A607A" strokeWidth="1" />
          <Circle cx="236" cy="110" r="5.5" fill={`url(#${uid}_joint)`} stroke="#00DAF3" strokeWidth="1" />

          <Rect x="202" y="120" width="38" height="20" rx="9" fill={`url(#${uid}_finger)`} stroke="#4A607A" strokeWidth="1" />
          <Circle cx="232" cy="130" r="5.5" fill={`url(#${uid}_joint)`} stroke="#00DAF3" strokeWidth="1" />

          <Rect x="192" y="140" width="34" height="18" rx="8" fill={`url(#${uid}_finger)`} stroke="#4A607A" strokeWidth="1" />
          <Circle cx="218" cy="149" r="5" fill={`url(#${uid}_joint)`} stroke="#00DAF3" strokeWidth="1" />

          {/* Clamped Thumb */}
          <Path
            d="M166 98 C180 90 200 92 214 102 C224 110 223 124 210 130 C196 136 178 132 168 120 Z"
            fill={`url(#${uid}_finger)`}
            stroke="#607693"
            strokeWidth="1.5"
          />
          <Circle cx="202" cy="112" r="6.5" fill={`url(#${uid}_joint)`} stroke="#00DAF3" strokeWidth="1.5" />
          <Circle cx="202" cy="112" r="2.5" fill="#FFFFFF" />
        </G>
      )}
    </Svg>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// 2. HUMAN HAND (Player — Facing Left towards center)
// ────────────────────────────────────────────────────────────────────────────
export function HumanHandIllustration({
  pose = 'fist',
  width = 280,
  height = 190,
}: {
  pose?: Pose;
  width?: number;
  height?: number;
}) {
  const uid = useSvgUid('human');
  const normalizedPose = pose === 'rock' ? 'fist' : pose;

  return (
    <Svg width={width} height={height} viewBox="0 0 340 230" fill="none">
      <Defs>
        <LinearGradient id={`${uid}_sleeve`} x1="1" y1="0" x2="0" y2="0.8">
          <Stop offset="0%" stopColor="#1E2842" />
          <Stop offset="50%" stopColor="#2D3B5C" />
          <Stop offset="100%" stopColor="#121828" />
        </LinearGradient>

        <LinearGradient id={`${uid}_cuff`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#2A101A" />
          <Stop offset="50%" stopColor="#551425" />
          <Stop offset="100%" stopColor="#1E0A12" />
        </LinearGradient>

        <LinearGradient id={`${uid}_skin`} x1="1" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#FFD8B8" />
          <Stop offset="40%" stopColor="#F5B98A" />
          <Stop offset="80%" stopColor="#D98A55" />
          <Stop offset="100%" stopColor="#A8572A" />
        </LinearGradient>

        <LinearGradient id={`${uid}_shadow`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#D98A55" />
          <Stop offset="100%" stopColor="#8A401C" />
        </LinearGradient>
      </Defs>

      {/* Forearm / Navy Suit Sleeve */}
      <Path
        d="M340 64 L236 74 C222 76 214 84 211 98 L206 152 C209 166 222 174 238 174 L340 182 Z"
        fill={`url(#${uid}_sleeve)`}
      />
      <Path d="M314 67 L310 179" stroke="#121828" strokeWidth="2.2" />
      <Path d="M266 71 L261 175" stroke="#121828" strokeWidth="2.2" />

      {/* High-Tech Wrist Cuff */}
      <Rect
        x="204"
        y="78"
        width="30"
        height="90"
        rx="8"
        fill={`url(#${uid}_cuff)`}
        stroke="#FF3B57"
        strokeWidth="1.5"
      />
      <Rect x="213" y="111" width="14" height="24" rx="4" fill="#FF1744" />
      <Rect x="216" y="116" width="8" height="14" rx="2" fill="#FFA1B0" />

      {/* Hand Palm Core */}
      <Path
        d="M208 88 C198 78 172 76 144 84 C122 90 112 104 112 126 C112 148 126 162 154 165 C182 168 202 156 208 146 Z"
        fill={`url(#${uid}_skin)`}
      />

      {normalizedPose === 'scissors' ? (
        <G>
          {/* Index Finger (up-left) */}
          <G transform="rotate(11 140 94)">
            <Path
              d="M138 86 L64 88 C54 89 49 94 51 100 C53 105 59 105 67 104 L138 101 Z"
              fill={`url(#${uid}_skin)`}
            />
            <Path d="M110 88 L112 101 M86 89 L88 102" stroke={`url(#${uid}_shadow)`} strokeWidth="1.5" />
          </G>

          {/* Middle Finger (lower-left) */}
          <G transform="rotate(-10 138 118)">
            <Path
              d="M136 110 L54 112 C44 113 40 118 42 124 C44 129 50 129 58 128 L136 125 Z"
              fill={`url(#${uid}_skin)`}
            />
            <Path d="M108 112 L110 125 M82 113 L84 126" stroke={`url(#${uid}_shadow)`} strokeWidth="1.5" />
          </G>

          {/* Curled Ring & Pinky */}
          <Rect x="124" y="138" width="30" height="17" rx="8.5" fill={`url(#${uid}_skin)`} stroke="#B36537" strokeWidth="1" />
          <Rect x="134" y="153" width="26" height="15" rx="7.5" fill={`url(#${uid}_skin)`} stroke="#B36537" strokeWidth="1" />

          {/* Thumb clamping curled ring & pinky */}
          <Path
            d="M182 134 C170 128 150 132 136 142 C128 148 130 158 140 162 C154 166 172 158 182 146 Z"
            fill={`url(#${uid}_skin)`}
            stroke="#B36537"
            strokeWidth="1.2"
          />
        </G>
      ) : normalizedPose === 'paper' ? (
        <G>
          {/* Index */}
          <G transform="rotate(10 142 86)">
            <Path d="M140 79 L68 81 C60 82 56 87 58 92 C60 96 66 96 74 95 L140 93 Z" fill={`url(#${uid}_skin)`} />
            <Path d="M106 81 L108 93" stroke={`url(#${uid}_shadow)`} strokeWidth="1.5" />
          </G>
          {/* Middle */}
          <G transform="rotate(2 136 106)">
            <Path d="M136 99 L52 101 C44 102 40 107 42 112 C45 116 50 116 58 115 L136 113 Z" fill={`url(#${uid}_skin)`} />
            <Path d="M98 101 L100 113" stroke={`url(#${uid}_shadow)`} strokeWidth="1.5" />
          </G>
          {/* Ring */}
          <G transform="rotate(-6 138 126)">
            <Path d="M138 119 L64 121 C56 122 52 127 55 131 C58 135 64 135 72 134 L138 132 Z" fill={`url(#${uid}_skin)`} />
            <Path d="M104 121 L106 133" stroke={`url(#${uid}_shadow)`} strokeWidth="1.5" />
          </G>
          {/* Pinky */}
          <G transform="rotate(-14 146 146)">
            <Path d="M146 139 L84 141 C78 142 74 146 76 150 C78 153 84 153 90 152 L146 150 Z" fill={`url(#${uid}_skin)`} />
            <Path d="M116 141 L118 151" stroke={`url(#${uid}_shadow)`} strokeWidth="1.5" />
          </G>
          {/* Thumb */}
          <G transform="rotate(-34 170 154)">
            <Path d="M168 148 L104 150 C96 151 94 156 96 160 C98 163 104 163 110 162 L168 160 Z" fill={`url(#${uid}_skin)`} />
          </G>
        </G>
      ) : (
        <G>
          {/* FIST / ROCK */}
          <Rect x="104" y="80" width="40" height="21" rx="10" fill={`url(#${uid}_skin)`} stroke="#B36537" strokeWidth="1" />
          <Path d="M122 84 C124 90 124 96 122 100" stroke={`url(#${uid}_shadow)`} strokeWidth="1.5" />

          <Rect x="94" y="100" width="44" height="22" rx="10.5" fill={`url(#${uid}_skin)`} stroke="#B36537" strokeWidth="1" />
          <Path d="M114 104 C116 110 116 116 114 120" stroke={`url(#${uid}_shadow)`} strokeWidth="1.5" />

          <Rect x="100" y="121" width="42" height="21" rx="10" fill={`url(#${uid}_skin)`} stroke="#B36537" strokeWidth="1" />
          <Path d="M120 125 C122 131 122 137 120 141" stroke={`url(#${uid}_shadow)`} strokeWidth="1.5" />

          <Rect x="114" y="141" width="36" height="19" rx="9" fill={`url(#${uid}_skin)`} stroke="#B36537" strokeWidth="1" />
          <Path d="M132 145 C134 150 134 155 132 158" stroke={`url(#${uid}_shadow)`} strokeWidth="1.5" />

          {/* Clamped Thumb */}
          <Path
            d="M174 98 C160 90 140 92 126 102 C116 110 117 124 130 130 C144 136 162 132 172 120 Z"
            fill={`url(#${uid}_skin)`}
            stroke="#B36537"
            strokeWidth="1.4"
          />
          <Path d="M146 102 C150 110 150 119 144 125" stroke={`url(#${uid}_shadow)`} strokeWidth="2" strokeLinecap="round" />
        </G>
      )}
    </Svg>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// 3. 3D SELECTION CARD ILLUSTRATIONS (Rock, Paper, Scissors)
// ────────────────────────────────────────────────────────────────────────────

export function RockCardIllustration({ size = 72 }: { size?: number }) {
  const uid = useSvgUid('rockCard');
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
      <Defs>
        <RadialGradient id={`${uid}_hi`} cx="35%" cy="30%" r="65%">
          <Stop offset="0%" stopColor="#E2E8F0" />
          <Stop offset="35%" stopColor="#94A3B8" />
          <Stop offset="70%" stopColor="#475569" />
          <Stop offset="100%" stopColor="#1E293B" />
        </RadialGradient>
        <LinearGradient id={`${uid}_f1`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#CBD5E1" />
          <Stop offset="100%" stopColor="#64748B" />
        </LinearGradient>
        <LinearGradient id={`${uid}_f2`} x1="1" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#64748B" />
          <Stop offset="100%" stopColor="#334155" />
        </LinearGradient>
        <LinearGradient id={`${uid}_sh`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#334155" />
          <Stop offset="100%" stopColor="#0F172A" />
        </LinearGradient>
      </Defs>

      <Path d="M12 78 C25 88 75 88 88 78 C75 84 25 84 12 78 Z" fill="rgba(0, 218, 243, 0.25)" />
      <Polygon points="30,18 62,14 84,32 88,64 74,82 34,84 14,68 12,38" fill={`url(#${uid}_hi)`} />
      <Polygon points="30,18 62,14 54,38 32,42" fill={`url(#${uid}_f1)`} opacity="0.9" />
      <Polygon points="62,14 84,32 68,48 54,38" fill={`url(#${uid}_f2)`} opacity="0.8" />
      <Polygon points="84,32 88,64 66,62 68,48" fill={`url(#${uid}_sh)`} opacity="0.85" />
      <Polygon points="88,64 74,82 52,70 66,62" fill={`url(#${uid}_sh)`} opacity="0.95" />
      <Polygon points="74,82 34,84 38,62 52,70" fill={`url(#${uid}_f2)`} opacity="0.9" />
      <Polygon points="34,84 14,68 26,52 38,62" fill={`url(#${uid}_sh)`} opacity="0.8" />
      <Polygon points="14,68 12,38 32,42 26,52" fill={`url(#${uid}_f1)`} opacity="0.85" />
      <Polygon points="12,38 30,18 32,42" fill="#E2E8F0" opacity="0.6" />
      <Polygon points="32,42 54,38 68,48 66,62 52,70 38,62 26,52" fill={`url(#${uid}_f1)`} opacity="0.7" />
      <Path d="M38 62 L48 50 L64 54" stroke="#1E293B" strokeWidth="1.2" opacity="0.7" />
      <Path d="M52 70 L58 60" stroke="#0F172A" strokeWidth="1" opacity="0.8" />
    </Svg>
  );
}

export function PaperCardIllustration({ size = 72 }: { size?: number }) {
  const uid = useSvgUid('paperCard');
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
      <Defs>
        <LinearGradient id={`${uid}_sheet`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#FFFFFF" />
          <Stop offset="60%" stopColor="#F1F5F9" />
          <Stop offset="100%" stopColor="#CBD5E1" />
        </LinearGradient>
        <LinearGradient id={`${uid}_clip`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#94A3B8" />
          <Stop offset="50%" stopColor="#475569" />
          <Stop offset="100%" stopColor="#1E293B" />
        </LinearGradient>
      </Defs>

      <Path
        d="M26 22 L74 22 C78 22 81 25 81 29 L81 81 C81 85 78 88 74 88 L26 88 C22 88 19 85 19 81 L19 29 C19 25 22 22 26 22 Z"
        fill="rgba(0, 0, 0, 0.4)"
        transform="translate(4, 4)"
      />
      <Path
        d="M26 18 L74 18 C78 18 81 21 81 25 L81 79 C81 83 78 86 74 86 L26 86 C22 86 19 83 19 79 L19 25 C19 21 22 18 26 18 Z"
        fill={`url(#${uid}_sheet)`}
        stroke="#E2E8F0"
        strokeWidth="1.5"
      />
      <Rect x="38" y="12" width="24" height="12" rx="3" fill={`url(#${uid}_clip)`} stroke="#CBD5E1" strokeWidth="1" />
      <Circle cx="50" cy="18" r="2.5" fill="#E2E8F0" />
      <Path d="M30 34 L70 34" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
      <Path d="M30 42 L70 42" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
      <Path d="M30 50 L64 50" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
      <Path d="M30 58 L70 58" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
      <Path d="M30 66 L56 66" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
      <Path d="M30 74 L68 74" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
      <Path d="M69 86 L81 74 L69 74 Z" fill="#94A3B8" opacity="0.6" />
    </Svg>
  );
}

export function ScissorsCardIllustration({ size = 72 }: { size?: number }) {
  const uid = useSvgUid('scissorsCard');
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
      <Defs>
        <LinearGradient id={`${uid}_blade`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#FFFFFF" />
          <Stop offset="40%" stopColor="#E2E8F0" />
          <Stop offset="80%" stopColor="#94A3B8" />
          <Stop offset="100%" stopColor="#475569" />
        </LinearGradient>
        <LinearGradient id={`${uid}_handle`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#FF4D6D" />
          <Stop offset="50%" stopColor="#E11D48" />
          <Stop offset="100%" stopColor="#9F1239" />
        </LinearGradient>
      </Defs>

      <Circle cx="48" cy="52" r="32" fill="rgba(255, 39, 87, 0.2)" />
      <Path d="M20 25 L48 48 L46 54 L14 31 Z" fill={`url(#${uid}_blade)`} stroke="#CBD5E1" strokeWidth="1" />
      <Path d="M15 30 L46 52" stroke="#FFFFFF" strokeWidth="1" />
      <Path d="M20 75 L48 52 L46 46 L14 69 Z" fill={`url(#${uid}_blade)`} stroke="#CBD5E1" strokeWidth="1" />
      <Path d="M15 70 L46 48" stroke="#FFFFFF" strokeWidth="1" />
      <Circle cx="48" cy="50" r="5" fill="#475569" stroke="#E2E8F0" strokeWidth="1.5" />
      <Circle cx="48" cy="50" r="2" fill="#E2E8F0" />
      <Path d="M49 48 L64 38 L68 42 L52 52 Z" fill={`url(#${uid}_blade)`} />
      <Path d="M49 52 L64 62 L68 58 L52 48 Z" fill={`url(#${uid}_blade)`} />
      <Path d="M62 38 C58 30 65 18 76 18 C87 18 92 28 88 38 C84 48 72 48 62 38 Z" fill={`url(#${uid}_handle)`} stroke="#FF758F" strokeWidth="1.5" />
      <Path d="M68 34 C66 28 71 24 76 24 C81 24 84 28 82 34 C80 40 72 40 68 34 Z" fill="#0C1527" />
      <Path d="M62 62 C58 70 65 82 76 82 C87 82 92 72 88 62 C84 52 72 52 62 62 Z" fill={`url(#${uid}_handle)`} stroke="#FF758F" strokeWidth="1.5" />
      <Path d="M68 66 C66 72 71 76 76 76 C81 76 84 72 82 66 C80 60 72 60 68 66 Z" fill="#0C1527" />
    </Svg>
  );
}
