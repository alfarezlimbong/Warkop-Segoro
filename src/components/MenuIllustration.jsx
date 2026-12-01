// Ilustrasi visual khusus untuk 30 menu riil Warung Kopi Segoro 401 (kontrak tim DS)
const MENU_STYLE_MAP = {
  // Minuman Panas (MNU-001 s.d. MNU-010)
  "MNU-001": { kind: "hot_cup", bg: ["#E8DEC6", "#D4C5A3"], liquid: "#C8A17A", foam: "#F7EFE2", accent: "#8C6239" }, // White Kopi
  "MNU-002": { kind: "hot_cup", bg: ["#D9CBB6", "#BDA88C"], liquid: "#3B261B", foam: "#5A3B2A", accent: "#2A1810" }, // Kapal Api
  "MNU-003": { kind: "hot_cup", bg: ["#E4D2BE", "#C9AE92"], liquid: "#6E432B", foam: "#D9B89C", accent: "#4E2D1B" }, // Tora Moka
  "MNU-004": { kind: "hot_cup", bg: ["#EAE1D2", "#D5C6AE"], liquid: "#B3855C", foam: "#FFF7EC", accent: "#8C5F3B" }, // Tora Susu
  "MNU-005": { kind: "hot_cup", bg: ["#D2C4B0", "#B4A086"], liquid: "#2B1D16", foam: "#473025", accent: "#1D130E" }, // Luak Hitam
  "MNU-006": { kind: "hot_cup", bg: ["#E3D4C0", "#C8B194"], liquid: "#75462C", foam: "#D5B190", accent: "#522E1A" }, // ABC Moka
  "MNU-007": { kind: "hot_cup", bg: ["#EDE4D3", "#D8C9B0"], liquid: "#BC8F65", foam: "#FFF9F0", accent: "#8E633D" }, // ABC Susu
  "MNU-008": { kind: "hot_cup", bg: ["#EFE5C8", "#DDD0A6"], liquid: "#DEC07D", foam: "#FAF1D6", accent: "#B59348" }, // Energen
  "MNU-009": { kind: "hot_cup", bg: ["#EFE2C6", "#D8C398"], liquid: "#D7A967", foam: "#FBF3E0", accent: "#A37433" }, // Susu Jahe
  "MNU-010": { kind: "hot_cup", bg: ["#DFCEBA", "#C2AA8F"], liquid: "#5C3522", foam: "#B88C68", accent: "#3B2013" }, // Nescafe

  // Minuman Dingin (MNU-011 s.d. MNU-027)
  "MNU-011": { kind: "iced_glass", bg: ["#E3D7C4", "#CBB99E"], liquid: "#9C6B46", top: "#E5C8AB", straw: "#74875E" }, // Aneka Good Day
  "MNU-012": { kind: "iced_glass", bg: ["#D7CEBE", "#BDB09A"], liquid: "#3B251B", top: "#6E4B3A", straw: "#556642" }, // Americano
  "MNU-013": { kind: "iced_glass", bg: ["#E4D0BF", "#C9AC96"], liquid: "#6A3B26", top: "#C49574", straw: "#A35638" }, // Drink Beng-Beng
  "MNU-014": { kind: "iced_glass", bg: ["#DFCBB8", "#C2A388"], liquid: "#5A321F", top: "#B88764", straw: "#6E432B" }, // Aneka Cokolatos
  "MNU-015": { kind: "iced_glass", bg: ["#ECEBE2", "#D8D6C7"], liquid: "#F4EFE4", top: "#FFFFFF", straw: "#93A57C" }, // Susu Es
  "MNU-016": { kind: "iced_glass", bg: ["#DCE5D5", "#C0CEB5"], liquid: "#633D28", top: "#9D7256", straw: "#3E6B40" }, // Milo
  "MNU-017": { kind: "iced_glass", bg: ["#E3E8DC", "#C8D3BC"], liquid: "#8A5E3E", top: "#D9BE9F", straw: "#556642" }, // Hilo
  "MNU-018": { kind: "bottle", bg: ["#DCE6DF", "#BED1C5"], liquid: "#6E9C7B", label: "#F4EFE2", cap: "#556642" }, // Minuman Dingin Botol
  "MNU-019": { kind: "iced_glass", bg: ["#F1E4BF", "#DFCA90"], liquid: "#E2A634", top: "#FAF0CA", straw: "#B3741E" }, // Josua
  "MNU-020": { kind: "iced_glass", bg: ["#EED5D0", "#D9B3AC"], liquid: "#D06C6C", top: "#F8E5E2", straw: "#9E3B3B" }, // Kuku Bima Susu
  "MNU-021": { kind: "iced_glass", bg: ["#EFE2C7", "#DAC59D"], liquid: "#DF9C44", top: "#FBF1D9", straw: "#A8661B" }, // Hemaviton Susu
  "MNU-022": { kind: "iced_glass", bg: ["#ECDBE2", "#D8BCC8"], liquid: "#C97A9A", top: "#F7E6EE", straw: "#8A4563" }, // Aneka Pop Ice
  "MNU-023": { kind: "iced_glass", bg: ["#E3E6EC", "#C9D0DC"], liquid: "#D9C7A3", top: "#F7F4EC", straw: "#6E8059" }, // Aneka Uyu
  "MNU-024": { kind: "iced_glass", bg: ["#F2E2C2", "#E2C792"], liquid: "#E6952E", top: "#FBE5B8", straw: "#B86B14" }, // Aneka Nutrisari
  "MNU-025": { kind: "iced_glass", bg: ["#DDE8DC", "#BFD3BD"], liquid: "#87B57E", top: "#E5F4E2", straw: "#4D7546" }, // Segar Dingin
  "MNU-026": { kind: "iced_glass", bg: ["#E7E8D8", "#CFD2B8"], liquid: "#C9C26D", top: "#F6F5DC", straw: "#74875E" }, // Adem Sari
  "MNU-027": { kind: "iced_glass", bg: ["#F0D4CD", "#DAB0A6"], liquid: "#C74C4C", top: "#F09B92", straw: "#8C2626" }, // Kuku Bima

  // Mie Instan (MNU-028 s.d. MNU-029)
  "MNU-028": { kind: "noodle_dry", bg: ["#EEDDC3", "#D9BF99"], noodle: "#D49B4B", bowl: "#FAF7F0", rim: "#74875E" }, // Mi Goreng Telur
  "MNU-029": { kind: "noodle_soup", bg: ["#ECE2C8", "#D4C49E"], broth: "#D99B43", noodle: "#F0CA75", bowl: "#FAF7F0", rim: "#8B5E3C" }, // Mi Kuah Telur

  // Nasi Segoro (MNU-030)
  "MNU-030": { kind: "nasi_lodeh", bg: ["#E2E8D7", "#C5D1B4"], plate: "#FAF8F2", curry: "#D7A14A", tempe: "#A66A38" }, // Nasi Lodeh Telur Tempe
};

function getStyle(menuId, category) {
  if (MENU_STYLE_MAP[menuId]) return MENU_STYLE_MAP[menuId];
  if (category === "Minuman Panas") {
    return { kind: "hot_cup", bg: ["#E6DAC4", "#CFC0A3"], liquid: "#6E432B", foam: "#F5ECE0", accent: "#4A2A18" };
  }
  if (category === "Mie Instan") {
    return { kind: "noodle_dry", bg: ["#EEDDC3", "#D9BF99"], noodle: "#D49B4B", bowl: "#FAF7F0", rim: "#74875E" };
  }
  if (category === "Nasi Segoro") {
    return { kind: "nasi_lodeh", bg: ["#E2E8D7", "#C5D1B4"], plate: "#FAF8F2", curry: "#D7A14A", tempe: "#A66A38" };
  }
  return { kind: "iced_glass", bg: ["#E3DEC9", "#CCC3A6"], liquid: "#8C6239", top: "#E5CEB3", straw: "#74875E" };
}

export default function MenuIllustration({ menuId, category, menuName }) {
  const s = getStyle(menuId, category);
  const gradId = `bg-${menuId || "default"}`;

  return (
    <svg
      viewBox="0 0 180 124"
      className="pos-card-svg"
      role="img"
      aria-label={menuName || "Ilustrasi menu"}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={s.bg[0]} />
          <stop offset="100%" stopColor={s.bg[1]} />
        </linearGradient>
      </defs>

      <rect width="180" height="124" fill={`url(#${gradId})`} />

      {s.kind === "hot_cup" && (
        <g>
          <ellipse cx="90" cy="96" rx="46" ry="11" fill="#3E2E22" opacity="0.16" />
          <ellipse cx="90" cy="84" rx="44" ry="18" fill="#F8F5EF" stroke="#DED6C8" strokeWidth="1.5" />
          <path d="M114 60 C128 60 128 76 114 76" fill="none" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
          <ellipse cx="90" cy="68" rx="30" ry="22" fill="#FFFFFF" stroke="#E5DED2" strokeWidth="1.5" />
          <ellipse cx="90" cy="66" rx="23" ry="16" fill={s.liquid} />
          <ellipse cx="87" cy="63" rx="14" ry="8" fill={s.foam} opacity="0.72" />
          <path d="M78 36 Q74 28 79 20" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />
          <path d="M90 34 Q86 24 91 16" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
          <path d="M102 36 Q98 28 103 20" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />
        </g>
      )}

      {s.kind === "iced_glass" && (
        <g>
          <ellipse cx="90" cy="105" rx="34" ry="8" fill="#3E2E22" opacity="0.16" />
          <line x1="99" y1="16" x2="88" y2="62" stroke={s.straw} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M64 34 L116 34 L108 102 C108 105 72 105 72 102 Z" fill="#FFFFFF" opacity="0.88" stroke="#E2DDD2" strokeWidth="1.5" />
          <path d="M67 44 L113 44 L106 99 C106 101 74 101 74 99 Z" fill={s.liquid} />
          <ellipse cx="90" cy="44" rx="23" ry="6" fill={s.top} />
          <rect x="76" y="52" width="11" height="11" rx="2.5" fill="#FFFFFF" opacity="0.5" transform="rotate(-12 81 57)" />
          <rect x="92" y="56" width="11" height="11" rx="2.5" fill="#FFFFFF" opacity="0.45" transform="rotate(14 97 61)" />
          <rect x="83" y="72" width="10" height="10" rx="2.5" fill="#FFFFFF" opacity="0.35" transform="rotate(-6 88 77)" />
        </g>
      )}

      {s.kind === "bottle" && (
        <g>
          <ellipse cx="90" cy="107" rx="26" ry="7" fill="#2E3A2F" opacity="0.16" />
          <rect x="82" y="16" width="16" height="9" rx="2.5" fill={s.cap} />
          <path d="M83 25 L97 25 L103 42 L106 50 L106 100 C106 104 74 104 74 100 L74 50 L77 42 Z" fill={s.liquid} stroke="#E4ECE6" strokeWidth="1.5" />
          <rect x="75" y="58" width="30" height="22" rx="3" fill={s.label} />
          <rect x="81" y="65" width="18" height="3.5" rx="1.5" fill={s.cap} opacity="0.7" />
          <rect x="84" y="71" width="12" height="3" rx="1.5" fill={s.cap} opacity="0.45" />
        </g>
      )}

      {s.kind === "noodle_dry" && (
        <g>
          <ellipse cx="90" cy="98" rx="48" ry="12" fill="#3E2E22" opacity="0.16" />
          <ellipse cx="90" cy="70" rx="48" ry="30" fill={s.bowl} stroke={s.rim} strokeWidth="3" />
          <ellipse cx="90" cy="69" rx="38" ry="22" fill={s.noodle} />
          <path d="M62 68 Q72 60 82 68 T102 68 T118 68" fill="none" stroke="#B5792C" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M66 76 Q76 68 86 76 T106 76" fill="none" stroke="#B5792C" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="101" cy="62" rx="14" ry="10" fill="#FFFFFF" />
          <circle cx="102" cy="62" r="5.5" fill="#F2AE30" />
          <circle cx="72" cy="60" r="3" fill="#5D8C46" />
          <circle cx="78" cy="56" r="2.5" fill="#5D8C46" />
        </g>
      )}

      {s.kind === "noodle_soup" && (
        <g>
          <ellipse cx="90" cy="99" rx="46" ry="11" fill="#3E2E22" opacity="0.16" />
          <path d="M44 64 C44 94 136 94 136 64 Z" fill={s.bowl} stroke={s.rim} strokeWidth="2.5" />
          <ellipse cx="90" cy="64" rx="46" ry="20" fill={s.bowl} stroke={s.rim} strokeWidth="2.5" />
          <ellipse cx="90" cy="64" rx="39" ry="15" fill={s.broth} />
          <path d="M60 65 Q70 58 80 65 T100 65 T118 65" fill="none" stroke={s.noodle} strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="103" cy="61" rx="11" ry="8" fill="#FFFFFF" />
          <circle cx="104" cy="61" r="4.5" fill="#F2AE30" />
          <ellipse cx="72" cy="60" rx="6" ry="3.5" fill="#5D8C46" />
          <path d="M78 36 Q75 28 80 21" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
          <path d="M92 34 Q89 26 94 19" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
        </g>
      )}

      {s.kind === "nasi_lodeh" && (
        <g>
          <ellipse cx="90" cy="99" rx="50" ry="12" fill="#3E2E22" opacity="0.15" />
          <ellipse cx="90" cy="68" rx="50" ry="31" fill={s.plate} stroke="#D5CDBF" strokeWidth="2" />
          <ellipse cx="73" cy="64" rx="20" ry="15" fill="#FFFFFF" stroke="#EAE4D7" strokeWidth="1.5" />
          <ellipse cx="106" cy="70" rx="19" ry="14" fill={s.curry} />
          <rect x="96" y="64" width="12" height="9" rx="2" fill={s.tempe} transform="rotate(-10 102 68)" />
          <ellipse cx="106" cy="54" rx="10" ry="7.5" fill="#FFFFFF" stroke="#E5DED2" strokeWidth="1" />
          <circle cx="106" cy="54" r="4" fill="#E8A230" />
          <ellipse cx="89" cy="78" rx="8" ry="4" fill="#6D9453" />
        </g>
      )}
    </svg>
  );
}
