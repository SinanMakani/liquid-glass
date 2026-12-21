import { expect, test } from 'claude-code/testing'

import { LOOKS } from '../hooks/register'

test('Desktop will paint both looks', () => {
  for (const { problems } of Object.values(LOOKS)) {
    expect(problems.filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
  }
})

test('each scene draws its own picture', async $ => {
  for (const surface of ['desktop', 'mobile'] as const) {
    for (const [scene, alt] of [['bloom', /lotus/], ['chassis', /race car/]] as const) {
      const ui = await $.ui.mount({
        plugin: 'liquid-glass',
        component: 'Backdrop',
        surface,
        props: { plugin: 'liquid-glass', scene, glass: false },
      })
      const svg = await ui.find({ type: 'Svg' })
      expect(String(svg?.props.alt)).toMatch(alt)
      await ui.unmount()
    }
  }
})

test('/glass swaps the look and keeps it for the next session', async ($, on) => {
  const worn: unknown[] = []
  let kept: unknown
  on('command.register', () => ({ value: { command: 'glass' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', () => ({ value: kept }))
  on('store.set', (_, e) => {
    kept = e.value
    return { value: undefined }
  })
  on('theme.set', (_, e) => {
    worn.push(e.backdrop && 'scene' in e.backdrop ? e.backdrop.scene : undefined)
    return { value: { isDrawn: true, requestId: 'look' } }
  })

  const run = (args: string) =>
    $.command.run({
      command: 'glass',
      args,
      origin: { kind: 'composer' },
      presentation: { isFullscreen: false, columns: 80 },
    })
  const start = { cwd: '/', surface: 'desktop', isInteractive: true } as const
  await $.session.start(start)
  await run('')
  await $.session.start(start)
  await run('bloom')
  await run('pink')

  expect(worn).toEqual(['bloom', 'chassis', 'chassis', 'bloom'])
})
