import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { wrapTool } from "@open-mena-mcp/core";
import { z } from "zod";

import { AladhanClient } from "./client.js";

const DATE_PATTERN = /^\d{2}-\d{2}-\d{4}$/;

const dateField = z
  .string()
  .regex(DATE_PATTERN, "Expected DD-MM-YYYY")
  .describe(
    "Date in DD-MM-YYYY format (the format the AlAdhan API requires). Defaults to today (UTC).",
  );

const methodField = z
  .number()
  .int()
  .refine((v) => v === 99 || (v >= 0 && v <= 23), {
    message: "method must be 0-23 or 99 (custom)",
  })
  .describe(
    "Prayer time calculation method id (0-23 or 99=custom). Common values: 2 = ISNA, 3 = Muslim World League, 4 = Umm Al-Qura Makkah, 5 = Egyptian General Authority of Survey. Full list: https://aladhan.com/calculation-methods. Omit to use the closest authority for the location.",
  );

const schoolField = z
  .number()
  .int()
  .min(0)
  .max(1)
  .describe("Juristic school for Asr calculation: 0 = Shafi (standard), 1 = Hanafi.");

const timezoneField = z
  .string()
  .min(1)
  .describe(
    "A valid timezone name, e.g. Africa/Cairo. If omitted the API derives it from the coordinates.",
  );

const iso8601Field = z
  .boolean()
  .describe("Return prayer times in ISO 8601 format instead of HH:MM.");

const calendarMethodField = z
  .enum(["HJCoSA", "UAQ", "DIYANET", "MATHEMATICAL"])
  .describe(
    "Hijri calendar calculation method: HJCoSA (default, used on aladhan.com), UAQ (Umm al-Qura), DIYANET or MATHEMATICAL.",
  );

const adjustmentField = z
  .number()
  .int()
  .describe(
    "Days to adjust the converted date by (e.g. 1 or -1). Only applies when calendarMethod is MATHEMATICAL.",
  );

const latitudeField = z.number().min(-90).max(90).describe("Latitude of the location (-90 to 90).");
const longitudeField = z
  .number()
  .min(-180)
  .max(180)
  .describe("Longitude of the location (-180 to 180).");

export const GetPrayerTimesByCityInputSchema = z.object({
  city: z.string().min(1).describe("Name of the city, e.g. Cairo."),
  country: z.string().min(1).describe("Country name or 2-letter ISO 3166 code, e.g. EG or Egypt."),
  state: z.string().min(1).describe("State or region within the country, if needed.").optional(),
  date: dateField.optional(),
  method: methodField.optional(),
  school: schoolField.optional(),
  timezonestring: timezoneField.optional(),
  iso8601: iso8601Field.optional(),
});
export type GetPrayerTimesByCityInput = z.infer<typeof GetPrayerTimesByCityInputSchema>;

export const GetPrayerTimesByCoordsInputSchema = z.object({
  latitude: latitudeField,
  longitude: longitudeField,
  date: dateField.optional(),
  method: methodField.optional(),
  school: schoolField.optional(),
  timezonestring: timezoneField.optional(),
  iso8601: iso8601Field.optional(),
});
export type GetPrayerTimesByCoordsInput = z.infer<typeof GetPrayerTimesByCoordsInputSchema>;

export const ConvertDateInputSchema = z.object({
  date: z
    .string()
    .regex(DATE_PATTERN, "Expected DD-MM-YYYY")
    .describe(
      "Date to convert in DD-MM-YYYY format. For hijri_to_gregorian the year is a Hijri year (e.g. 25-06-1448); for gregorian_to_hijri a Gregorian year.",
    ),
  direction: z
    .enum(["gregorian_to_hijri", "hijri_to_gregorian"])
    .describe("Conversion direction: gregorian_to_hijri (gToH) or hijri_to_gregorian (hToG)."),
  calendarMethod: calendarMethodField.optional(),
  adjustment: adjustmentField.optional(),
});
export type ConvertDateInput = z.infer<typeof ConvertDateInputSchema>;

export const GetQiblaDirectionInputSchema = z.object({
  latitude: latitudeField,
  longitude: longitudeField,
});
export type GetQiblaDirectionInput = z.infer<typeof GetQiblaDirectionInputSchema>;

/** Today's date in UTC, formatted DD-MM-YYYY as the API requires. Exported for tests. */
export function todayDDMMYYYY(now: Date = new Date()): string {
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = String(now.getUTCFullYear());
  return dd + "-" + mm + "-" + yyyy;
}

function sharedTimingsParams(input: {
  method?: number | undefined;
  school?: number | undefined;
  timezonestring?: string | undefined;
  iso8601?: boolean | undefined;
}): Record<string, string> {
  const params: Record<string, string> = {};
  if (input.method !== undefined) params.method = String(input.method);
  if (input.school !== undefined) params.school = String(input.school);
  if (input.timezonestring !== undefined) params.timezonestring = input.timezonestring;
  if (input.iso8601 !== undefined) params.iso8601 = String(input.iso8601);
  return params;
}

/** GET /timingsByCity/{date} - verified against the Prayer Times API spec. */
export async function getPrayerTimesByCity(
  client: AladhanClient,
  input: GetPrayerTimesByCityInput,
): Promise<unknown> {
  const date = input.date ?? todayDDMMYYYY();
  const params: Record<string, string> = { city: input.city, country: input.country };
  if (input.state !== undefined) params.state = input.state;
  Object.assign(params, sharedTimingsParams(input));
  return client.get("/timingsByCity/" + date, params);
}

/** GET /timings/{date} - verified against the Prayer Times API spec. */
export async function getPrayerTimesByCoords(
  client: AladhanClient,
  input: GetPrayerTimesByCoordsInput,
): Promise<unknown> {
  const date = input.date ?? todayDDMMYYYY();
  const params: Record<string, string> = {
    latitude: String(input.latitude),
    longitude: String(input.longitude),
  };
  Object.assign(params, sharedTimingsParams(input));
  return client.get("/timings/" + date, params);
}

/** GET /gToH/{date} or /hToG/{date} - verified against the Islamic Calendar API spec. */
export async function convertDateHijriGregorian(
  client: AladhanClient,
  input: ConvertDateInput,
): Promise<unknown> {
  const path = input.direction === "gregorian_to_hijri" ? "/gToH/" : "/hToG/";
  const params: Record<string, string> = {};
  if (input.calendarMethod !== undefined) params.calendarMethod = input.calendarMethod;
  if (input.adjustment !== undefined) params.adjustment = String(input.adjustment);
  return client.get(path + input.date, params);
}

/** GET /qibla/{latitude}/{longitude} - verified against the Qibla Direction API spec. */
export async function getQiblaDirection(
  client: AladhanClient,
  input: GetQiblaDirectionInput,
): Promise<unknown> {
  return client.get("/qibla/" + String(input.latitude) + "/" + String(input.longitude));
}

const READ_ONLY = { readOnlyHint: true, idempotentHint: true, openWorldHint: true } as const;

export function createServer(client: AladhanClient = new AladhanClient()): McpServer {
  const server = new McpServer({
    name: "@open-mena-mcp/aladhan",
    version: "0.1.1",
  });

  server.registerTool(
    "get_prayer_times_by_city",
    {
      title: "Prayer Times by City",
      description:
        "Get all daily prayer times for a city and country from the AlAdhan API (GET /timingsByCity/{date}). Returns timings, Hijri and Gregorian dates and calculation metadata.",
      inputSchema: GetPrayerTimesByCityInputSchema.shape,
      annotations: READ_ONLY,
    },
    wrapTool((input: GetPrayerTimesByCityInput) => getPrayerTimesByCity(client, input)),
  );

  server.registerTool(
    "get_prayer_times_by_coords",
    {
      title: "Prayer Times by Coordinates",
      description:
        "Get all daily prayer times for a latitude/longitude pair from the AlAdhan API (GET /timings/{date}). Returns timings, Hijri and Gregorian dates and calculation metadata.",
      inputSchema: GetPrayerTimesByCoordsInputSchema.shape,
      annotations: READ_ONLY,
    },
    wrapTool((input: GetPrayerTimesByCoordsInput) => getPrayerTimesByCoords(client, input)),
  );

  server.registerTool(
    "convert_date_hijri_gregorian",
    {
      title: "Convert Hijri / Gregorian Date",
      description:
        "Convert a date between the Gregorian and Hijri calendars using the AlAdhan API (GET /gToH/{date} and GET /hToG/{date}). Returns both calendar representations of the date.",
      inputSchema: ConvertDateInputSchema.shape,
      annotations: READ_ONLY,
    },
    wrapTool((input: ConvertDateInput) => convertDateHijriGregorian(client, input)),
  );

  server.registerTool(
    "get_qibla_direction",
    {
      title: "Qibla Direction",
      description:
        "Get the Qibla direction in degrees clockwise from true north for a latitude/longitude pair (GET /qibla/{latitude}/{longitude}).",
      inputSchema: GetQiblaDirectionInputSchema.shape,
      annotations: READ_ONLY,
    },
    wrapTool((input: GetQiblaDirectionInput) => getQiblaDirection(client, input)),
  );

  return server;
}
