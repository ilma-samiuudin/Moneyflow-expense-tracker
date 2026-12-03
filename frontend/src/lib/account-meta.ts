import {
  Banknote,
  CircleDollarSign,
  CreditCard,
  Landmark,
  Wallet,
  type LucideIcon,
} from "lucide-react"
import type { AccountType } from "@/lib/types"

export const ACCOUNT_TYPES: {
  value: AccountType
  label: string
  hint: string
  icon: LucideIcon
}[] = [
  { value: "cash", label: "Cash", hint: "Cash in hand", icon: Banknote },
  { value: "bank", label: "Bank", hint: "Savings or current account", icon: Landmark },
  { value: "credit_card", label: "Credit card", hint: "Card dues and spends", icon: CreditCard },
  { value: "wallet", label: "Wallet", hint: "UPI or digital wallet", icon: Wallet },
  { value: "other", label: "Other", hint: "Anything else", icon: CircleDollarSign },
]

export function accountTypeMeta(type: string) {
  return ACCOUNT_TYPES.find((item) => item.value === type) ?? ACCOUNT_TYPES[ACCOUNT_TYPES.length - 1]
}
