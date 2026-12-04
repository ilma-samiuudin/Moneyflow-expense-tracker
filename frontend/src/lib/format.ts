const compactNumber = new Intl.NumberFormat("en-PK", {
  notation: "compact",
  maximumFractionDigits: 1,
})

/** A non-breaking space keeps "Rs" married to its figure on every line. */
const NBSP = "\u00A0"

export function formatMoney(value: number, precise = false) {
  const amount = new Intl.NumberFormat("en-PK", {
    minimumFractionDigits: precise ? 2 : Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value)
  return `Rs${NBSP}${amount}`
}

export function currencySymbol() {
  return `Rs${NBSP}`
}

/** Cent-accurate arithmetic for figures that are totalled in the browser. */
export function roundMoney(value: number) {
  return Math.round((Number(value) || 0) * 100) / 100
}

export function formatCompact(value: number) {
  return compactNumber.format(value)
}

export function formatMonth(month: string) {
  const [year, mon] = month.split("-").map(Number)
  return new Date(year, mon - 1, 1).toLocaleDateString("en-PK", {
    month: "long",
    year: "numeric",
  })
}

export function formatMonthShort(month: string) {
  const [year, mon] = month.split("-").map(Number)
  return new Date(year, mon - 1, 1).toLocaleDateString("en-PK", {
    month: "short",
  })
}

export function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

export function todayISO() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
}

export function currentMonth() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
}

export function monthRange(month: string) {
  const [year, mon] = month.split("-").map(Number)
  const start = new Date(year, mon - 1, 1)
  const end = new Date(year, mon, 0)

  const iso = (value: Date) =>
    `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(
      value.getDate(),
    ).padStart(2, "0")}`

  return { start_date: iso(start), end_date: iso(end) }
}

export function shiftMonth(month: string, delta: number) {
  const [year, mon] = month.split("-").map(Number)
  const total = year * 12 + (mon - 1) + delta
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`
}
