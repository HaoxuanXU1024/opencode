import path from "path"
import { TextAttributes } from "@opentui/core"
import { Global } from "@opencode-ai/core/global"
import { For, Show, createMemo, createSignal, onMount } from "solid-js"
import { useDialog } from "@tui/ui/dialog"
import { useTheme } from "../context/theme"
import { Filesystem, Locale } from "@/util"

type QuotaGroup = "claude" | "gemini-pro" | "gemini-flash"

type QuotaSummary = {
  remainingFraction?: number
  resetTime?: string
  modelCount: number
}

type Account = {
  email?: string
  enabled?: boolean
  cachedQuota?: Partial<Record<QuotaGroup, QuotaSummary>>
  cachedQuotaUpdatedAt?: number
}

type AccountsFile = {
  accounts?: Account[]
  activeIndex?: number
  activeIndexByFamily?: {
    claude?: number
    gemini?: number
  }
}

function percent(input?: number) {
  if (input === undefined) return "unknown"
  return `${Math.round(input * 100)}%`
}

function reset(input?: string) {
  if (!input) return "unknown"
  const value = Date.parse(input)
  if (Number.isNaN(value)) return input
  return Locale.todayTimeOrDateTime(value)
}

function quotaLine(label: string, quota?: QuotaSummary) {
  if (!quota) return `${label}: no cache`
  return `${label}: ${percent(quota.remainingFraction)} · reset ${reset(quota.resetTime)} · ${quota.modelCount} models`
}

export function DialogAntigravityQuotas() {
  const dialog = useDialog()
  const { theme } = useTheme()
  const [data, setData] = createSignal<AccountsFile>()
  const [error, setError] = createSignal<string>()

  onMount(async () => {
    const file = path.join(Global.Path.config, "antigravity-accounts.json")
    const result = await Filesystem.readJson<AccountsFile>(file).catch(() => undefined)
    if (!result) {
      setError("No Antigravity quota cache found. Run `opencode auth login` and use `Check quotas` once.")
      return
    }
    setData(result)
  })

  const accounts = createMemo(() => data()?.accounts ?? [])

  return (
    <box paddingLeft={2} paddingRight={2} gap={1} paddingBottom={1}>
      <box flexDirection="row" justifyContent="space-between">
        <text fg={theme.text} attributes={TextAttributes.BOLD}>
          Antigravity quotas
        </text>
        <text fg={theme.textMuted} onMouseUp={() => dialog.clear()}>
          esc
        </text>
      </box>

      <Show when={!error()} fallback={<text fg={theme.error}>{error()}</text>}>
        <Show when={accounts().length > 0} fallback={<text fg={theme.textMuted}>No Antigravity accounts found.</text>}>
          <text fg={theme.textMuted} wrapMode="word">
            Cached quota view from `antigravity-accounts.json`. To refresh these numbers, run `opencode auth login` and select
            `Check quotas`.
          </text>

          <For each={accounts()}>
            {(account, index) => {
              const tags = [
                account.enabled === false ? "disabled" : "enabled",
                data()?.activeIndex === index() ? "active" : undefined,
                data()?.activeIndexByFamily?.claude === index() ? "claude-current" : undefined,
                data()?.activeIndexByFamily?.gemini === index() ? "gemini-current" : undefined,
              ].filter(Boolean)

              return (
                <box flexDirection="column" gap={0}>
                  <text fg={account.enabled === false ? theme.textMuted : theme.text}>
                    <b>{account.email ?? `Account ${index() + 1}`}</b>
                    <span style={{ fg: theme.textMuted }}>{` · ${tags.join(" · ")}`}</span>
                  </text>
                  <text fg={theme.textMuted} wrapMode="word">
                    {quotaLine("Claude", account.cachedQuota?.claude)}
                  </text>
                  <text fg={theme.textMuted} wrapMode="word">
                    {quotaLine("Gemini Pro", account.cachedQuota?.["gemini-pro"])}
                  </text>
                  <text fg={theme.textMuted} wrapMode="word">
                    {quotaLine("Gemini Flash", account.cachedQuota?.["gemini-flash"])}
                  </text>
                  <text fg={theme.textMuted}>
                    Updated {account.cachedQuotaUpdatedAt ? Locale.todayTimeOrDateTime(account.cachedQuotaUpdatedAt) : "never"}
                  </text>
                </box>
              )
            }}
          </For>
        </Show>
      </Show>
    </box>
  )
}
