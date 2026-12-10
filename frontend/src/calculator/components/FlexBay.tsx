/**
 * Precision electronic PCB inspection bay with mathematically concentric 90deg
 * circular-arc flex ribbon traces (shared pivot), realistic FR4 soldermask
 * board detailing, ZIF clamp connector, and non-overlapping SMD keep-out zones.
 */
export function FlexBay() {
  // Concentric 90deg bend around shared pivot (66, 54) so all 9 traces stay
  // strictly parallel and tangent-continuous (C1) with zero kinks.
  const pivotX = 66;
  const pivotY = 54;
  const ribbonInnerR = 7;
  const ribbonOuterR = 33;

  const ribbonPath = [
    `M 36 ${pivotY - ribbonOuterR}`,
    `H ${pivotX}`,
    `A ${ribbonOuterR} ${ribbonOuterR} 0 0 1 ${pivotX + ribbonOuterR} ${pivotY}`,
    `V 74`,
    `H ${pivotX + ribbonInnerR}`,
    `V ${pivotY}`,
    `A ${ribbonInnerR} ${ribbonInnerR} 0 0 0 ${pivotX} ${pivotY - ribbonInnerR}`,
    `H 36`,
    `Z`,
  ].join(' ');

  const traces = Array.from({ length: 9 }, (_, i) => {
    const r = 10 + i * 2.5;
    return `M 36 ${pivotY - r} H ${pivotX} A ${r} ${r} 0 0 1 ${pivotX + r} ${pivotY} V 74`;
  });

  // Micro-via grid with explicit keep-out zone for SMD pads and chamfer corner.
  const vias: { cx: number; cy: number }[] = [];
  for (let row = 0; row < 7; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const cx = 112 + col * 6.5;
      const cy = 14 + row * 6.8;
      // Keep-out: top-right SMD + U1 silkscreen island
      if (cx >= 139 && cy <= 46) continue;
      // Keep-out: bottom-right 45deg chamfer
      if (cx + cy > 204) continue;
      vias.push({ cx, cy });
    }
  }

  return (
    <div className="flex-bay" aria-hidden="true">
      <svg
        className="flex-bay-svg"
        viewBox="0 0 184 74"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <clipPath id="bay-chamfer-clip">
            <path d="M8 2H176C179.314 2 182 4.68629 182 8V48L158 72H8C4.68629 72 2 69.3137 2 66V8C2 4.68629 4.68629 2 8 2Z" />
          </clipPath>

          <linearGradient id="fr4-board" x1="0" y1="0" x2="184" y2="74" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#121417" />
            <stop offset="50%" stopColor="#181b1f" />
            <stop offset="100%" stopColor="#0f1114" />
          </linearGradient>

          <pattern id="pcb-weave" width="6" height="6" patternUnits="userSpaceOnUse">
            <path d="M0 3H6M3 0V6" stroke="#ffffff" strokeOpacity="0.025" strokeWidth="0.6" />
          </pattern>

          <linearGradient id="ribbon-polyimide" x1="36" y1="20" x2="100" y2="72" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#c8752b" stopOpacity="0.9" />
            <stop offset="42%" stopColor="#df9142" stopOpacity="0.94" />
            <stop offset="72%" stopColor="#a45116" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#692f0a" stopOpacity="0.96" />
          </linearGradient>

          <linearGradient id="ribbon-bend-light" x1="56" y1="22" x2="98" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffe0b5" stopOpacity="0.34" />
            <stop offset="48%" stopColor="#ffb86b" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.28" />
          </linearGradient>

          <linearGradient id="zif-body" x1="11" y1="16" x2="39" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#555963" />
            <stop offset="45%" stopColor="#353840" />
            <stop offset="100%" stopColor="#1e2025" />
          </linearGradient>

          <linearGradient id="solder-pad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#d8dce4" />
            <stop offset="100%" stopColor="#7a7f8a" />
          </linearGradient>

          <linearGradient id="glass-glare" x1="2" y1="2" x2="108" y2="72" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
            <stop offset="40%" stopColor="#ffffff" stopOpacity="0.07" />
            <stop offset="62%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="bay-rim" x1="2" y1="2" x2="182" y2="72" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.92" />
            <stop offset="52%" stopColor="#1a1c20" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.36" />
          </linearGradient>
        </defs>

        <g clipPath="url(#bay-chamfer-clip)">
          {/* Multi-layer matte FR4 PCB plate with subtle fiberglass weave */}
          <rect x="2" y="2" width="180" height="70" fill="url(#fr4-board)" />
          <rect x="2" y="2" width="180" height="70" fill="url(#pcb-weave)" />

          {/* Copper ground plane islands under soldermask */}
          <path
            d="M8 8H102V16H46L38 24V64H8V8Z"
            fill="#1f2329"
            fillOpacity="0.65"
            stroke="#2b3038"
            strokeWidth="0.6"
          />
          <path
            d="M107 8H176V46L156 66H107V8Z"
            fill="#1c1f24"
            fillOpacity="0.7"
            stroke="#2a2f36"
            strokeWidth="0.6"
          />

          {/* Routed 45deg copper PCB signal traces along clear corridors */}
          <path
            d="M14 61H46L54 53H63M109 62H144L154 52V46"
            stroke="#363c46"
            strokeWidth="1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Bottom recessed board slot receiving the flex ribbon */}
          <rect x="69" y="67" width="34" height="5" rx="1" fill="#090a0c" stroke="#2f333b" strokeWidth="0.7" />

          {/* Left ZIF ribbon connector with metallic clamp and gold pins */}
          <rect x="11" y="16" width="26" height="38" rx="2" fill="url(#zif-body)" stroke="#0d0e11" strokeWidth="1" />
          <rect x="14" y="19" width="5.5" height="32" rx="1" fill="#17191d" stroke="#2c2f36" strokeWidth="0.6" />
          <rect x="33" y="17.5" width="4.5" height="35" rx="0.8" fill="#6b707a" />
          <line x1="34.2" y1="18.5" x2="34.2" y2="51.5" stroke="#a6acb8" strokeWidth="0.7" />
          {[21.5, 25, 28.5, 32, 35.5, 39, 42.5, 46, 49.5].map((y) => (
            <line key={y} x1="22.5" y1={y} x2="32" y2={y} stroke="#b69462" strokeOpacity="0.85" strokeWidth="1.1" />
          ))}

          {/* Concentric translucent amber-copper flex ribbon */}
          <path d={ribbonPath} fill="url(#ribbon-polyimide)" />
          <path d={ribbonPath} fill="url(#ribbon-bend-light)" />
          {traces.map((d, idx) => (
            <path
              key={idx}
              d={d}
              stroke="#f7be7c"
              strokeOpacity="0.62"
              strokeWidth="0.95"
              fill="none"
            />
          ))}
          <path d={ribbonPath} stroke="#4e2307" strokeOpacity="0.48" strokeWidth="0.8" fill="none" />

          {/* Precision gold-rimmed micro-via array (clear of SMD keep-out zone) */}
          {vias.map((v) => (
            <g key={`${v.cx}-${v.cy}`}>
              <circle cx={v.cx} cy={v.cy} r="1.45" fill="#29231c" stroke="#7c6344" strokeOpacity="0.6" strokeWidth="0.55" />
              <circle cx={v.cx} cy={v.cy} r="0.55" fill="#0b0c0e" />
            </g>
          ))}

          {/* Clean SMD components with metallic solder fillets in dedicated zone */}
          <g>
            {/* R1 */}
            <rect x="143" y="13" width="11" height="5" rx="0.8" fill="url(#solder-pad)" />
            <rect x="145.4" y="13.5" width="6.2" height="4" rx="0.4" fill="#181a1e" />
            {/* R2 */}
            <rect x="158" y="13" width="11" height="5" rx="0.8" fill="url(#solder-pad)" />
            <rect x="160.4" y="13.5" width="6.2" height="4" rx="0.4" fill="#181a1e" />
            {/* U1 micro-IC */}
            <rect x="146" y="24" width="16" height="9" rx="1.2" fill="#202329" stroke="#535863" strokeWidth="0.7" />
            <circle cx="149" cy="27" r="0.9" fill="#6b707c" />
            {[148, 152, 156, 160].map((x) => (
              <g key={x}>
                <rect x={x} y="22.4" width="1.4" height="1.6" fill="#9ea4b0" />
                <rect x={x} y="33" width="1.4" height="1.6" fill="#9ea4b0" />
              </g>
            ))}
          </g>

          {/* Subtle board silkscreen ticks in clear keep-out zones */}
          <text x="12" y="13" fill="#7c818c" fillOpacity="0.6" fontFamily="monospace" fontSize="5" letterSpacing="0.6">
            J1
          </text>
          <text x="150" y="42" fill="#7c818c" fillOpacity="0.58" fontFamily="monospace" fontSize="5" letterSpacing="0.6">
            U1
          </text>

          {/* Deep smoked-glass cavity edge shadow + diagonal reflection */}
          <rect x="2" y="2" width="180" height="70" fill="none" stroke="#000000" strokeOpacity="0.6" strokeWidth="5.5" />
          <polygon points="2,2 114,2 58,72 2,72" fill="url(#glass-glare)" />
        </g>

        {/* Chamfered cavity bezel rim catching bottom-right light */}
        <path
          d="M8 2H176C179.314 2 182 4.68629 182 8V48L158 72H8C4.68629 72 2 69.3137 2 66V8C2 4.68629 4.68629 2 8 2Z"
          stroke="url(#bay-rim)"
          strokeWidth="1.6"
          fill="none"
        />
      </svg>
    </div>
  );
}
