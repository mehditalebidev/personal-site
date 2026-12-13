// Hand-drawn flat SVG art. Landmarks live in a 120 × 120 box with the ground at y = 112.

const shadow = (rx = 46) => `<ellipse cx="60" cy="113" rx="${rx}" ry="5" fill="#3a2f2a" opacity=".14"/>`;

export const LANDMARKS = {
  sagrada: () => `${shadow(48)}
    <g fill="#e9d6ae" stroke="#b99a6a" stroke-width="1.2">
      <path d="M14 112V58q6-34 12-46q6 12 12 46v54z"/>
      <path d="M82 112V58q6-34 12-46q6 12 12 46v54z"/>
      <path d="M33 112V40q8-42 14-38q6-4 14 38v72z" fill="#efdfbd"/>
      <path d="M59 112V40q8-42 14-38q6-4 14 38v72z" fill="#efdfbd"/>
      <path d="M22 112V78h76v34z" fill="#e2cb9c"/>
    </g>
    <g fill="#b99a6a" opacity=".55">
      <rect x="44" y="30" width="5" height="3" rx="1.5"/><rect x="44" y="40" width="5" height="3" rx="1.5"/><rect x="44" y="50" width="5" height="3" rx="1.5"/><rect x="44" y="60" width="5" height="3" rx="1.5"/>
      <rect x="70" y="30" width="5" height="3" rx="1.5"/><rect x="70" y="40" width="5" height="3" rx="1.5"/><rect x="70" y="50" width="5" height="3" rx="1.5"/><rect x="70" y="60" width="5" height="3" rx="1.5"/>
      <rect x="23" y="56" width="4" height="3" rx="1.5"/><rect x="23" y="66" width="4" height="3" rx="1.5"/>
      <rect x="91" y="56" width="4" height="3" rx="1.5"/><rect x="91" y="66" width="4" height="3" rx="1.5"/>
    </g>
    <path d="M48 112V94q12-14 24 0v18z" fill="#5b4a3f"/>
    <path d="M38 112v-12q5-7 10 0v12zM72 112v-12q5-7 10 0v12z" fill="#7a6656"/>
    <circle cx="47" cy="4" r="3.6" fill="#e2574c"/><circle cx="73" cy="4" r="3.6" fill="#f2b33d"/>
    <circle cx="26" cy="13" r="3" fill="#3fa36b"/><circle cx="94" cy="13" r="3" fill="#e2574c"/>
    <path d="M18 104h84" stroke="#8a9b5a" stroke-width="5" stroke-linecap="round"/>
    <circle cx="20" cy="101" r="5" fill="#7fae5c"/><circle cx="100" cy="101" r="5" fill="#7fae5c"/>`,

  guell: () => `${shadow(50)}
    <path d="M8 106q12-10 26 0t26 0t26 0t26 0v6H8z" fill="#f5efe1" stroke="#c9b48c" stroke-width="1.2"/>
    <g>
      <circle cx="20" cy="104" r="2.4" fill="#4c86c6"/><circle cx="32" cy="101" r="2.4" fill="#e2574c"/><circle cx="46" cy="104" r="2.4" fill="#f2b33d"/>
      <circle cx="60" cy="101" r="2.4" fill="#3fa36b"/><circle cx="74" cy="104" r="2.4" fill="#4c86c6"/><circle cx="88" cy="101" r="2.4" fill="#e2574c"/><circle cx="100" cy="104" r="2.4" fill="#f2b33d"/>
    </g>
    <path d="M22 98V58h36v40z" fill="#e7cfa8" stroke="#b99a6a" stroke-width="1.2"/>
    <path d="M16 60q24-30 48 0z" fill="#8a5a3c"/>
    <path d="M20 58q20-22 40 0" fill="none" stroke="#f5efe1" stroke-width="5" stroke-dasharray="3 5" stroke-linecap="round"/>
    <path d="M32 98V80q8-9 16 0v18z" fill="#5b4a3f"/>
    <rect x="66" y="40" width="22" height="58" fill="#e7cfa8" stroke="#b99a6a" stroke-width="1.2"/>
    <g fill="#4c86c6"><rect x="66" y="44" width="5.5" height="5.5"/><rect x="77" y="44" width="5.5" height="5.5"/><rect x="71.5" y="49.5" width="5.5" height="5.5"/><rect x="82.5" y="49.5" width="5.5" height="5.5"/><rect x="66" y="55" width="5.5" height="5.5"/><rect x="77" y="55" width="5.5" height="5.5"/></g>
    <path d="M62 42q15-24 30 0z" fill="#f5efe1" stroke="#c9b48c" stroke-width="1.2"/>
    <path d="M77 22v-8m-4 4h8" stroke="#8a5a3c" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="72" y="76" width="10" height="14" rx="5" fill="#5b4a3f"/>
    <circle cx="98" cy="86" r="10" fill="#7fae5c"/><rect x="96.5" y="92" width="3" height="10" fill="#7a5a42"/>`,

  batllo: () => `${shadow(34)}
    <path d="M30 112V44q30-10 60 0v68z" fill="#e9e4d4" stroke="#a9a08a" stroke-width="1.2"/>
    <path d="M28 46q8-18 16-14t16-10t16 8t16 12q-30-6-64 4z" fill="#5fa39a"/>
    <path d="M36 38q8-6 16-4M58 30q8 0 16 6" stroke="#e6a1a8" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M42 30v-14m-5 5h10" stroke="#c9a24a" stroke-width="3" stroke-linecap="round"/>
    <circle cx="42" cy="13" r="3" fill="#c9a24a"/>
    <g fill="#6fb3c8" opacity=".75"><circle cx="38" cy="58" r="2"/><circle cx="52" cy="54" r="2"/><circle cx="70" cy="56" r="2"/><circle cx="82" cy="60" r="2"/><circle cx="46" cy="70" r="2"/><circle cx="76" cy="72" r="2"/><circle cx="60" cy="66" r="2"/></g>
    <g fill="#f7f4ea" stroke="#a9a08a" stroke-width="1"><path d="M38 64q6-6 12 0v5q-6 4-12 0z"/><path d="M54 64q6-6 12 0v5q-6 4-12 0z"/><path d="M70 64q6-6 12 0v5q-6 4-12 0z"/></g>
    <g fill="#3f4a5a"><path d="M40 82q5-6 10 0v12H40z"/><path d="M55 82q5-6 10 0v12H55z"/><path d="M70 82q5-6 10 0v12H70z"/></g>
    <path d="M36 112v-10q24-10 48 0v10z" fill="#c8bfa6"/>
    <path d="M52 112v-8q8-6 16 0v8z" fill="#5b4a3f"/>`,

  pedrera: () => `${shadow(52)}
    <path d="M8 112V44q13-10 26 0t26 0t26 0t26 0v68z" fill="#eadfca" stroke="#b9a988" stroke-width="1.2"/>
    <g fill="none" stroke="#c9b897" stroke-width="2"><path d="M8 62q13-6 26 0t26 0t26 0t26 0"/><path d="M8 80q13-6 26 0t26 0t26 0t26 0"/><path d="M8 98q13-6 26 0t26 0t26 0t26 0"/></g>
    <g fill="#4a4f5c"><path d="M14 66q5-4 10 0v8H14z"/><path d="M40 66q5-4 10 0v8H40z"/><path d="M66 66q5-4 10 0v8H66z"/><path d="M92 66q5-4 10 0v8H92z"/>
      <path d="M26 84q5-4 10 0v8H26z"/><path d="M53 84q5-4 10 0v8H53z"/><path d="M80 84q5-4 10 0v8H80z"/></g>
    <g stroke="#3a3530" stroke-width="1.4" fill="none"><path d="M12 76q7 4 14 0M38 76q7 4 14 0M64 76q7 4 14 0M90 76q7 4 14 0"/></g>
    <g fill="#d8c8a8" stroke="#a9987a" stroke-width="1"><path d="M28 40v-12l4-6 4 6v12z"/><path d="M58 38v-16l5-7 5 7v16z"/><path d="M88 40v-12l4-6 4 6v12z"/></g>
    <circle cx="63" cy="17" r="3" fill="#4a4f5c"/>
    <path d="M52 112v-10q8-7 16 0v10z" fill="#5b4a3f"/>`,

  campnou: () => `<ellipse cx="60" cy="108" rx="56" ry="8" fill="#3a2f2a" opacity=".12"/>
    <path d="M6 76q54-34 108 0v20q-54 22-108 0z" fill="#2c4a8a"/>
    <path d="M6 96q54 22 108 0" fill="none" stroke="#a6243f" stroke-width="6"/>
    <path d="M6 76q54-34 108 0" fill="none" stroke="#a6243f" stroke-width="5"/>
    <g stroke="#f2c84a" stroke-width="1.6" opacity=".9"><path d="M18 76v18M32 70v24M46 66v28M60 64v30M74 66v28M88 70v24M102 76v18"/></g>
    <ellipse cx="60" cy="80" rx="36" ry="11" fill="#5aa65e"/>
    <path d="M60 69v22M24 80h72" stroke="#e9f5e2" stroke-width="1.2" opacity=".8"/>
    <ellipse cx="60" cy="80" rx="6" ry="2.4" fill="none" stroke="#e9f5e2" stroke-width="1.2" opacity=".8"/>
    <g stroke="#6c6c78" stroke-width="2"><path d="M14 74V40M106 74V40"/></g>
    <g fill="#fff3c4"><rect x="8" y="34" width="12" height="7" rx="2"/><rect x="100" y="34" width="12" height="7" rx="2"/></g>
    <path d="M14 41l-10 30M14 41l18 26M106 41l10 30M106 41l-18 26" stroke="#fff3c4" stroke-width="5" opacity=".25"/>`,

  arc: () => `${shadow(40)}
    <path d="M22 112V40h76v72H74V78q-14-18-28 0v34z" fill="#c4613f"/>
    <g stroke="#a54a2f" stroke-width="1.1" opacity=".7"><path d="M22 52h76M22 64h76M22 92h24M74 92h24M22 102h24M74 102h24"/><path d="M34 40v12M60 40v12M86 40v12M28 52v12M48 52v12M72 52v12M92 52v12"/></g>
    <rect x="18" y="32" width="84" height="10" fill="#d9774b"/>
    <path d="M18 32h84" stroke="#eac08f" stroke-width="2"/>
    <g fill="#eac08f"><path d="M18 32v-8q4-8 8 0v8z"/><path d="M94 32v-8q4-8 8 0v8z"/><path d="M48 32v-6q12-12 24 0v6z"/></g>
    <circle cx="60" cy="16" r="3.4" fill="#eac08f"/>
    <path d="M40 112V80" stroke="#eac08f" stroke-width="2"/><path d="M80 112V80" stroke="#eac08f" stroke-width="2"/>
    <rect x="12" y="108" width="96" height="4" rx="2" fill="#d6c2a0"/>`,

  catedral: () => `${shadow(46)}
    <path d="M16 112V48l8-14 8 14v64z" fill="#cdc4b2" stroke="#9c9381" stroke-width="1.2"/>
    <path d="M88 112V48l8-14 8 14v64z" fill="#cdc4b2" stroke="#9c9381" stroke-width="1.2"/>
    <path d="M30 112V58h60v54z" fill="#d9d0bd" stroke="#9c9381" stroke-width="1.2"/>
    <path d="M48 58V30l12-26 12 26v28z" fill="#cdc4b2" stroke="#9c9381" stroke-width="1.2"/>
    <g stroke="#9c9381" stroke-width="1" fill="none"><path d="M51 30h18M50 40h20M50 50h20"/><path d="M19 56h10M19 70h10M91 56h10M91 70h10"/></g>
    <circle cx="60" cy="72" r="9" fill="#6b7fb3" stroke="#9c9381" stroke-width="1.4"/>
    <path d="M60 63v18M51 72h18M54 66l12 12M66 66L54 78" stroke="#c9d3ef" stroke-width="1.2"/>
    <path d="M50 112V94l10-12 10 12v18z" fill="#5b4a3f"/>
    <g fill="#5b4a3f" opacity=".75"><path d="M21 96l3-6 3 6v10h-6zM93 96l3-6 3 6v10h-6z"/></g>
    <path d="M60 4V-4" stroke="#9c9381" stroke-width="2"/>`,

  boqueria: () => `${shadow(50)}
    <path d="M14 112V56h92v56z" fill="#3e4a52"/>
    <path d="M14 58q46-46 92 0" fill="none" stroke="#3e4a52" stroke-width="8"/>
    <g opacity=".95">
      <path d="M22 56q38-36 76 0z" fill="#e2574c"/>
      <path d="M30 56q30-26 60 0z" fill="#f2b33d"/>
      <path d="M40 56q20-16 40 0z" fill="#3fa36b"/>
      <path d="M50 56q10-7 20 0z" fill="#4c86c6"/>
    </g>
    <path d="M60 18v38M38 26l8 30M82 26l-8 30" stroke="#3e4a52" stroke-width="2.4"/>
    <rect x="20" y="62" width="80" height="10" rx="2" fill="#f5efe1"/>
    <g fill="#3e4a52"><rect x="27" y="65" width="66" height="4" rx="2" opacity=".35"/></g>
    <rect x="22" y="80" width="76" height="32" fill="#f5efe1" opacity=".18"/>
    <g><circle cx="30" cy="96" r="6" fill="#e2574c"/><circle cx="41" cy="97" r="6" fill="#f2b33d"/><circle cx="52" cy="96" r="6" fill="#7fae5c"/>
       <circle cx="68" cy="96" r="6" fill="#d9774b"/><circle cx="79" cy="97" r="6" fill="#e2574c"/><circle cx="90" cy="96" r="6" fill="#f2b33d"/>
       <path d="M22 104h76v8H22z" fill="#a8744a"/></g>`,

  montjuic: () => `<path d="M0 112q22-34 60-38t60 38z" fill="#9cc27a"/>
    <path d="M10 112q20-24 50-28" stroke="#86b064" stroke-width="3" fill="none"/>
    <path d="M24 82l10-12h52l10 12-10 6H34z" fill="#c8b48e" stroke="#9c8a68" stroke-width="1.2"/>
    <path d="M34 70V52h52v18z" fill="#d8c6a0" stroke="#9c8a68" stroke-width="1.2"/>
    <g fill="#d8c6a0" stroke="#9c8a68" stroke-width="1"><path d="M34 52v-5h6v5zM46 52v-5h6v5zM58 52v-5h6v5zM70 52v-5h6v5zM80 52v-5h6v5z"/></g>
    <path d="M52 70V58q8-8 16 0v12z" fill="#5b4a3f"/>
    <path d="M60 47V14" stroke="#5b4a3f" stroke-width="2"/>
    <g><rect x="60" y="14" width="26" height="16" fill="#f6c945"/><path d="M60 17.5h26M60 22h26M60 26.5h26" stroke="#d1323d" stroke-width="2"/></g>
    <circle cx="16" cy="96" r="7" fill="#6f9e55"/><circle cx="104" cy="96" r="7" fill="#6f9e55"/>`,

  colom: () => `${shadow(30)}
    <path d="M36 112v-12h48v12z" fill="#b4a588"/>
    <path d="M42 100V84h36v16z" fill="#c9bb9d" stroke="#9c8a68" stroke-width="1.2"/>
    <g fill="#6f6a60"><path d="M38 98q6-8 12 0zM70 98q6-8 12 0z"/></g>
    <path d="M54 84V30h12v54z" fill="#d7cbb0" stroke="#9c8a68" stroke-width="1.2"/>
    <g stroke="#9c8a68" stroke-width="1"><path d="M54 70h12M54 56h12M54 42h12"/></g>
    <path d="M52 30h16v-4H52z" fill="#b89a4e"/>
    <circle cx="60" cy="22" r="5" fill="#b89a4e"/>
    <path d="M57 26V6h6v20z" fill="#7d6a45"/>
    <circle cx="60" cy="5" r="3" fill="#7d6a45"/>
    <path d="M63 10l14-6" stroke="#7d6a45" stroke-width="2.6" stroke-linecap="round"/>`,

  barceloneta: () => `<path d="M0 104q30-10 60-6t60 2v12H0z" fill="#ecd59e"/>
    <path d="M0 112q15-6 30 0t30 0t30 0t30 0" fill="none" stroke="#5fa7d6" stroke-width="4"/>
    <path d="M10 106q12-4 24 0M70 108q12-4 24 0" fill="none" stroke="#9cd0ec" stroke-width="2" stroke-linecap="round"/>
    <path d="M86 102V30" stroke="#7a5a42" stroke-width="4" stroke-linecap="round"/>
    <g fill="#5aa65e"><path d="M86 30q-20-6-30 6q14-4 30-6z"/><path d="M86 30q20-8 30 4q-14-4-30-4z"/><path d="M86 30q-8-18-22-20q10 8 22 20z"/><path d="M86 30q6-18 20-22q-10 10-20 22z"/></g>
    <path d="M40 100V52" stroke="#6c6c78" stroke-width="2.4"/>
    <path d="M12 58q28-22 56 0z" fill="#e2574c"/>
    <path d="M26 58q14-18 28 0z" fill="#f5efe1"/>
    <path d="M36 58q4-14 8 0z" fill="#e2574c"/>
    <rect x="18" y="92" width="22" height="6" rx="3" fill="#4c86c6"/>`,

  tibidabo: () => `<path d="M0 112q30-46 64-48t56 48z" fill="#8fb26a"/>
    <path d="M30 70V36h22v34z" fill="#d9cdb4" stroke="#9c8a68" stroke-width="1.2"/>
    <path d="M28 38l13-14 13 14z" fill="#b8a27a"/>
    <path d="M41 24V8" stroke="#9c8a68" stroke-width="2.4"/>
    <circle cx="41" cy="6" r="3.2" fill="#c9a24a"/>
    <path d="M37 6l-4-3M45 6l4-3" stroke="#c9a24a" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M36 70V56q5-7 10 0v14z" fill="#5b4a3f"/>
    <circle cx="84" cy="48" r="20" fill="none" stroke="#d1323d" stroke-width="3"/>
    <g stroke="#d1323d" stroke-width="1.2"><path d="M84 28v40M64 48h40M70 34l28 28M98 34L70 62"/></g>
    <g fill="#f2b33d"><circle cx="84" cy="28" r="3.2"/><circle cx="104" cy="48" r="3.2"/><circle cx="84" cy="68" r="3.2"/><circle cx="64" cy="48" r="3.2"/></g>
    <path d="M78 76l6-28 6 28" stroke="#7a6a6a" stroke-width="2.4" fill="none"/>`,
};

export const CLUE_ICONS = {
  camera: `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M6 14l26-6 4 12-26 6z" fill="#f5efe1" stroke="#1f2547" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M36 12l6-2v12l-6 2z" fill="#1f2547"/>
    <circle cx="38.5" cy="16.5" r="2.6" fill="#7fb3e8"/>
    <path d="M18 24l2 10h-8" fill="none" stroke="#1f2547" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M6 38h12" stroke="#1f2547" stroke-width="3" stroke-linecap="round"/>
    <circle class="led" cx="12" cy="16" r="2.2" fill="#d7263d"/></svg>`,
  witness: `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M8 10h32a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H22l-9 8v-8H8a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z" fill="#f5efe1" stroke="#1f2547" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M14 21q10-9 20 0q-10 9-20 0z" fill="#fff" stroke="#1f2547" stroke-width="1.8"/>
    <circle cx="24" cy="21" r="3" fill="#1f2547"/></svg>`,
  service: `<svg viewBox="0 0 48 48" aria-hidden="true">
    <rect x="9" y="6" width="30" height="26" rx="5" fill="#f5efe1" stroke="#1f2547" stroke-width="2.2"/>
    <rect x="15" y="12" width="18" height="10" rx="2" fill="#4c86c6"/>
    <circle cx="18" cy="26" r="1.8" fill="#1f2547"/><circle cx="30" cy="26" r="1.8" fill="#1f2547"/>
    <path d="M24 32v12" stroke="#1f2547" stroke-width="3" stroke-linecap="round"/>
    <path d="M7 34L41 4" stroke="#d7263d" stroke-width="3.6" stroke-linecap="round"/></svg>`,
  clock: `<svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="27" r="15" fill="#f4c430" stroke="#1f2547" stroke-width="2.2"/>
    <circle cx="24" cy="27" r="11" fill="#fffaf0"/>
    <path d="M24 27V19M24 27l5 3" stroke="#1f2547" stroke-width="2.2" stroke-linecap="round"/>
    <rect x="21" y="6" width="6" height="6" rx="2" fill="#1f2547"/>
    <path d="M27 9q10-4 14 6" fill="none" stroke="#c9a24a" stroke-width="2" stroke-dasharray="2 2.5"/></svg>`,
  trail: `<svg viewBox="0 0 48 48" aria-hidden="true">
    <g fill="#1f2547"><ellipse cx="15" cy="32" rx="5" ry="8" transform="rotate(-12 15 32)"/><ellipse cx="13" cy="43" rx="3.4" ry="3" />
      <ellipse cx="32" cy="14" rx="5" ry="8" transform="rotate(12 32 14)"/><ellipse cx="34" cy="25" rx="3.4" ry="3"/></g></svg>`,
  evidence: `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M10 6h28v36l-4-3-4 3-4-3-4 3-4-3-4 3-4-3z" fill="#f5efe1" stroke="#1f2547" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M16 15h16M16 21h10M16 27h14" stroke="#1f2547" stroke-width="2" stroke-linecap="round"/>
    <circle cx="31" cy="33" r="5" fill="none" stroke="#d7263d" stroke-width="2"/></svg>`,
};

export const ICONS = {
  logo: `<svg viewBox="0 0 40 40" aria-hidden="true">
    <path d="M20 38s-12-11-12-21a12 12 0 0 1 24 0c0 10-12 21-12 21z" fill="#d7263d"/>
    <circle cx="19" cy="16" r="6.5" fill="#fbf6ea" stroke="#1f2547" stroke-width="2.4"/>
    <path d="M23.5 20.5l4 4" stroke="#1f2547" stroke-width="3" stroke-linecap="round"/>
    <path d="M12 30q1 4 0 6" stroke="#d7263d" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  trace: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 16l1-4 8-8 3 3-8 8z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M11 6l3 3" stroke="currentColor" stroke-width="1.5"/></svg>`,
  cross: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  mark: `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 8a2 2 0 1 1 2.6 1.9c-.5.2-.6.6-.6 1.1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="10" cy="13.6" r="1" fill="currentColor"/></svg>`,
  undo: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 5L3 9l4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.5 9H12a4.5 4.5 0 0 1 0 9H8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  redo: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13 5l4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M16.5 9H8a4.5 4.5 0 0 0 0 9h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  raid: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2l6 2.5v5c0 4-2.7 6.8-6 8.5-3.3-1.7-6-4.5-6-8.5v-5z" fill="currentColor" opacity=".25"/><path d="M10 2l6 2.5v5c0 4-2.7 6.8-6 8.5-3.3-1.7-6-4.5-6-8.5v-5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 6.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z" fill="currentColor"/></svg>`,
  badge: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.5l6.5 2.7v5.3c0 4.2-2.9 7.2-6.5 9-3.6-1.8-6.5-4.8-6.5-9V4.2z" fill="currentColor"/><path d="M10 6l1.2 2.5 2.7.4-2 1.9.5 2.7L10 12.2l-2.4 1.3.5-2.7-2-1.9 2.7-.4z" fill="#fbf6ea"/></svg>`,
  fit: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  plus: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  minus: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  prev: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  next: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  close: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  skull: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5c-4 0-7 2.8-7 6.5 0 2.2 1 3.7 2.5 4.6V16a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1v-2.4C16 12.7 17 11.2 17 9c0-3.7-3-6.5-7-6.5z" fill="currentColor"/><circle cx="7.3" cy="9.6" r="1.9" fill="#fbf6ea"/><circle cx="12.7" cy="9.6" r="1.9" fill="#fbf6ea"/><path d="M9.2 13.2l.8-1.6.8 1.6z" fill="#fbf6ea"/></svg>`,
  star: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5-4.9-4.6 6.6-.8z" fill="currentColor"/></svg>`,
  rules: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2.5h7l3 3v12H5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 9h5M8 12h5M8 15h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  reset: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10a6 6 0 1 0 2-4.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M4 3v3.5h3.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  play: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4l10 6-10 6z" fill="currentColor"/></svg>`,
  bulb: `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5a5.5 5.5 0 0 0-3 10.1V15h6v-2.4a5.5 5.5 0 0 0-3-10.1z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 17.5h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`,
};

/** A short horizontal sample of a line style (for keys), in a 34 × 12 box. */
export function modeSample(mode, c) {
  return {
    foot: `<path d="M3 6h28" stroke="${c}" stroke-width="5" stroke-dasharray="0 7" stroke-linecap="round"/>`,
    bike: `<path d="M2 6h30" stroke="${c}" stroke-width="3.5" stroke-dasharray="8 5"/>`,
    taxi: `<path d="M2 6h30" stroke="${c}" stroke-width="6"/><path d="M2 6h30" stroke="#2d2a3e" stroke-width="2.4" stroke-dasharray="4 4"/>`,
    bus: `<path d="M2 6h30" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`,
    metro: `<path d="M2 6h30" stroke="${c}" stroke-width="6" stroke-linecap="round"/>`,
    tram: `<path d="M2 6h30" stroke="${c}" stroke-width="6"/><path d="M2 6h30" stroke="#f3fbf6" stroke-width="1.5"/>`,
    ferry: `<path d="M2 6q4-4 7.5 0t7.5 0t7.5 0t7.5 0" fill="none" stroke="${c}" stroke-width="3"/>`,
    cable: `<path d="M2 6h30" stroke="${c}" stroke-width="2.5"/><path d="M2 6h30" stroke="${c}" stroke-width="8" stroke-dasharray="3 9"/>`,
  }[mode];
}

/** Small mode glyphs for the key. */
export const MODE_INFO = {
  foot: { name: 'On foot' },
  bike: { name: 'Bike' },
  taxi: { name: 'Taxi' },
  bus: { name: 'Bus' },
  metro: { name: 'Metro' },
  tram: { name: 'Tram' },
  ferry: { name: 'Ferry' },
  cable: { name: 'Cable car' },
};
