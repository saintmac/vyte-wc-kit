/** `vyte-slot-picker` → `vyteSlotPicker` */
export function camelize(str: string): string {
  return str.replace(/[-_:]+([a-zA-Z0-9])/g, (_, c: string) => c.toUpperCase())
}

/** `slot-selected` → `SlotSelected` */
export function pascalize(str: string): string {
  const camel = camelize(str)
  return camel.charAt(0).toUpperCase() + camel.slice(1)
}

/** `slotSelected` → `slot-selected` */
export function hyphenate(str: string): string {
  return str.replace(/\B([A-Z])/g, '-$1').toLowerCase()
}
