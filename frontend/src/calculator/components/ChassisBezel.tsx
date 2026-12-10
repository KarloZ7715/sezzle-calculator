/**
 * Multi-facet 3D milled octagonal bezel frame with real directional 135deg
 * facet shading (top/left bright, bottom/right shaded) and 4 separately
 * positioned true-circle Torx screws that adapt to corner light falloff.
 */
export function ChassisBezel() {
  const corners = [
    { id: 'tl', className: 'torx-screw torx-screw--tl' },
    { id: 'tr', className: 'torx-screw torx-screw--tr' },
    { id: 'bl', className: 'torx-screw torx-screw--bl' },
    { id: 'br', className: 'torx-screw torx-screw--br' },
  ] as const;

  return (
    <>
      <svg
        className="chassis-bezel-svg"
        viewBox="0 0 392 584"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="moat-rim-grad" x1="10" y1="10" x2="382" y2="574" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--groove-shadow)" />
            <stop offset="48%" stopColor="var(--groove-mid)" />
            <stop offset="100%" stopColor="var(--groove-highlight)" />
          </linearGradient>
        </defs>

        {/* 8-facet milled 3D outer metallic bevel (10px wide sculpted flange) */}
        {/* Top facet (strongest direct light) */}
        <polygon points="16,0 376,0 368,9 24,9" fill="var(--facet-top)" />
        {/* Top-left 45deg chamfer (brightest specular edge) */}
        <polygon points="0,16 16,0 24,9 9,24" fill="var(--facet-tl)" />
        {/* Left facet (bright side light) */}
        <polygon points="0,16 9,24 9,560 0,568" fill="var(--facet-left)" />
        {/* Top-right 45deg chamfer (mid-tone transition) */}
        <polygon points="376,0 392,16 383,24 368,9" fill="var(--facet-tr)" />
        {/* Bottom-left 45deg chamfer (mid-tone transition) */}
        <polygon points="0,568 9,560 24,575 16,584" fill="var(--facet-bl)" />
        {/* Right facet (shaded wall) */}
        <polygon points="383,24 392,16 392,568 383,560" fill="var(--facet-right)" />
        {/* Bottom facet (deepest shadow wall) */}
        <polygon points="24,575 368,575 376,584 16,584" fill="var(--facet-bottom)" />
        {/* Bottom-right 45deg chamfer (deep shadow corner) */}
        <polygon points="383,560 392,568 376,584 368,575" fill="var(--facet-br)" />

        {/* Crisp inner stepped machined recess moat */}
        <path
          d="M24 9.5H368L382.5 24V560L368 574.5H24L9.5 560V24L24 9.5Z"
          stroke="url(#moat-rim-grad)"
          strokeWidth="1.6"
        />
        <path
          d="M26 11.5H366L380.5 26V558L366 572.5H26L11.5 558V26L26 11.5Z"
          stroke="var(--inner-step-rim)"
          strokeWidth="0.9"
        />
      </svg>

      {/* True circular recessed Torx screws — never stretched, lit per corner */}
      {corners.map((c) => (
        <svg
          key={c.id}
          className={c.className}
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="9" cy="9" r="7.5" fill="var(--screw-well)" stroke="var(--screw-well-rim)" strokeWidth="1" />
          <circle cx="9" cy="9" r="5.4" fill="var(--screw-head)" stroke="var(--screw-rim)" strokeWidth="0.8" />
          <path
            d="M6.6 7.6 L11.4 10.4 M11.4 7.6 L6.6 10.4 M9 6.2 L9 11.8"
            stroke="var(--screw-torx)"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      ))}
    </>
  );
}
