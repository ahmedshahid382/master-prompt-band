export type Figures = {
  context: number | null
  fiveHour: number | null
  sevenDay: number | null
  cacheExpiresAt: number | null
  cacheTtlMs?: number | null
}

declare module 'claude-code' {
  interface PluginState {
    'master-prompt-band': { figures: Figures | null; isBusy: boolean }
  }
}
