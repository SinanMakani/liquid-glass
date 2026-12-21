import type { EngineInterface, Register, ThemeSetArgs, ThemeStyle } from 'claude-code'

import { makeColors } from './make-colors.js'
import { LOTUS } from './lotus'
import { SCENE } from './scene'

// The chassis colors: --bg, --bg-2, --bg-3, --ink, --ice, --ember, --go.
const chassis = makeColors({
  label: 'Liquid Glass Chassis',
  only: 'dark',
  roles: { accent: '#8fd3ff', danger: '#ff5f57', success: '#4fd18b', warning: '#ff9a4d', pro: '#a9a4ff' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#07090c',
        'surface-1': '#0c1016',
        'surface-2': '#131922',
        'surface-3': '#18202b',
        'text-primary': '#eef1f4',
        'text-secondary': '#c6ced8',
        'text-muted': '#a9b3c0',
      },
    },
  },
})

const EDGE = 'rgba(255, 255, 255, 0.30)'

// Glass goes on bubbles and tool rows. Replies stay plain so long text reads easily.
const CHASSIS_STYLE: ThemeStyle = {
  Text: { fontFamily: ['sans'] },
  Heading: { fontFamily: ['sans'], fontWeight: 'semibold', letterSpacing: -0.4 },
  UserMessage: {
    color: '#eef1f4',
    backgroundColor: 'rgba(27, 38, 52, 0.74)',
    fill: {
      gradient: {
        angle: 180,
        stops: [
          { color: 'rgba(255, 255, 255, 0.20)', at: 0 },
          { color: 'rgba(255, 255, 255, 0.03)', at: 0.4 },
          { color: 'rgba(143, 211, 255, 0.16)', at: 1 },
        ],
      },
    },
    radius: 22,
    borderColor: EDGE,
    borderWidth: 1,
    shadow: { y: 8, blur: 24, color: 'rgba(0, 0, 0, 0.45)' },
    paddingX: 18,
    paddingY: 12,
  },
  ToolUse: {
    backgroundColor: 'rgba(19, 25, 34, 0.50)',
    radius: 14,
    borderColor: 'rgba(255, 255, 255, 0.20)',
    borderWidth: 1,
    paddingX: 12,
    paddingY: 4,
  },
}

// A blue-violet lotus on deep indigo: periwinkle and sky blue for the petals, plum in
// the folds. Text is light enough to read straight over the petals.
const bloom = makeColors({
  label: 'Liquid Glass Bloom',
  only: 'dark',
  roles: { accent: { seed: '#9fb0ff', stops: { 250: '#d6deff', 300: '#d6deff' } }, danger: '#ff7d9c', success: '#6fd6b4', warning: '#f0b56a', pro: '#c9a6f5' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#100e22',
        'surface-1': '#17152e',
        'surface-2': '#1d1a38',
        'surface-3': '#221f41',
        'text-primary': '#f4f5fd',
        'text-secondary': '#e9ebfa',
        'text-muted': '#dcdef4',
      },
    },
  },
})

// Your messages are periwinkle glass, the brightest thing in the column.
const BLOOM_STYLE: ThemeStyle = {
  Text: { fontFamily: ['sans'] },
  Heading: { fontFamily: ['sans'], fontWeight: 'semibold', letterSpacing: -0.4 },
  UserMessage: {
    color: '#ffffff',
    backgroundColor: 'rgba(80, 82, 172, 0.86)',
    fill: {
      gradient: {
        angle: 180,
        stops: [
          { color: 'rgba(255, 255, 255, 0.16)', at: 0 },
          { color: 'rgba(255, 255, 255, 0.02)', at: 0.45 },
          { color: 'rgba(120, 171, 240, 0.16)', at: 1 },
        ],
      },
    },
    radius: 22,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    borderWidth: 1,
    shadow: { y: 8, blur: 24, color: 'rgba(4, 2, 16, 0.45)' },
    paddingX: 18,
    paddingY: 12,
  },
  ToolUse: {
    backgroundColor: 'rgba(23, 21, 46, 0.62)',
    radius: 14,
    borderColor: 'rgba(159, 176, 255, 0.24)',
    borderWidth: 1,
    shadow: { y: 2, blur: 8, color: 'rgba(4, 2, 16, 0.30)' },
    paddingX: 12,
    paddingY: 4,
  },
}

type Look = 'bloom' | 'chassis'

export const LOOKS: Record<Look, { args: ThemeSetArgs; problems: string[] }> = {
  bloom: {
    args: {
      colors: bloom.theme,
      overrideColorScheme: 'dark',
      // Clear panels: the lotus is kept dim, so text needs no frost over them.
      backdrop: { scene: 'bloom', glass: { blur: 0, tint: '#16142f', opacity: 0 } },
      style: BLOOM_STYLE,
    },
    problems: bloom.problems,
  },
  chassis: {
    args: {
      colors: chassis.theme,
      overrideColorScheme: 'dark',
      // Clear panels, as in Bloom: the frame is thin lines, so text needs no frost over it.
      backdrop: { scene: 'chassis', glass: { blur: 0, tint: '#07090c', opacity: 0 } },
      style: CHASSIS_STYLE,
    },
    problems: chassis.problems,
  },
}

const wear = async ($: EngineInterface, look: Look) => {
  const { style, ...plain } = LOOKS[look].args
  try {
    await $.theme.set({ ...plain, style })
  } catch (error) {
    $.ui.log(String(error))
    await $.theme.set(plain)
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'glass',
      description: 'Switch the Liquid Glass look: bloom (lotus) or chassis (race car frame)',
      argumentHint: '[bloom|chassis]',
      immediate: true,
    })
    await wear($, (await $.store.get('look')) === 'chassis' ? 'chassis' : 'bloom')

    return next(e)
  })

  on('command.run', { command: 'glass' }, async ($, e) => {
    const asked = e.args.trim().toLowerCase()
    if (asked !== '' && asked !== 'bloom' && asked !== 'chassis') {
      return { text: 'Use /glass bloom, /glass chassis, or /glass to swap.' }
    }
    const worn: Look = (await $.store.get('look')) === 'chassis' ? 'chassis' : 'bloom'
    const look: Look = asked === '' ? (worn === 'bloom' ? 'chassis' : 'bloom') : asked
    await $.store.set('look', look)
    await wear($, look)

    return { text: `Liquid Glass: ${look}. New sessions will open in it too.` }
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.plugin !== 'liquid-glass') {
      return next(e)
    }

    const { Shader, Svg } = $.ui.resolve(e)

    if (e.props.scene === 'bloom') {
      return (
        <Shader module="./bloom.ts">
          <Svg source={LOTUS} alt="One blue-violet lotus in the middle of an indigo page" />
        </Shader>
      )
    }

    return (
      <Shader module="./spin.ts">
        <Svg source={SCENE} alt="A race car frame in ice blue on a turntable, seen isometrically" />
      </Shader>
    )
  })
}
