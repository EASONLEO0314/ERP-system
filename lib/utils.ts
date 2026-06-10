import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export type SelectItemLabels = Record<string, string>

export function buildSelectItems(
  entries: Iterable<[string, string]>,
): SelectItemLabels {
  return Object.fromEntries(entries)
}

export function mergeSelectItems(...maps: SelectItemLabels[]): SelectItemLabels {
  return Object.assign({}, ...maps)
}

export function getSelectLabel(
  value: unknown,
  items: SelectItemLabels,
  placeholder?: string,
): string | null {
  if (value == null || value === "") {
    return placeholder ?? null
  }

  const key = String(value)
  return items[key] ?? placeholder ?? null
}

export function setSelectValue(setter: (value: string) => void) {
  return (value: string | null) => {
    if (value) {
      setter(value);
    }
  };
}
