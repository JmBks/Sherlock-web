export type Window = { kind: string; percentUsed: number; resetsAt?: string }

export type Reading = {
  windows: Window[]
  contextPercent: number | null
  at: number
}

export type HudSettings = {
  visible: boolean
  compact: boolean
  threshold: number
  showContext: boolean
  alerts: boolean
}

declare module 'claude-code' {
  interface PluginState {
    'hud-labo': {
      reading: Shaped<Reading>
      settings: Shaped<HudSettings>
      now: number
      alerted: Shaped<string[]>
    }
  }
}
