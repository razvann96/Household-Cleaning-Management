// The given name, else the catalog name of the type, else the type itself; shared by the room page
// and the chore form, so both show an appliance the same way. `t` and `te` come from useI18n().
export function applianceLabel({ type, name }, { t, te }) {
  if (name) {
    return name;
  }
  return te(`catalog.appliances.${type}`)
    ? t(`catalog.appliances.${type}`)
    : type;
}
