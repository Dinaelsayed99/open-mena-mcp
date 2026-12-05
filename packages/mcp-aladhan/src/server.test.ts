import { McpToolError, RateLimiter } from "@open-mena-mcp/core";
import { describe, expect, it, vi } from "vitest";

import { AladhanClient, ALADHAN_BASE_URL } from "./client.js";
import {
  ConvertDateInputSchema,
  GetPrayerTimesByCityInputSchema,
  GetPrayerTimesByCoordsInputSchema,
  GetQiblaDirectionInputSchema,
  convertDateHijriGregorian,
  createServer,
  getPrayerTimesByCity,
  getPrayerTimesByCoords,
  getQiblaDirection,
  todayDDMMYYYY,
} from "./server.js";

interface CapturedCall {
  url: string;
}

/** Builds a client whose fetch is a mock returning the given envelope. Zero network. */
function mockClient(body: unknown, status = 200) {
  const calls: CapturedCall[] = [];
  const fetchMock = vi.fn((input: unknown): Promise<Response> => {
    calls.push({ url: String(input) });
    return Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      }),
    );
  });
  const client = new AladhanClient({ fetchImpl: fetchMock as unknown as typeof fetch });
  return { client, fetchMock, calls };
}

const timingsEnvelope = {
  code: 200,
  status: "OK",
  data: {
    timings: { Fajr: "05:04", Dhuhr: "11:46", Maghrib: "16:55" },
    date: { readable: "05 Dec 2026" },
    meta: { timezone: "Africa/Cairo" },
  },
};

describe("Zod schemas", () => {
  it("accepts a valid by-city input", () => {
    const parsed = GetPrayerTimesByCityInputSchema.parse({
      city: "Cairo",
      country: "EG",
      date: "05-12-2026",
      method: 5,
    });
    expect(parsed.city).toBe("Cairo");
    expect(parsed.method).toBe(5);
  });

  it("rejects an ISO-style date and an out-of-range method", () => {
    expect(() =>
      GetPrayerTimesByCityInputSchema.parse({ city: "Cairo", country: "EG", date: "2026-12-05" }),
    ).toThrow();
    expect(() =>
      GetPrayerTimesByCityInputSchema.parse({ city: "Cairo", country: "EG", method: 24 }),
    ).toThrow();
    expect(() =>
      GetPrayerTimesByCityInputSchema.parse({ city: "Cairo", country: "EG", method: 99 }),
    ).not.toThrow();
  });

  it("rejects out-of-range coordinates", () => {
    expect(() => GetPrayerTimesByCoordsInputSchema.parse({ latitude: 91, longitude: 0 })).toThrow();
    expect(() => GetQiblaDirectionInputSchema.parse({ latitude: 30, longitude: 181 })).toThrow();
  });

  it("rejects an unknown conversion direction", () => {
    expect(() =>
      ConvertDateInputSchema.parse({ date: "05-12-2026", direction: "hijri_to_julian" }),
    ).toThrow();
  });
});

describe("AladhanClient (mocked HTTP)", () => {
  it("unwraps the data field of a 200 envelope", async () => {
    const { client } = mockClient(timingsEnvelope);
    const data = await client.get("/timings/05-12-2026", { latitude: "30", longitude: "31" });
    expect(data).toEqual(timingsEnvelope.data);
  });

  it("builds the URL against the documented v1 base", async () => {
    const { client, calls } = mockClient(timingsEnvelope);
    await client.get("/qibla/30.0444/31.2357");
    expect(calls[0]?.url).toBe(ALADHAN_BASE_URL + "/qibla/30.0444/31.2357");
  });

  it("maps a documented 400 error body to INVALID_INPUT with the API message", async () => {
    const { client } = mockClient(
      { code: 400, status: "BAD_REQUEST", data: "Please specify a valid city and country." },
      400,
    );
    const err = await client.get("/timingsByCity/05-12-2026", {}).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(McpToolError);
    expect((err as McpToolError).code).toBe("INVALID_INPUT");
    expect((err as McpToolError).message).toBe("Please specify a valid city and country.");
  });

  it("maps a documented 404 error body to NOT_FOUND", async () => {
    const { client } = mockClient(
      { code: 404, status: "NOT FOUND", data: "Invalid date or unable to convert it." },
      404,
    );
    const err = await client.get("/gToH/99-99-2026").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(McpToolError);
    expect((err as McpToolError).code).toBe("NOT_FOUND");
    expect((err as McpToolError).message).toBe("Invalid date or unable to convert it.");
  });

  it("rejects a malformed (non-envelope) response", async () => {
    const { client } = mockClient({ hello: "world" });
    const err = await client.get("/timings/05-12-2026").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(McpToolError);
    expect((err as McpToolError).code).toBe("UPSTREAM_ERROR");
  });

  it("applies the local rate limiter", async () => {
    const fetchMock = vi.fn((): Promise<Response> =>
      Promise.resolve(
        new Response(JSON.stringify(timingsEnvelope), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    const limited = new AladhanClient({
      fetchImpl: fetchMock as unknown as typeof fetch,
      limiter: new RateLimiter({ capacity: 1, refillPerSecond: 0.0001 }),
    });
    await limited.get("/timings/05-12-2026");
    const err = await limited.get("/timings/05-12-2026").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(McpToolError);
    expect((err as McpToolError).code).toBe("RATE_LIMITED");
  });
});

describe("tool handlers (mocked HTTP)", () => {
  it("get_prayer_times_by_city hits /timingsByCity/{date} with city, country and method", async () => {
    const { client, calls } = mockClient(timingsEnvelope);
    const data = await getPrayerTimesByCity(client, {
      city: "Cairo",
      country: "EG",
      date: "05-12-2026",
      method: 5,
      school: 0,
    });
    expect(data).toEqual(timingsEnvelope.data);
    const url = calls[0]?.url ?? "";
    expect(url).toContain(ALADHAN_BASE_URL + "/timingsByCity/05-12-2026?");
    expect(url).toContain("city=Cairo");
    expect(url).toContain("country=EG");
    expect(url).toContain("method=5");
    expect(url).toContain("school=0");
    expect(url).not.toContain("state=");
  });

  it("get_prayer_times_by_city defaults the date to today (UTC)", async () => {
    const { client, calls } = mockClient(timingsEnvelope);
    await getPrayerTimesByCity(client, { city: "Cairo", country: "EG" });
    expect(calls[0]?.url).toContain("/timingsByCity/" + todayDDMMYYYY() + "?");
  });

  it("get_prayer_times_by_coords hits /timings/{date} with latitude and longitude", async () => {
    const { client, calls } = mockClient(timingsEnvelope);
    await getPrayerTimesByCoords(client, {
      latitude: 30.0444,
      longitude: 31.2357,
      date: "05-12-2026",
      timezonestring: "Africa/Cairo",
      iso8601: true,
    });
    const url = calls[0]?.url ?? "";
    expect(url).toContain(ALADHAN_BASE_URL + "/timings/05-12-2026?");
    expect(url).toContain("latitude=30.0444");
    expect(url).toContain("longitude=31.2357");
    expect(url).toContain("timezonestring=Africa%2FCairo");
    expect(url).toContain("iso8601=true");
  });

  it("convert_date_hijri_gregorian uses /gToH and /hToG per direction", async () => {
    const conversion = {
      code: 200,
      status: "OK",
      data: { hijri: { date: "25-06-1448" }, gregorian: { date: "05-12-2026" } },
    };
    const g = mockClient(conversion);
    await convertDateHijriGregorian(g.client, {
      date: "05-12-2026",
      direction: "gregorian_to_hijri",
    });
    expect(g.calls[0]?.url).toBe(ALADHAN_BASE_URL + "/gToH/05-12-2026");
    const h = mockClient(conversion);
    await convertDateHijriGregorian(h.client, {
      date: "25-06-1448",
      direction: "hijri_to_gregorian",
      calendarMethod: "UAQ",
      adjustment: 1,
    });
    const url = h.calls[0]?.url ?? "";
    expect(url).toContain(ALADHAN_BASE_URL + "/hToG/25-06-1448?");
    expect(url).toContain("calendarMethod=UAQ");
    expect(url).toContain("adjustment=1");
  });

  it("get_qibla_direction returns the direction in degrees from true north", async () => {
    const qibla = {
      code: 200,
      status: "OK",
      data: { latitude: 30.0444, longitude: 31.2357, direction: 136.13734265497988 },
    };
    const { client, calls } = mockClient(qibla);
    const data = (await getQiblaDirection(client, {
      latitude: 30.0444,
      longitude: 31.2357,
    })) as { direction: number };
    expect(calls[0]?.url).toBe(ALADHAN_BASE_URL + "/qibla/30.0444/31.2357");
    expect(data.direction).toBeCloseTo(136.1373, 3);
  });
});

describe("createServer", () => {
  it("builds an MCP server without network access", () => {
    const server = createServer(
      new AladhanClient({ fetchImpl: vi.fn() as unknown as typeof fetch }),
    );
    expect(server).toBeDefined();
  });
});
