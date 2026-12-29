// Content icons: @mdi/js paths, drawn by Vuetify's default "mdi" set (plugins/vuetify.js).
// Components import icons only from here, so one file maps the catalog keys to icons.
import {
  mdiAirConditioner,
  mdiAirFilter,
  mdiAlertCircleOutline,
  mdiBalcony,
  mdiBedEmpty,
  mdiBedKingOutline,
  mdiBottleTonicPlusOutline,
  mdiBroom,
  mdiBucketOutline,
  mdiCalendarCheckOutline,
  mdiCalendarToday,
  mdiCheck,
  mdiClipboardCheckOutline,
  mdiClockOutline,
  mdiCoffeeMakerOutline,
  mdiCupboardOutline,
  mdiCurtains,
  mdiDeleteOutline,
  mdiDesk,
  mdiDishwasher,
  mdiDoor,
  mdiDotsVertical,
  mdiFan,
  mdiFeather,
  mdiFlagOutline,
  mdiFridgeOutline,
  mdiHistory,
  mdiHomeOutline,
  mdiInboxOutline,
  mdiKettleOutline,
  mdiLightningBoltOutline,
  mdiMicrowave,
  mdiPencilOutline,
  mdiPlus,
  mdiPowerPlugOutline,
  mdiRadiator,
  mdiRepeat,
  mdiRepeatOnce,
  mdiShower,
  mdiSilverwareForkKnife,
  mdiSnowflake,
  mdiSnowflakeMelt,
  mdiSofaOutline,
  mdiSpray,
  mdiSprayBottle,
  mdiStove,
  mdiTeddyBear,
  mdiToasterOven,
  mdiTshirtCrewOutline,
  mdiVacuumOutline,
  mdiWashingMachine,
  mdiWaterOutline,
  mdiWindowClosedVariant,
} from "@mdi/js";

export const ROOM_ICONS = {
  kitchen: mdiSilverwareForkKnife,
  bathroom: mdiShower,
  bedroom: mdiBedKingOutline,
  "living-room": mdiSofaOutline,
  hallway: mdiDoor,
  balcony: mdiBalcony,
  office: mdiDesk,
  "kids-room": mdiTeddyBear,
  pantry: mdiCupboardOutline,
};

export const APPLIANCE_ICONS = {
  fridge: mdiFridgeOutline,
  freezer: mdiSnowflake,
  oven: mdiToasterOven,
  stove: mdiStove,
  hood: mdiFan,
  microwave: mdiMicrowave,
  "washing-machine": mdiWashingMachine,
  dishwasher: mdiDishwasher,
  "coffee-machine": mdiCoffeeMakerOutline,
  kettle: mdiKettleOutline,
  "air-conditioner": mdiAirConditioner,
  radiators: mdiRadiator,
  windows: mdiWindowClosedVariant,
  curtains: mdiCurtains,
  mattress: mdiBedEmpty,
};

export const ACTION_ICONS = {
  vacuum: mdiVacuumOutline,
  mop: mdiBucketOutline,
  dust: mdiFeather,
  wipe: mdiSpray,
  disinfect: mdiBottleTonicPlusOutline,
  "clean-windows": mdiSprayBottle,
  defrost: mdiSnowflakeMelt,
  descale: mdiWaterOutline,
  "change-filters": mdiAirFilter,
  "wash-textiles": mdiTshirtCrewOutline,
};

export const UI_ICONS = {
  add: mdiPlus,
  checkoff: mdiClipboardCheckOutline,
  rename: mdiPencilOutline,
  edit: mdiPencilOutline,
  delete: mdiDeleteOutline,
  done: mdiCheck,
  menu: mdiDotsVertical,
  overdue: mdiAlertCircleOutline,
  today: mdiCalendarToday,
  empty: mdiInboxOutline,
  error: mdiAlertCircleOutline,
  history: mdiHistory,
};

// The details of a chore row, each a short text after its icon (R6, R7).
export const META_ICONS = {
  minutes: mdiClockOutline,
  effort: mdiLightningBoltOutline,
  repeat: mdiRepeat,
  once: mdiRepeatOnce,
  lastDone: mdiCalendarCheckOutline,
  importance: mdiFlagOutline,
  room: mdiHomeOutline,
};

const MAPS = {
  room: ROOM_ICONS,
  appliance: APPLIANCE_ICONS,
  action: ACTION_ICONS,
};
const FALLBACKS = {
  room: mdiHomeOutline,
  appliance: mdiPowerPlugOutline,
  action: mdiBroom,
};

// A custom room or chore has no catalog key: it gets the generic icon of its kind.
// Object.hasOwn, so a key such as "constructor" never reads the prototype.
export function iconOf(kind, key) {
  const map = MAPS[kind];
  return typeof key === "string" && Object.hasOwn(map, key)
    ? map[key]
    : FALLBACKS[kind];
}

// Due chips: upcoming has none (its chip has no colour either).
export const DUE_ICONS = { overdue: UI_ICONS.overdue, today: UI_ICONS.today };
