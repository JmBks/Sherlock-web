import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionRateLimit, ThemeSetArgs } from 'claude-code'

import type { HudSettings, Reading, Window } from '../types'
import { makeColors } from './make-colors.js'
import { SCENE } from './scene'

// ── Palette ─────────────────────────────────────────────────────────────
const BLUE = '#1e90ff'
const CYAN = '#00b4ff'
const GREEN = '#00ff9c'
const AMBER = '#ffb020'
const RED = '#ff4d5e'
const DIM = '#6f8fae'

const { theme, problems } = makeColors({
  label: 'HUD Labo',
  roles: { accent: CYAN, danger: RED, success: GREEN, warning: AMBER, pro: '#7aa7ff' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#e4eef9',
        'surface-1': '#edf4fb',
        'surface-2': '#f5f9fd',
        'text-primary': '#06182b',
        'text-secondary': '#23415f',
        'text-muted': '#3f5c78',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#050b14',
        'surface-1': '#08121f',
        'surface-2': '#0b1827',
        'surface-3': '#0e1d2f',
        'text-primary': '#e6f4ff',
        'text-secondary': '#a9c7e4',
        'text-muted': '#7f9dbb',
      },
    },
  },
})

const BASE: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: 'hud-labo', glass: false },
}

// Couleurs nommées : elles suivent le mode clair / sombre de l'app.
const STYLE: NonNullable<ThemeSetArgs['style']> = {
  Heading: { color: 'text-accent', letterSpacing: 1 },
  UserMessage: {
    backgroundColor: 'surface-1',
    color: 'text-primary',
    borderColor: 'border-success',
    borderWidth: 1,
    radius: 4,
    padding: 12,
    shadow: { x: 0, y: 0, blur: 14, color: '#00ff9c33' },
  },
  AssistantMessage: {
    backgroundColor: 'surface-2',
    color: 'text-primary',
    borderColor: 'border-accent',
    borderWidth: 1,
    radius: 4,
    padding: 14,
    shadow: { x: 0, y: 0, blur: 18, color: '#1e90ff33' },
  },
  ToolUse: { color: 'text-secondary', backgroundColor: 'surface-1', borderColor: 'border-accent', borderWidth: 1, radius: 3, paddingX: 8 },
}

// ── État ────────────────────────────────────────────────────────────────
const PANE = 'hud-conso'
const TITLE = 'HUD · Consommation'
const STORE_KEY = 'settings'

const DEFAULTS: HudSettings = { visible: true, compact: false, threshold: 80, showContext: true, alerts: true }

const reading = atom({ plugin: 'hud-labo', key: 'reading' } as const, { windows: [], contextPercent: null, at: 0 } as Reading, { shape: 'reading-1' })
const settings = atom({ plugin: 'hud-labo', key: 'settings' } as const, DEFAULTS, { shape: 'settings-1' })
const now = atom({ plugin: 'hud-labo', key: 'now' } as const, 0)
const alerted = atom({ plugin: 'hud-labo', key: 'alerted' } as const, [] as string[], { shape: 'alerted-1' })

// ── Outils ──────────────────────────────────────────────────────────────
const LABELS: Record<string, string> = {
  five_hour: 'Fenêtre 5 h',
  seven_day: 'Semaine (7 j)',
  seven_day_opus: 'Semaine · Opus',
  seven_day_sonnet: 'Semaine · Sonnet',
  spend_limit: 'Plafond de dépense',
}

const label = (kind: string): string => LABELS[kind] ?? kind.replace(/_/g, ' ')

const clampPct = (n: number): number => Math.max(0, Math.min(100, n))

const fmtPct = (n: number): string => `${Math.round(n * 10) / 10} %`.replace('.', ',')

const levelColor = (used: number, threshold: number): string =>
  used >= 100 ? RED : used >= threshold ? AMBER : used >= threshold * 0.6 ? CYAN : GREEN

// Même niveau, en couleur de texte du thème.
const levelText = (used: number, threshold: number): 'error' | 'warning' | 'suggestion' | 'success' =>
  used >= 100 ? 'error' : used >= threshold ? 'warning' : used >= threshold * 0.6 ? 'suggestion' : 'success'

const countdown = (resetsAt: string | undefined, nowMs: number): string => {
  if (resetsAt === undefined) {
    return 'réinit. inconnue'
  }
  const at = Date.parse(resetsAt)

  if (Number.isNaN(at)) {
    return 'réinit. inconnue'
  }
  const mins = Math.max(0, Math.round((at - nowMs) / 60000))
  const d = Math.floor(mins / 1440)
  const h = Math.floor((mins % 1440) / 60)
  const m = mins % 60
  const left = d > 0 ? `${d} j ${h} h` : h > 0 ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`
  const when = new Date(at)
  const hh = String(when.getHours()).padStart(2, '0')
  const mm = String(when.getMinutes()).padStart(2, '0')
  const day = d > 0 ? `${String(when.getDate()).padStart(2, '0')}/${String(when.getMonth() + 1).padStart(2, '0')} ` : ''

  return `dans ${left} (${day}${hh}:${mm})`
}

const toWindows = (limits: readonly SessionRateLimit[]): Window[] =>
  limits.map(l => ({ kind: l.kind, percentUsed: l.percentUsed, resetsAt: l.resetsAt }))

// Jauge circulaire HUD (bureau / mobile).
const gauge = (used: number, color: string, size: number): string => {
  const c = size / 2
  const r = c - 12
  const circ = 2 * Math.PI * r
  const arc = (clampPct(used) / 100) * circ
  let ticks = ''

  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2 - Math.PI / 2
    const r1 = c - 3
    const r2 = i % 5 === 0 ? c - 8 : c - 5
    ticks += `M${(c + Math.cos(a) * r1).toFixed(1)} ${(c + Math.sin(a) * r1).toFixed(1)}L${(c + Math.cos(a) * r2).toFixed(1)} ${(c + Math.sin(a) * r2).toFixed(1)}`
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
<style>.t{transform-origin:${c}px ${c}px;animation:s 30s linear infinite}.p{animation:p 3s ease-in-out infinite}@keyframes s{to{transform:rotate(360deg)}}@keyframes p{0%,100%{opacity:.35}50%{opacity:.9}}</style>
<circle cx="${c}" cy="${c}" r="${c - 1}" fill="#040c16" stroke="${BLUE}" stroke-opacity=".35"/>
<g class="t"><path d="${ticks}" stroke="${CYAN}" stroke-width="1" opacity=".6"/></g>
<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="#0f2740" stroke-width="7"/>
<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${arc.toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 ${c} ${c})"/>
<circle class="p" cx="${c}" cy="${c}" r="${r - 10}" fill="none" stroke="${GREEN}" stroke-width="1" stroke-dasharray="2 4"/>
<text x="${c}" y="${c + 2}" text-anchor="middle" font-family="monospace" font-size="${Math.round(size / 5.2)}" font-weight="700" fill="${color}">${Math.round(used)}%</text>
<text x="${c}" y="${c + size / 5}" text-anchor="middle" font-family="monospace" font-size="${Math.round(size / 13)}" fill="${DIM}" letter-spacing="2">UTILISÉ</text>
</svg>`
}

type Dollar = EngineInterface

async function loadSettings($: Dollar): Promise<HudSettings> {
  const stored = (await $.store.get(STORE_KEY)) as Partial<HudSettings> | undefined

  return { ...DEFAULTS, ...(stored ?? {}) }
}

async function save($: Dollar, fn: (s: HudSettings) => HudSettings): Promise<HudSettings> {
  let next: HudSettings = DEFAULTS
  await update($, settings, s => (next = fn(s ?? DEFAULTS)))
  await $.store.set(STORE_KEY, next)

  return next
}

async function show($: Dollar): Promise<void> {
  await save($, s => ({ ...s, visible: true }))
  await $.ui.open({ id: PANE, title: TITLE })
}

async function hide($: Dollar): Promise<void> {
  await save($, s => ({ ...s, visible: false }))
  await $.ui.close({ id: PANE })
}

async function ingest($: Dollar, limits: readonly SessionRateLimit[], ctx: number | null | undefined): Promise<void> {
  const at = await $.clock.now()
  const windows = toWindows(limits)
  await update($, reading, () => ({ windows, contextPercent: ctx ?? null, at }))
  await update($, now, () => at)

  const s = await read($, settings)

  if (!s.alerts) {
    return
  }
  const over = windows.filter(w => w.percentUsed >= s.threshold).map(w => w.kind)
  const before = await read($, alerted)

  for (const kind of over) {
    if (!before.includes(kind)) {
      const w = windows.find(x => x.kind === kind)
      $.ui.toast(`⚠ ${label(kind)} : ${fmtPct(w?.percentUsed ?? 0)} utilisés (seuil ${s.threshold} %)`)
    }
  }
  await update($, alerted, () => over)
}


export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.log(unpainted)
    }

    try {
      const set = await $.theme.set({ ...BASE, style: STYLE })

      if (!set.isDrawn) {
        $.ui.log(`hud-labo : thème non dessiné ici (${set.reason})`)
      }
    } catch (error) {
      $.ui.log(String(error))
      await $.theme.set(BASE)
    }

    await $.command.register({
      name: 'hud',
      description: 'Panneau HUD de consommation : afficher, masquer, régler (aide : /hud aide)',
      argumentHint: '[on|off|compact|seuil N|contexte on|off|alertes on|off|etat|aide]',
    })

    const s = await loadSettings($)
    await update($, settings, () => s)

    const usage = await $.session.usage()
    await ingest($, usage.rateLimits, usage.context.percent)

    // Rafraîchit le compte à rebours chaque minute.
    $.clock.every(60_000, () => {
      void $.clock.now().then(t => update($, now, () => t))
    })

    if (s.visible) {
      void $.ui.open({ id: PANE, title: TITLE })
    }

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await ingest($, e.rateLimits, e.context.percent)

    return next(e)
  })

  // Fermeture par la personne (croix du panneau) : on mémorise « masqué ».
  on('ui.close', async ($, e, next) => {
    if (e.id === PANE && e.origin.kind === 'person') {
      await save($, s => ({ ...s, visible: false })).catch((error: unknown) => $.ui.log(String(error)))
    }

    return next(e)
  })

  on('command.run', { command: 'hud' }, async ($, e) => {
    const [cmd = '', arg = ''] = e.args.trim().toLowerCase().split(/\s+/)
    const s = await read($, settings)
    const yes = (v: string, cur: boolean): boolean => (v === 'on' || v === 'oui' ? true : v === 'off' || v === 'non' ? false : !cur)

    switch (cmd) {
      case '':
        if (s.visible) {
          await hide($)

          return { text: 'HUD masqué. /hud pour le réafficher.' }
        }
        await show($)

        return { text: 'HUD affiché.' }
      case 'on':
      case 'afficher': {
        await save($, x => ({ ...x, visible: true }))
        const o = await $.ui.open({ id: PANE, title: TITLE })

        return { text: o.isPlaced ? 'HUD affiché.' : `HUD ouvert mais pas dessiné : ${o.reason}` }
      }
      case 'diag': {
        const surfaces = await $.session.surfaces()
        const o = await $.ui.open({ id: PANE, title: TITLE })
        let th = ''

        try {
          const t = await $.theme.set({ ...BASE, style: STYLE })
          th = t.isDrawn ? 'thème : dessiné' : `thème : non dessiné (${t.reason})`
        } catch (error) {
          th = `thème refusé : ${String(error)}`
        }

        return {
          text: [
            `surfaces : ${surfaces.length > 0 ? surfaces.join(', ') : 'aucune'}`,
            o.isPlaced ? 'panneau : placé' : `panneau : non placé (${o.reason})`,
            th,
          ].join('\n'),
        }
      }
      case 'off':
      case 'masquer':
        await hide($)

        return { text: 'HUD masqué. /hud pour le réafficher.' }
      case 'compact': {
        const n = await save($, x => ({ ...x, compact: !x.compact }))

        return { text: `Mode ${n.compact ? 'compact' : 'détaillé'}.` }
      }
      case 'seuil': {
        const v = Number(arg)

        if (!Number.isFinite(v) || v < 1 || v > 100) {
          return { text: `Seuil actuel : ${s.threshold} %. Exemple : /hud seuil 75` }
        }
        await save($, x => ({ ...x, threshold: Math.round(v) }))
        await update($, alerted, () => [])

        return { text: `Seuil d'alerte réglé à ${Math.round(v)} %.` }
      }
      case 'contexte': {
        const n = await save($, x => ({ ...x, showContext: yes(arg, x.showContext) }))

        return { text: `Jauge de contexte ${n.showContext ? 'affichée' : 'masquée'}.` }
      }
      case 'alertes': {
        const n = await save($, x => ({ ...x, alerts: yes(arg, x.alerts) }))

        return { text: `Alertes ${n.alerts ? 'activées' : 'coupées'}.` }
      }
      case 'etat':
      case 'état': {
        const r = await read($, reading)
        const t = await $.clock.now()
        const lines = r.windows.map(w => `${label(w.kind)} : ${fmtPct(w.percentUsed)} utilisés · ${fmtPct(100 - clampPct(w.percentUsed))} restants · réinit. ${countdown(w.resetsAt, t)}`)

        if (r.contextPercent !== null) {
          lines.push(`Contexte de la conversation : ${fmtPct(r.contextPercent)}`)
        }

        return { text: lines.length > 0 ? lines.join('\n') : 'Aucune mesure de limite reçue pour l’instant (elle arrive avec la première réponse, et seulement sur un abonnement).' }
      }
      default:
        return {
          text: [
            '/hud — affiche ou masque le panneau',
            '/hud on | off — forcer',
            '/hud compact — bascule compact / détaillé',
            '/hud seuil 75 — seuil d’alerte en %',
            '/hud contexte on|off — jauge du contexte',
            '/hud alertes on|off — notifications au passage du seuil',
            '/hud etat — résumé texte',
          ].join('\n'),
        }
    }
  })

  // ── Décor animé ───────────────────────────────────────────────────────
  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)

    return <Svg source={SCENE} alt="Labo holographique : anneaux bleus et verts qui tournent lentement sur une grille sombre" />
  })

  // ── Panneau ───────────────────────────────────────────────────────────
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const ui = $.ui.resolve(e)
    const { Box, Text, Button } = ui
    const r = await read($, reading)
    const s = await read($, settings)
    const t = (await read($, now)) || r.at
    const isApp = e.surface !== 'terminal'
    const svg = 'Svg' in ui ? ui.Svg : undefined

    const rows: { key: string; title: string; used: number; reset?: string; isContext?: boolean }[] = r.windows.map(w => ({
      key: w.kind,
      title: label(w.kind),
      used: w.percentUsed,
      reset: countdown(w.resetsAt, t),
    }))

    if (s.showContext && r.contextPercent !== null) {
      rows.push({ key: 'context', title: 'Contexte (conversation)', used: r.contextPercent, isContext: true })
    }

    const bar = (used: number, color: string) => (
      <Box width="100%" height={isApp ? 0.3 : 1} backgroundColor={isApp ? 'promptBorder' : 'userMessageBackground'}>
        <Box width={`${Math.round(clampPct(used))}%`} height={isApp ? 0.3 : 1} backgroundColor={color} />
      </Box>
    )

    const controls = (
      <Box flexDirection="row" gap={1} justifyContent="flex-end" flexWrap="wrap">
        <Button key="compact" label={s.compact ? 'Détaillé' : 'Compact'} variant="secondary" onPress={() => save($, x => ({ ...x, compact: !x.compact }))} />
        <Button key="minus" label="Seuil −5" variant="secondary" onPress={() => save($, x => ({ ...x, threshold: Math.max(5, x.threshold - 5) }))} />
        <Button key="plus" label="Seuil +5" variant="secondary" onPress={() => save($, x => ({ ...x, threshold: Math.min(100, x.threshold + 5) }))} />
        <Button key="hide" label="Masquer" variant="primary" onPress={() => hide($)} />
      </Box>
    )

    const header = (
      <Box flexDirection="row" justifyContent="space-between">
        <Text color="suggestion" bold mono>◉ SYSTÈME · CONSOMMATION</Text>
        <Text dimColor mono>seuil {s.threshold} %</Text>
      </Box>
    )

    if (rows.length === 0) {
      return (
        <Box flexDirection="column" gap={1} padding={1}>
          {header}
          <Text dimColor>En attente de mesure… Les limites (5 h, semaine) arrivent avec la première réponse du modèle, sur un abonnement Claude.</Text>
          {controls}
        </Box>
      )
    }

    return (
      <Box flexDirection="column" gap={1} padding={1}>
        {header}
        {rows.map(row => {
          const color = row.isContext ? BLUE : levelColor(row.used, s.threshold)
          const tone = row.isContext ? 'suggestion' : levelText(row.used, s.threshold)
          const left = 100 - clampPct(row.used)

          if (s.compact || !isApp || svg === undefined) {
            return (
              <Box key={row.key} flexDirection="column" gap={0}>
                <Box flexDirection="row" justifyContent="space-between">
                  <Text bold>{row.title}</Text>
                  <Text color={tone} mono tabular>{fmtPct(row.used)}</Text>
                </Box>
                {bar(row.used, color)}
                {!s.compact && (
                  <Text dimColor size="footnote" mono tabular>
                    restant {fmtPct(left)}{row.reset !== undefined ? ` · ${row.reset}` : ''}
                  </Text>
                )}
              </Box>
            )
          }
          const Svg = svg

          return (
            <Box key={row.key} flexDirection="row" gap={2} alignItems="center" borderStyle="round" borderColor="#1e90ff55" padding={1}>
              <Svg source={gauge(row.used, color, 104)} alt={`${row.title} : ${Math.round(row.used)} % utilisés`} width={104} height={104} />
              <Box flexDirection="column" gap={0} flexGrow={1}>
                <Text weight="semibold">{row.title}</Text>
                <Text color={tone} mono tabular>UTILISÉ   {fmtPct(row.used)}</Text>
                <Text color="success" mono tabular>RESTANT   {fmtPct(left)}</Text>
                {row.reset !== undefined && <Text dimColor mono tabular size="footnote">RÉINIT.   {row.reset}</Text>}
              </Box>
            </Box>
          )
        })}
        {controls}
      </Box>
    )
  })
}
