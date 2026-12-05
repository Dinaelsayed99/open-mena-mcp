import { McpToolError } from "@open-mena-mcp/core";
import { describe, expect, it } from "vitest";

import { BostaClient, type FetchLike, type ResponseLike } from "./client.js";
import type { BostaConfig } from "./config.js";

const API_KEY = "secret-key-do-not-leak-9f2a";

const CONFIG: BostaConfig = {
  apiKey: API_KEY,
  baseUrl: "https://app.bosta.co/api/v2",
  authPrefix: "",
  timeoutMs: 1000,
};

interface Call {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

function stubFetch(
  status = 200,
  body = '{"success":true,"message":"ok","data":null}',
): {
  impl: FetchLike;
  calls: Call[];
} {
  const calls: Call[] = [];
  const impl: FetchLike = (url, init) => {
    calls.push({
      url,
      method: init.method,
      headers: init.headers,
      body: init.body,
    });
    const response: ResponseLike = {
      ok: status < 400,
      status,
      text: () => Promise.resolve(body),
    };
    return Promise.resolve(response);
  };
  return { impl, calls };
}

async function expectError(promise: Promise<unknown>): Promise<McpToolError> {
  try {
    await promise;
  } catch (error) {
    if (!(error instanceof McpToolError)) throw new Error("expected an McpToolError");
    return error;
  }
  throw new Error("expected the request to throw");
}

describe("BostaClient", () => {
  it("sends the API key verbatim in the Authorization header", async () => {
    const { impl, calls } = stubFetch();
    const client = new BostaClient(CONFIG, impl);
    await client.request("GET", "/pickup-locations");
    const call = calls[0];
    if (call === undefined) throw new Error("expected a request");
    expect(call.headers.authorization).toBe(API_KEY);
    expect(call.headers.accept).toBe("application/json");
    expect(call.headers["content-type"]).toBeUndefined();
    expect(call.url).toBe("https://app.bosta.co/api/v2/pickup-locations");
  });

  it("applies the configured auth prefix", async () => {
    const { impl, calls } = stubFetch();
    const client = new BostaClient({ ...CONFIG, authPrefix: "Bearer " }, impl);
    await client.request("GET", "/pickup-locations");
    expect(calls[0]?.headers.authorization).toBe(`Bearer ${API_KEY}`);
  });

  it("adds query parameters and drops undefined ones", async () => {
    const { impl, calls } = stubFetch();
    const client = new BostaClient(CONFIG, impl);
    await client.request("GET", "/pricing/shipment/calculator", {
      query: { dropOffCity: "Cairo", cod: 100, pickupCity: undefined },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("dropOffCity")).toBe("Cairo");
    expect(url.searchParams.get("cod")).toBe("100");
    expect(url.searchParams.has("pickupCity")).toBe(false);
  });

  it("posts a JSON body", async () => {
    const { impl, calls } = stubFetch();
    const client = new BostaClient(CONFIG, impl);
    await client.request("POST", "/deliveries/search", { body: { type: "SEND" } });
    const call = calls[0];
    if (call === undefined) throw new Error("expected a request");
    expect(call.method).toBe("POST");
    expect(call.headers["content-type"]).toBe("application/json");
    expect(call.body).toBe('{"type":"SEND"}');
  });

  it("maps a 401 to AUTH_FAILED and keeps Bosta's message and error code", async () => {
    const { impl } = stubFetch(
      401,
      '{"success":false,"message":"Invalid authorization token or API key.","errorCode":1028,"data":null}',
    );
    const client = new BostaClient(CONFIG, impl);
    const error = await expectError(client.request("GET", "/pickup-locations"));
    expect(error.code).toBe("AUTH_FAILED");
    expect(error.message).toBe("Invalid authorization token or API key.");
    expect(error.details).toEqual({ status: 401, errorCode: 1028 });
  });

  it("never puts the API key in an error", async () => {
    const { impl } = stubFetch(401, '{"success":false,"message":"Unauthorized","errorCode":1007}');
    const client = new BostaClient(CONFIG, impl);
    const error = await expectError(client.request("GET", "/pickup-locations"));
    const serialized = JSON.stringify({ message: error.message, details: error.details });
    expect(serialized).not.toContain(API_KEY);
  });

  it("maps 404 to NOT_FOUND and 500 to UPSTREAM_ERROR", async () => {
    const notFound = await expectError(
      new BostaClient(
        CONFIG,
        stubFetch(404, '{"success":false,"message":"Not found"}').impl,
      ).request("GET", "/deliveries/business/000"),
    );
    expect(notFound.code).toBe("NOT_FOUND");

    const server = await expectError(
      new BostaClient(
        CONFIG,
        stubFetch(500, '{"success":false,"message":"Internal Server Error"}').impl,
      ).request("GET", "/pickup-locations"),
    );
    expect(server.code).toBe("UPSTREAM_ERROR");
  });

  it("treats a 200 with success:false as an error", async () => {
    const { impl } = stubFetch(
      200,
      '{"success":false,"message":"User is not authorized!","errorCode":1007}',
    );
    const client = new BostaClient(CONFIG, impl);
    const error = await expectError(client.request("GET", "/pickup-locations"));
    expect(error.code).toBe("UPSTREAM_ERROR");
    expect(error.message).toBe("User is not authorized!");
  });

  it("reports a timeout as TIMEOUT", async () => {
    const impl: FetchLike = () => {
      const failure = new Error("The operation was aborted due to timeout");
      failure.name = "TimeoutError";
      return Promise.reject(failure);
    };
    const client = new BostaClient(CONFIG, impl);
    const error = await expectError(client.request("GET", "/pickup-locations"));
    expect(error.code).toBe("TIMEOUT");
  });

  it("reports a network failure as UPSTREAM_ERROR", async () => {
    const impl: FetchLike = () => Promise.reject(new Error("getaddrinfo ENOTFOUND"));
    const client = new BostaClient(CONFIG, impl);
    const error = await expectError(client.request("GET", "/pickup-locations"));
    expect(error.code).toBe("UPSTREAM_ERROR");
    expect(error.message).toContain("ENOTFOUND");
  });

  it("rejects a non-JSON success response", async () => {
    const { impl } = stubFetch(200, "<html>not json</html>");
    const client = new BostaClient(CONFIG, impl);
    const error = await expectError(client.request("GET", "/pickup-locations"));
    expect(error.code).toBe("UPSTREAM_ERROR");
  });
});
