import { expect, mock, test } from 'claude-code/testing'

const PANE = {
  plugin: 'hud-labo',
  component: 'Pane',
  requestId: 'hud-conso',
  props: {
    title: 'HUD · Consommation',
    isFocused: false,
    bodyColumns: 50,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

const LIMITS = [
  { kind: 'five_hour', percentUsed: 42.5, resetsAt: '2030-01-01T12:00:00Z' },
  { kind: 'seven_day', percentUsed: 85, resetsAt: '2030-01-05T12:00:00Z' },
]

test('le panneau montre utilisé, restant et réinitialisation, puis se masque', async ($, on) => {
  mock.store(on)
  mock.clock(on, { now: Date.parse('2030-01-01T09:00:00Z') })
  on('command.register', () => ({ value: { command: 'hud' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.close', () => ({ value: undefined }))
  const toasts: string[] = []
  on('ui.toast', (_, e) => (toasts.push(String(e)), { value: undefined }))
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 't' } }))
  on('session.usage', () => ({
    value: { startedAt: 0, context: { percent: 30 } as never, rateLimits: LIMITS },
  }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /Fenêtre 5 h/ }))?.text).toBe('Fenêtre 5 h')
    expect(await ui.find({ type: 'Text', text: /Semaine/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /57,5 %/ })).toBeDefined()
    await ui.unmount()
  }

  // 85 % sur la semaine dépasse le seuil de 80 % : une alerte.
  expect(toasts.length).toBe(1)

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'hide' })
  await ui.unmount()

  // Masqué : /hud sans argument le réaffiche.
  const toggled = await $.command.run({ command: 'hud', args: '' } as never)
  expect(toggled.text).toBe('HUD affiché.')

  const r = await $.command.run({ command: 'hud', args: 'seuil 70' } as never)
  expect(r.text).toContain('70 %')
  const now = await $.command.run({ command: 'hud', args: 'seuil' } as never)
  expect(now.text).toContain('70 %')
})
