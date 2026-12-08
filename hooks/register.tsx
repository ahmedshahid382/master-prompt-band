import { atom, read, update } from 'claude-code'
import type { Register, SessionRateLimit } from 'claude-code'

import type { Figures } from '../types'

const figures = atom({ plugin: 'master-prompt-band', key: 'figures' } as const, null)
const isBusy = atom({ plugin: 'master-prompt-band', key: 'isBusy' } as const, false)

const RULES = `You turn a rough request into one clear, complete prompt for an AI assistant.
Rules:
- Keep the person's goal and every fact they gave. Never invent facts, names, numbers or files.
- Open with the task and the real goal behind it (what a good result achieves, not just what it looks like).
- Say what to check or read first, then the steps, then what the finished result must include.
- Add sensible limits: what to leave alone, and when to stop and ask.
- Plain English, UK spelling, short lines. No headings, no markdown symbols, no preamble.
- If the request is already clear and complete, return it with only light tidying.
Reply with the finished prompt only.`

const pick = (limits: readonly SessionRateLimit[], kind: string): number | null =>
  limits.find(l => l.kind === kind)?.percentUsed ?? null

const pct = (n: number | null): string => (n === null ? '–' : `${Math.round(n)}%`)

const ring = (share: number, color: string, inside: string): string => {
  const c = 2 * Math.PI * 17
  const on = Math.max(0, Math.min(1, share)) * c

  return `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 44 44"><circle cx="22" cy="22" r="17" fill="none" stroke="#8a8a8a" stroke-opacity="0.35" stroke-width="5"/><circle cx="22" cy="22" r="17" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${on.toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 22 22)"/><text x="22" y="26" text-anchor="middle" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#9aa1ad">${inside}</text></svg>`
}

const RAINBOW: readonly (readonly [string, string])[] = [
  ['\u2726 Mas', '#ff8a4c'],
  ['ter ', '#ff5f8f'],
  ['pro', '#c86bff'],
  ['mpt', '#6f9bff'],
]

let tick: { cancel: () => void } | undefined

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const u = await $.session.usage()
    const now: Figures = {
      context: u.context.percent ?? null,
      fiveHour: pick(u.rateLimits, 'five_hour'),
      sevenDay: pick(u.rateLimits, 'seven_day'),
      cacheExpiresAt: u.promptCache?.expiresAt ?? null,
      cacheTtlMs: u.promptCache?.ttl === '5m' ? 300_000 : 3_600_000,
    }
    await update($, figures, () => now)
    await update($, isBusy, () => false)
    tick?.cancel()
    tick = $.clock.every(60_000, () => $.ui.invalidate('ui.render'))

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    const now: Figures = {
      context: e.context.percent ?? null,
      fiveHour: pick(e.rateLimits, 'five_hour'),
      sevenDay: pick(e.rateLimits, 'seven_day'),
      cacheExpiresAt: e.promptCache?.expiresAt ?? null,
      cacheTtlMs: e.promptCache?.ttl === '5m' ? 300_000 : 3_600_000,
    }
    await update($, figures, () => now)

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) {
      return next(e)
    }

    const f = await read($, figures)
    const busy = await read($, isBusy)
    const left = f?.cacheExpiresAt ? f.cacheExpiresAt - (await $.clock.now()) : 0
    const mins = left > 0 ? `${Math.max(1, Math.round(left / 60_000))}m` : 'cold'
    const ui = $.ui.resolve(e)
    const { Box, Button, Text } = ui
    const ttl = f?.cacheTtlMs ?? 3_600_000

    const dial = (key: string, share: number | null, color: string, inside: string, label: string) => (
      <Box key={key} gap={1} alignItems="center">
        {'Svg' in ui ? (
          <ui.Svg source={ring(share ?? 0, color, inside)} alt={inside} width={72} height={72} />
        ) : (
          <Text dimColor>{inside}</Text>
        )}
        <Text dimColor>{label}</Text>
      </Box>
    )

    const master = async () => {
      const draft = (await $.prompt.read()).text.trim()

      if (draft === '') {
        $.ui.toast('Type your rough idea in the box first, then press Master prompt')
        return
      }

      await update($, isBusy, () => true)
      const r = await $.model.complete({ model: 'sonnet', system: RULES, prompt: draft, maxTokens: 1500 })
      await update($, isBusy, () => false)

      if (!r.isAnswered || r.text.trim() === '') {
        $.ui.toast('Master prompt could not be written this time. Your text is unchanged.')
        return
      }

      await $.prompt.fill({ text: r.text.trim(), mode: 'replace' })
    }

    const compact = async () => {
      $.ui.toast('Compacting the conversation…')
      await $.session.compact()
    }

    return (
      <Box gap={2} alignItems="center">
        {dial('context', f?.context == null ? null : f.context / 100, '#7fb2ff', pct(f?.context ?? null), 'context')}
        {dial('five', f?.fiveHour == null ? null : f.fiveHour / 100, '#7fb2ff', pct(f?.fiveHour ?? null), '5h')}
        {dial('seven', f?.sevenDay == null ? null : f.sevenDay / 100, '#7fb2ff', pct(f?.sevenDay ?? null), '7d')}
        {dial('cache', left > 0 ? left / ttl : 0, '#ff8a4c', mins, 'cache')}
        <Button key="master" label="Master prompt" onPress={master}>
          {busy ? (
            <Text dimColor>Writing…</Text>
          ) : (
            RAINBOW.map(([part, color]) => (
              <Text key={color} color={color} bold>
                {part}
              </Text>
            ))
          )}
        </Button>
        <Button key="compact" label="Compact" onPress={compact} />
      </Box>
    )
  })
}
