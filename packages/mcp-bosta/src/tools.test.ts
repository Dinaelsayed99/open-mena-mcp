import { McpToolError } from "@open-mena-mcp/core";
import { describe, expect, it } from "vitest";

import { BostaClient, type FetchLike, type ResponseLike } from "./client.js";
import type { BostaConfig } from "./config.js";
import {
  calculateDeliveryPricing,
  listDeliveries,
  listPickupLocations,
  trackDelivery,
} from "./tools.js";

const CONFIG: BostaConfig = {
  apiKey: "test-key",
  baseUrl: "https://app.bosta.co/api/v2",
  authPrefix: "",
  timeoutMs: 1000,
};

interface Call {
  url: string;
  method: string;
  body: string | undefined;
}

function stubFetch(): { client: BostaClient; calls: Call[] } {
  const calls: Call[] = [];
  const impl: FetchLike = (url, init) => {
    calls.push({ url, method: init.method, body: init.body });
    const response: ResponseLike = {
      ok: true,
      status: 200,
      text: () => Promise.resolve('{"success":true,"message":"Done successfully.","data":{}}'),
    };
    return Promise.resolve(response);
  };
  return { client: new BostaClient(CONFIG, impl), calls };
}

describe("trackDelivery", () => {
  it("calls GET /deliveries/business/{trackingNumber}", async () => {
    const { client, calls } = stubFetch();
    const result = await trackDelivery(client, { tracking_number: "5108002" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://app.bosta.co/api/v2/deliveries/business/5108002");
    expect(result).toEqual({ success: true, message: "Done successfully.", data: {} });
  });

  it("trims and URL-encodes the tracking number", async () => {
    const { client, calls } = stubFetch();
    await trackDelivery(client, { tracking_number: "  5108002  " });
    expect(calls[0]?.url).toBe("https://app.bosta.co/api/v2/deliveries/business/5108002");
  });
});

describe("listDeliveries", () => {
  it("calls POST /deliveries/search with the documented camelCase body", async () => {
    const { client, calls } = stubFetch();
    await listDeliveries(client, {
      type: "SEND",
      tracking_numbers: ["5108002", "5108003"],
      mobile_phones: "01000000000",
      business_reference: "ORD-42",
      state_codes: ["10", "40"],
    });
    const call = calls[0];
    if (call === undefined) throw new Error("expected a request");
    expect(call.method).toBe("POST");
    expect(call.url).toBe("https://app.bosta.co/api/v2/deliveries/search");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      type: "SEND",
      trackingNumbers: ["5108002", "5108003"],
      mobilePhones: "01000000000",
      businessReference: "ORD-42",
      stateCodes: ["10", "40"],
    });
  });

  it("omits filters that were not given", async () => {
    const { client, calls } = stubFetch();
    await listDeliveries(client, { business_reference: "ORD-42" });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ businessReference: "ORD-42" });
  });

  it("refuses a search with no filter and sends nothing", async () => {
    const { client, calls } = stubFetch();
    await expect(listDeliveries(client, {})).rejects.toThrow(McpToolError);
    expect(calls).toHaveLength(0);
  });
});

describe("listPickupLocations", () => {
  it("calls GET /pickup-locations with no parameters", async () => {
    const { client, calls } = stubFetch();
    await listPickupLocations(client);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://app.bosta.co/api/v2/pickup-locations");
    expect(calls[0]?.body).toBeUndefined();
  });
});

describe("calculateDeliveryPricing", () => {
  it("calls GET /pricing/shipment/calculator with the documented query names", async () => {
    const { client, calls } = stubFetch();
    await calculateDeliveryPricing(client, {
      drop_off_city: "Cairo",
      pickup_city: "Giza",
      cod: 150,
      type: "SEND",
      size: "Normal",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/pricing/shipment/calculator");
    expect(url.searchParams.get("dropOffCity")).toBe("Cairo");
    expect(url.searchParams.get("pickupCity")).toBe("Giza");
    expect(url.searchParams.get("cod")).toBe("150");
    expect(url.searchParams.get("type")).toBe("SEND");
    expect(url.searchParams.get("size")).toBe("Normal");
  });

  it("sends only the parameters it was given", async () => {
    const { client, calls } = stubFetch();
    await calculateDeliveryPricing(client, { size: "Heavy Bulky" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["size"]);
  });

  it("refuses a call with no parameter and sends nothing", async () => {
    const { client, calls } = stubFetch();
    await expect(calculateDeliveryPricing(client, {})).rejects.toThrow(McpToolError);
    expect(calls).toHaveLength(0);
  });
});
