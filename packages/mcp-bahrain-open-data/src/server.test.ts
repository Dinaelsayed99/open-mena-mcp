import assert from "node:assert/strict";

import { RateLimiter, type ToolResult } from "@open-mena-mcp/core";
import { describe, it } from "vitest";

import { BahrainClient } from "./client.js";
import { createHandlers } from "./server.js";

const base = "https://data.gov.bh/api/explore/v2.1/catalog/datasets";
const id = "01-caa-monthly-passenger-movement-at-bahrain-international-airport";
const order = "year asc,n asc,data_type asc";
const sample = { dataset_id: id, order_by: order, limit: 2 };
const rows = [
  { year: 2025, n: 1, data_type: "Arrival", label: "وصول" },
  { year: 2025, n: 2, data_type: "Departure", label: "مغادرة" },
];

function setup(
  response: () => Response,
  limiter = new RateLimiter({ capacity: 10, refillPerSecond: 1 }),
) {
  const requests: Request[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    requests.push(new Request(input, init));
    return response();
  };
  const tools = createHandlers(new BahrainClient({ fetchImpl, limiter }));
  return { tools, requests };
}

function text(result: ToolResult): string {
  assert.equal(result.isError, undefined);
  assert.equal(result.content.length, 1);
  const first = result.content[0];
  assert.ok(first);
  assert.equal(first.type, "text");
  return first.text;
}

function failure(result: ToolResult, code: string) {
  assert.equal(result.isError, true);
  const first = result.content[0];
  assert.ok(first);
  const error = JSON.parse(first.text) as { code: string; status?: number };
  assert.equal(error.code, code);
  assert.ok(!first.text.includes("private-marker"));
  return error;
}

describe("Bahrain public data", () => {
  it("finds datasets anonymously, preserving Arabic filters and false flags", async () => {
    const catalog = { total_count: 1, results: [{ dataset_id: id, title: "حركة المسافرين" }] };
    const { tools, requests } = setup(() => Response.json(catalog));
    const where = 'title like "المطار & البحرين"';
    const result = await tools.list_datasets({ where, lang: "ar", include_links: false });
    assert.deepEqual(JSON.parse(text(result)), catalog);
    const request = requests[0];
    assert.ok(request);
    assert.equal(request.method, "GET");
    assert.equal(request.redirect, "error");
    assert.equal(request.credentials, "omit");
    assert.equal(request.headers.has("authorization"), false);
    const url = new URL(request.url);
    assert.equal(url.origin + url.pathname, base);
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      lang: "ar",
      where,
      include_links: "false",
      limit: "10",
      offset: "0",
    });
    assert.equal(url.searchParams.has("apikey"), false);
  });

  it("reads one dataset's field schema without pagination", async () => {
    const metadata = { dataset_id: id, fields: [{ name: "year", label: "السنة" }] };
    const { tools, requests } = setup(() => Response.json(metadata));
    assert.deepEqual(JSON.parse(text(await tools.get_dataset({ dataset_id: id }))), metadata);
    assert.equal(requests[0]?.url, base + "/" + id);
  });

  it("encodes a dataset id once and keeps a filter inside one parameter", async () => {
    const { tools, requests } = setup(() => Response.json({ results: [] }));
    const filter = 'name = "A+B & x=y"';
    await tools.query_records({
      dataset_id: "المطار",
      select: "year,n",
      where: filter,
      order_by: order,
      offset: 3,
      limit: 2,
    });
    const request = requests[0];
    assert.ok(request);
    const url = new URL(request.url);
    assert.equal(url.origin + url.pathname, base + "/" + encodeURIComponent("المطار") + "/records");
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      select: "year,n",
      where: filter,
      order_by: order,
      offset: "3",
      limit: "2",
    });
  });

  it("exports the same two sorted records as the records endpoint", async () => {
    const replies = [{ total_count: 24, results: rows }, rows];
    const { tools, requests } = setup(() => Response.json(replies.shift()));
    const page = JSON.parse(text(await tools.query_records(sample))) as { results: unknown[] };
    const output = await tools.export_dataset({ ...sample, format: "json" });
    assert.deepEqual(page.results, rows);
    assert.deepEqual(JSON.parse(text(output)), page.results);
    assert.equal(requests.length, 2);
    for (const [i, request] of requests.entries()) {
      const url = new URL(request.url);
      const suffix = i === 0 ? "/records" : "/exports/json";
      assert.equal(url.origin + url.pathname, base + "/" + id + suffix);
      assert.equal(url.searchParams.get("order_by"), order);
      assert.deepEqual(url.searchParams.getAll("limit"), ["2"]);
      assert.equal(url.searchParams.has("offset"), i === 0);
      assert.equal(url.searchParams.has("apikey"), false);
      assert.equal(request.headers.has("authorization"), false);
    }
  });

  for (const [format, mime, body] of [
    ["csv", "text/csv", "n;label\r\n1;وصول\r\n2;مغادرة\r\n"],
    ["jsonl", "application/json", rows.map((row) => JSON.stringify(row)).join("\n") + "\n"],
  ] as const) {
    it("preserves " + format + " text and sends a positive default bound", async () => {
      const { tools, requests } = setup(
        () => new Response(body, { headers: { "content-type": mime } }),
      );
      const output = await tools.export_dataset({ dataset_id: id, order_by: order, format });
      assert.equal(text(output), body);
      const request = requests[0];
      assert.ok(request);
      const url = new URL(request.url);
      assert.equal(url.origin + url.pathname, base + "/" + id + "/exports/" + format);
      assert.equal(url.searchParams.get("limit"), "10");
      assert.equal(url.searchParams.get("order_by"), order);
      assert.equal(request.headers.get("accept"), mime);
    });
  }
});

describe("request bounds and failures", () => {
  it("blocks invalid dataset paths, pagination and unbounded exports before HTTP", async () => {
    const { tools, requests } = setup(() => Response.json({}));
    for (const dataset_id of [
      "",
      "..",
      "a/b",
      "a?query",
      "data%2Frecords",
      "https://example.org",
    ]) {
      failure(await tools.get_dataset({ dataset_id }), "INVALID_INPUT");
    }
    for (const limit of [-1, 0, 1.5, 101]) {
      failure(await tools.export_dataset({ ...sample, format: "json", limit }), "INVALID_INPUT");
    }
    failure(await tools.export_dataset({ dataset_id: id, format: "json" }), "INVALID_INPUT");
    failure(await tools.export_dataset({ ...sample, format: "xlsx" }), "INVALID_INPUT");
    failure(await tools.list_datasets({ offset: -1 }), "INVALID_INPUT");
    failure(await tools.query_records({ ...sample, offset: 9998 }), "INVALID_INPUT");
    failure(await tools.list_datasets({ offset: 19999, group_by: "theme" }), "INVALID_INPUT");
    assert.equal(requests.length, 0);
  });

  it("passes a valid grouped page near the documented offset limit", async () => {
    const { tools, requests } = setup(() => Response.json({ results: [] }));
    text(await tools.query_records({ ...sample, group_by: "year", offset: 19997 }));
    const request = requests[0];
    assert.ok(request);
    assert.equal(new URL(request.url).searchParams.get("group_by"), "year");
  });

  it("never forwards unexpected credentials", async () => {
    const { tools, requests } = setup(() => Response.json([]));
    text(await tools.export_dataset({ ...sample, format: "json", apikey: "private-marker" }));
    const request = requests[0];
    assert.ok(request);
    assert.ok(!request.url.includes("private-marker"));
    assert.equal(request.headers.has("authorization"), false);
  });

  it("maps status codes without echoing upstream bodies or the caller’s filter", async () => {
    for (const [status, code] of [
      [400, "INVALID_INPUT"],
      [401, "AUTH_FAILED"],
      [403, "AUTH_FAILED"],
      [404, "NOT_FOUND"],
      [429, "RATE_LIMITED"],
      [500, "UPSTREAM_ERROR"],
      [504, "TIMEOUT"],
    ] as const) {
      const { tools } = setup(() => new Response("private-marker", { status }));
      const error = failure(await tools.list_datasets({ where: "private-marker" }), code);
      assert.equal(error.status, status);
    }
  });

  it("sanitizes network errors, timeouts and malformed responses", async () => {
    const timeout = setup(() => {
      throw new DOMException("private-marker", "TimeoutError");
    });
    failure(await timeout.tools.list_datasets({}), "TIMEOUT");
    const network = setup(() => {
      throw new Error("private-marker");
    });
    failure(await network.tools.list_datasets({}), "UPSTREAM_ERROR");
    const invalid = setup(() => new Response("private-marker"));
    failure(await invalid.tools.get_dataset({ dataset_id: id }), "UPSTREAM_ERROR");
  });

  it("stops reading oversized data even without a Content-Length header", async () => {
    const { tools } = setup(() => new Response("x".repeat(1024 * 1024 + 1)));
    failure(await tools.export_dataset({ ...sample, format: "csv" }), "UPSTREAM_ERROR");
  });

  it("preserves a CSV byte-order mark and Arabic letters split across chunks", async () => {
    const csv = "\uFEFFn;label\r\n1;وصول\r\n";
    const { tools } = setup(() => {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          for (const byte of new TextEncoder().encode(csv)) {
            controller.enqueue(Uint8Array.of(byte));
          }
          controller.close();
        },
      });
      return new Response(stream);
    });
    assert.equal(text(await tools.export_dataset({ ...sample, format: "csv" })), csv);
  });

  it("shares a token bucket across tools", async () => {
    const limiter = new RateLimiter({ capacity: 1, refillPerSecond: 1, now: () => 0 });
    const { tools, requests } = setup(() => Response.json({}), limiter);
    text(await tools.list_datasets({}));
    failure(await tools.get_dataset({ dataset_id: id }), "RATE_LIMITED");
    assert.equal(requests.length, 1);
  });
});
