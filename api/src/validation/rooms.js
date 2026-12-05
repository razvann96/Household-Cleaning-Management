// Request bodies for creating and renaming a room or an appliance (API-5, SEC-9). Each parser returns { value } or
// { fields }, one message per invalid field; unknown fields, such as appliances, are ignored.
import { checkLocale, checkName, collect } from "./households.js";

export function parseCreateRoomBody(body, roomTypes) {
  const { type, name, locale } = body ?? {};
  return collect({
    type: roomTypes.includes(type)
      ? { value: type }
      : { error: `Must be one of ${roomTypes.join(", ")}` },
    name: name === undefined ? {} : checkName(name),
    locale: checkLocale(locale),
  });
}

export function parseRenameRoomBody(body) {
  const { name } = body ?? {};
  return collect({ name: checkName(name) });
}

// Same shapes as the room bodies (R7): { type, name?, locale? } with the appliance types, and { name }.
export const parseAddApplianceBody = parseCreateRoomBody;
export const parseRenameApplianceBody = parseRenameRoomBody;
