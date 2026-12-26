/** Minimal selection-control group contract (the group component itself is unused in-site). */
export const VSelectionControlGroupSymbol = Symbol.for('vuetify:selection-control-group')

export function makeSelectionControlGroupProps() {
  return {
    color: String,
    disabled: { type: Boolean, default: null },
    defaultsTarget: String,
    error: Boolean,
    id: String,
    inline: Boolean,
    falseIcon: [String, Function, Object],
    trueIcon: [String, Function, Object],
    ripple: { type: [Boolean, Object], default: true },
    multiple: { type: Boolean, default: null },
    name: String,
    readonly: { type: Boolean, default: null },
    modelValue: null,
    type: String,
    valueComparator: { type: Function, default: (a: unknown, b: unknown) => a === b },
    class: [String, Array, Object],
    style: [String, Array, Object],
    density: String,
    theme: String,
  }
}

export function makeVSelectionControlGroupProps() {
  return { ...makeSelectionControlGroupProps(), defaultsTarget: { type: String, default: 'VSelectionControl' } }
}

export const VSelectionControlGroup = { name: 'VSelectionControlGroup' }
