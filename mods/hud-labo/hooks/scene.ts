// Décor de labo holographique : grille, anneaux concentriques qui tournent
// lentement, balayage radar et ligne de scan. Vectoriel pur, aucun logo.
// Bleu électrique #1e90ff / #00b4ff, vert #00ff9c.

const ring = (cx: number, cy: number, r: number, cls: string, stroke: string, width: number, dash: string, opacity: number): string =>
  `<circle class="${cls}" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-dasharray="${dash}" opacity="${opacity}"/>`

const ticks = (cx: number, cy: number, r: number, n: number, len: number, stroke: string): string => {
  let d = ''
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const c = Math.cos(a)
    const s = Math.sin(a)
    const l = i % 5 === 0 ? len * 2 : len
    d += `M${(cx + c * r).toFixed(1)} ${(cy + s * r).toFixed(1)}L${(cx + c * (r - l)).toFixed(1)} ${(cy + s * (r - l)).toFixed(1)}`
  }

  return `<path d="${d}" stroke="${stroke}" stroke-width="1.2" opacity="0.55"/>`
}

const hub = (cx: number, cy: number, scale: number, id: string): string => {
  const r = (v: number): number => Math.round(v * scale)

  return `<g class="hub">
<circle cx="${cx}" cy="${cy}" r="${r(330)}" fill="url(#halo)"/>
${ring(cx, cy, r(310), 'spin-slow', '#1e90ff', 1, '2 10', 0.5)}
<g class="spin-rev">${ticks(cx, cy, r(290), 120, r(8), '#00b4ff')}</g>
${ring(cx, cy, r(260), 'spin-mid', '#00ff9c', 3, `${r(180)} ${r(60)} ${r(40)} ${r(90)}`, 0.55)}
${ring(cx, cy, r(225), 'spin-rev', '#1e90ff', 1.5, `${r(4)} ${r(6)}`, 0.6)}
${ring(cx, cy, r(195), 'spin-fast', '#00b4ff', 6, `${r(320)} ${r(900)}`, 0.45)}
${ring(cx, cy, r(160), 'spin-mid', '#00ff9c', 1, '1 7', 0.7)}
${ring(cx, cy, r(130), 'spin-rev2', '#1e90ff', 2, `${r(60)} ${r(24)}`, 0.65)}
<g class="sweep"><path d="M${cx} ${cy}L${cx + r(300)} ${cy}A${r(300)} ${r(300)} 0 0 0 ${(cx + r(300) * Math.cos(-0.6)).toFixed(1)} ${(cy + r(300) * Math.sin(-0.6)).toFixed(1)}Z" fill="url(#sweep-${id})"/></g>
<circle class="pulse" cx="${cx}" cy="${cy}" r="${r(70)}" fill="none" stroke="#00ff9c" stroke-width="2" opacity="0.5"/>
<circle cx="${cx}" cy="${cy}" r="${r(46)}" fill="#04121f" stroke="#00b4ff" stroke-width="2" opacity="0.9"/>
<circle class="core" cx="${cx}" cy="${cy}" r="${r(22)}" fill="#00b4ff" opacity="0.8"/>
<path d="M${cx - r(360)} ${cy}H${cx - r(320)}M${cx + r(320)} ${cy}H${cx + r(360)}M${cx} ${cy - r(360)}V${cy - r(320)}M${cx} ${cy + r(320)}V${cy + r(360)}" stroke="#00ff9c" stroke-width="1.5" opacity="0.6"/>
</g>
<linearGradient id="sweep-${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#00ff9c" stop-opacity="0"/><stop offset="1" stop-color="#00ff9c" stop-opacity="0.22"/></linearGradient>`
}

// Petites lignes de « données » dans les coins, façon télémétrie.
const telemetry = (x: number, y: number, rows: number): string => {
  let out = ''
  for (let i = 0; i < rows; i++) {
    const w = 40 + ((i * 37) % 110)
    out += `<rect x="${x}" y="${y + i * 14}" width="${w}" height="3" fill="${i % 3 === 0 ? '#00ff9c' : '#1e90ff'}" opacity="0.35"/>`
  }

  return `<g class="blink">${out}</g>`
}

export const SCENE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
<style>
.spin-slow,.spin-mid,.spin-fast,.spin-rev,.spin-rev2,.sweep{transform-box:view-box}
.spin-slow{transform-origin:var(--o);animation:spin 140s linear infinite}
.spin-mid{transform-origin:var(--o);animation:spin 70s linear infinite}
.spin-fast{transform-origin:var(--o);animation:spin 36s linear infinite}
.spin-rev{transform-origin:var(--o);animation:spin 95s linear infinite reverse}
.spin-rev2{transform-origin:var(--o);animation:spin 48s linear infinite reverse}
.sweep{transform-origin:var(--o);animation:spin 12s linear infinite}
.pulse{animation:pulse 6s ease-in-out infinite}
.core{animation:core 4s ease-in-out infinite}
.blink{animation:blink 7s ease-in-out infinite}
.scan{animation:scan 16s linear infinite}
.a{--o:1560px 300px}
.b{--o:300px 860px}
.bgl{display:none}
@media (prefers-color-scheme: light){.bgd{display:none}.bgl{display:inline}[stroke="#00ff9c"]{stroke:#00a865}[stroke="#00b4ff"]{stroke:#0077d6}[stroke="#1e90ff"]{stroke:#1468d8}[fill="#00ff9c"]{fill:#00a865}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes pulse{0%,100%{opacity:.15}50%{opacity:.6}}
@keyframes core{0%,100%{opacity:.55}50%{opacity:.95}}
@keyframes blink{0%,100%{opacity:.5}50%{opacity:1}}
@keyframes scan{from{transform:translateY(-40px)}to{transform:translateY(1120px)}}
</style>
<defs>
<radialGradient id="bg" cx="0.5" cy="0.45" r="0.8"><stop offset="0" stop-color="#071a2e"/><stop offset="0.6" stop-color="#040c18"/><stop offset="1" stop-color="#02050b"/></radialGradient>
<radialGradient id="bgl" cx="0.5" cy="0.45" r="0.8"><stop offset="0" stop-color="#f4f9ff"/><stop offset="0.6" stop-color="#e3eefa"/><stop offset="1" stop-color="#d2e3f5"/></radialGradient>
<radialGradient id="halo"><stop offset="0" stop-color="#00b4ff" stop-opacity="0.16"/><stop offset="0.7" stop-color="#1e90ff" stop-opacity="0.05"/><stop offset="1" stop-color="#1e90ff" stop-opacity="0"/></radialGradient>
<pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" stroke="#1e90ff" stroke-width="0.6" opacity="0.13"/></pattern>
<linearGradient id="scanline" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#00ff9c" stop-opacity="0"/><stop offset="0.5" stop-color="#00ff9c" stop-opacity="0.10"/><stop offset="1" stop-color="#00ff9c" stop-opacity="0"/></linearGradient>
</defs>
<rect class="bgd" width="1920" height="1080" fill="url(#bg)"/>
<rect class="bgl" width="1920" height="1080" fill="url(#bgl)"/>
<rect width="1920" height="1080" fill="url(#grid)"/>
<g class="a">${hub(1560, 300, 1, 'a')}</g>
<g class="b">${hub(300, 860, 0.62, 'b')}</g>
${telemetry(70, 70, 9)}
${telemetry(1700, 900, 8)}
<path d="M40 40H180M40 40V140M1880 1040H1740M1880 1040V940" stroke="#00b4ff" stroke-width="2" opacity="0.6"/>
<rect class="scan" x="0" y="0" width="1920" height="40" fill="url(#scanline)"/>
</svg>`
