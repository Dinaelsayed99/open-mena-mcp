import { McpToolError, RateLimiter } from "@open-mena-mcp/core";
import { describe, expect, it, vi } from "vitest";

import { MOYASAR_BASE_URL, MOYASAR_SECRET_KEY_ENV, MoyasarClient } from "./client.js";
import {
  CreateInvoiceInputSchema,
  FetchInvoiceInputSchema,
  FetchPaymentInputSchema,
  ListInvoicesInputSchema,
  ListPaymentsInputSchema,
  createInvoice,
  createServer,
  fetchInvoice,
  fetchPayment,
  listInvoices,
  listPayments,
} from "./server.js";

const TEST_KEY = "sk_test_1234567890abcdef";

interface CapturedCall {
  url: string;
  method: string;
  authorization: string | null;
  body: string | undefined;
  contentType: string | null;
}

/**
 * Builds a client whose fetch is a mock returning the given body.
 * The suite never touches api.moyasar.com and never creates a real invoice.
 */
function mockClient(body: unknown, status = 200) {
  const calls: CapturedCall[] = [];
  const fetchMock = vi.fn((input: unknown, init?: unknown): Promise<Response> => {
    const request = (init ?? {}) as {
      method?: string;
      headers?: Record<string, string>;
      body?: string;
    };
    const headers = request.headers ?? {};
    calls.push({
      url: String(input),
      method: request.method ?? "GET",
      authorization: headers.authorization ?? null,
      body: request.body,
      contentType: headers["content-type"] ?? null,
    });
    return Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      }),
    );
  });
  const client = new MoyasarClient({
    secretKey: TEST_KEY,
    fetchImpl: fetchMock as unknown as typeof fetch,
  });
  return { client, fetchMock, calls };
}

const payment = {
  id: "6a1b5c7d-0000-4000-8000-000000000001",
  status: "paid",
  amount: 100,
  fee: 3,
  currency: "SAR",
  refunded: 0,
  captured: 100,
  description: "Radiator leak fix",
  amount_format: "1.00 SAR",
  source: { type: "creditcard", company: "visa", last4: "1111" },
};

const paymentList = {
  payments: [payment],
  meta: { current_page: 1, next_page: null, prev_page: null, total_pages: 1, total_count: 1 },
};

const invoice = {
  id: "6a1b5c7d-0000-4000-8000-000000000002",
  status: "initiated",
  amount: 100,
  currency: "SAR",
  description: "Radiator leak fix",
  amount_format: "1.00 SAR",
  url: "https://checkout.moyasar.com/invoice/6a1b5c7d",
  created_at: "2026-12-05T12:00:00.000Z",
  payments: [],
};

describe("Zod schemas", () => {
  it("accepts a valid payment fetch input and rejects a non-UUID id", () => {
    const parsed = FetchPaymentInputSchema.parse({ id: payment.id });
    expect(parsed.id).toBe(payment.id);
    expect(() => FetchPaymentInputSchema.parse({ id: "not-a-uuid" })).toThrow();
  });

  it("accepts documented list filters", () => {
    const parsed = ListPaymentsInputSchema.parse({
      page: 2,
      status: "paid",
      created_gt: "2026-12-01",
      created_lt: "2026-12-31T23:59:59Z",
      metadata: { order_id: "1234" },
      card_last_digits: "1111",
      receipt_no: "123456789012",
    });
    expect(parsed.status).toBe("paid");
    expect(parsed.metadata).toEqual({ order_id: "1234" });
  });

  it("rejects an undocumented payment status and a bad card_last_digits", () => {
    expect(() => ListPaymentsInputSchema.parse({ status: "settled" })).toThrow();
    expect(() => ListPaymentsInputSchema.parse({ card_last_digits: "111" })).toThrow();
    expect(() => ListPaymentsInputSchema.parse({ receipt_no: "123" })).toThrow();
  });

  it("rejects an undocumented invoice status", () => {
    expect(() => ListInvoicesInputSchema.parse({ status: "authorized" })).toThrow();
    expect(() => ListInvoicesInputSchema.parse({ status: "on_hold" })).not.toThrow();
  });

  it("enforces the documented create-invoice constraints", () => {
    expect(() =>
      CreateInvoiceInputSchema.parse({ amount: 99, currency: "SAR", description: "x" }),
    ).toThrow();
    expect(() =>
      CreateInvoiceInputSchema.parse({ amount: 100.5, currency: "SAR", description: "x" }),
    ).toThrow();
    expect(() =>
      CreateInvoiceInputSchema.parse({ amount: 100, currency: "sar", description: "x" }),
    ).toThrow();
    expect(() =>
      CreateInvoiceInputSchema.parse({ amount: 100, currency: "SAR", description: "" }),
    ).toThrow();
    expect(() =>
      CreateInvoiceInputSchema.parse({
        amount: 100,
        currency: "SAR",
        description: "x",
        callback_url: "not a url",
      }),
    ).toThrow();
    expect(
      CreateInvoiceInputSchema.parse({ amount: 100, currency: "SAR", description: "x" }).amount,
    ).toBe(100);
  });

  it("describes every create-invoice field", () => {
    const shape = CreateInvoiceInputSchema.shape;
    for (const [name, field] of Object.entries(shape)) {
      expect(field.description, "missing .describe() on " + name).toBeTruthy();
    }
  });

  it("requires an invoice id for fetch_invoice", () => {
    expect(() => FetchInvoiceInputSchema.parse({})).toThrow();
  });
});

describe("MoyasarClient (mocked HTTP)", () => {
  it("targets the documented v1 base URL", async () => {
    const { client, calls } = mockClient(payment);
    await client.get("/payments/" + payment.id);
    expect(calls[0]?.url).toBe(MOYASAR_BASE_URL + "/payments/" + payment.id);
    expect(MOYASAR_BASE_URL).toBe("https://api.moyasar.com/v1");
  });

  it("authenticates with HTTP Basic: secret key as username, empty password", async () => {
    const { client, calls } = mockClient(payment);
    await client.get("/payments/" + payment.id);
    const expected = "Basic " + Buffer.from(TEST_KEY + ":", "utf8").toString("base64");
    expect(calls[0]?.authorization).toBe(expected);
    expect(calls[0]?.url).not.toContain(TEST_KEY);
  });

  it("sends a JSON body and Content-Type only on POST", async () => {
    const { client, calls } = mockClient(invoice, 201);
    await client.post("/invoices", { amount: 100, currency: "SAR", description: "x" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.contentType).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      amount: 100,
      currency: "SAR",
      description: "x",
    });
  });

  it("maps authentication_error to AUTH_FAILED with the API message", async () => {
    const { client } = mockClient(
      { type: "authentication_error", message: "Invalid authorization credentials", errors: null },
      401,
    );
    const err = await client.get("/payments").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(McpToolError);
    expect((err as McpToolError).code).toBe("AUTH_FAILED");
    expect((err as McpToolError).message).toBe("Invalid authorization credentials");
    expect(JSON.stringify((err as McpToolError).details)).not.toContain(TEST_KEY);
  });

  it("maps validation_error to INVALID_INPUT and keeps the field errors", async () => {
    const body = {
      type: "validation_error",
      message: "Data validation failed",
      errors: { amount: ["The value must be an integer."] },
    };
    const { client } = mockClient(body, 400);
    const err = await client.get("/payments", { page: "0" }).catch((e: unknown) => e);
    expect((err as McpToolError).code).toBe("INVALID_INPUT");
    expect((err as McpToolError).message).toBe("Data validation failed");
    expect((err as McpToolError).details).toEqual(body);
  });

  it("maps record_not_found to NOT_FOUND", async () => {
    const { client } = mockClient(
      {
        type: "record_not_found",
        message: "The Payment record you were looking for was not found",
        errors: null,
      },
      404,
    );
    const err = await client.get("/payments/" + payment.id).catch((e: unknown) => e);
    expect((err as McpToolError).code).toBe("NOT_FOUND");
  });

  it("maps rate_limit_error to RATE_LIMITED", async () => {
    const { client } = mockClient({ type: "rate_limit_error", message: "Too many requests" }, 429);
    const err = await client.get("/payments").catch((e: unknown) => e);
    expect((err as McpToolError).code).toBe("RATE_LIMITED");
  });

  it("maps used_given_id to INVALID_INPUT", async () => {
    const { client } = mockClient({ type: "used_given_id", message: "given_id already used" }, 400);
    const err = await client.get("/invoices").catch((e: unknown) => e);
    expect((err as McpToolError).code).toBe("INVALID_INPUT");
  });

  it("falls back to the HTTP status for an unknown error type", async () => {
    const { client } = mockClient({ type: "brand_new_error", message: "nope" }, 403);
    const err = await client.get("/payments").catch((e: unknown) => e);
    expect((err as McpToolError).code).toBe("AUTH_FAILED");
    expect((err as McpToolError).message).toBe("nope");
  });

  it("reports AUTH_MISSING and never calls the API when the key is absent", async () => {
    const saved = process.env[MOYASAR_SECRET_KEY_ENV];
    delete process.env[MOYASAR_SECRET_KEY_ENV];
    try {
      const fetchMock = vi.fn();
      const client = new MoyasarClient({ fetchImpl: fetchMock as unknown as typeof fetch });
      const err = await client.get("/payments").catch((e: unknown) => e);
      expect((err as McpToolError).code).toBe("AUTH_MISSING");
      expect((err as McpToolError).message).toContain(MOYASAR_SECRET_KEY_ENV);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      if (saved !== undefined) process.env[MOYASAR_SECRET_KEY_ENV] = saved;
    }
  });

  it("applies the local rate limiter", async () => {
    const fetchMock = vi.fn((): Promise<Response> =>
      Promise.resolve(
        new Response(JSON.stringify(payment), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    const limited = new MoyasarClient({
      secretKey: TEST_KEY,
      fetchImpl: fetchMock as unknown as typeof fetch,
      limiter: new RateLimiter({ capacity: 1, refillPerSecond: 0.0001 }),
    });
    await limited.get("/payments");
    const err = await limited.get("/payments").catch((e: unknown) => e);
    expect((err as McpToolError).code).toBe("RATE_LIMITED");
  });
});

describe("tool handlers (mocked HTTP)", () => {
  it("fetch_payment hits GET /payments/{id}", async () => {
    const { client, calls } = mockClient(payment);
    const data = await fetchPayment(client, { id: payment.id });
    expect(data).toEqual(payment);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(MOYASAR_BASE_URL + "/payments/" + payment.id);
  });

  it("list_payments sends the documented query parameters", async () => {
    const { client, calls } = mockClient(paymentList);
    const data = (await listPayments(client, {
      page: 2,
      status: "paid",
      created_gt: "2026-12-01",
      created_lt: "2026-12-31T23:59:59Z",
      updated_gt: "2026-12-02",
      updated_lt: "2026-12-03",
      metadata: { order_id: "1234" },
      card_last_digits: "1111",
      receipt_no: "123456789012",
    })) as { meta: { total_count: number } };
    const url = calls[0]?.url ?? "";
    expect(url.startsWith(MOYASAR_BASE_URL + "/payments?")).toBe(true);
    expect(url).toContain("page=2");
    expect(url).toContain("status=paid");
    expect(url).toContain("created%5Bgt%5D=2026-12-01");
    expect(url).toContain("created%5Blt%5D=2026-12-31T23%3A59%3A59Z");
    expect(url).toContain("updated%5Bgt%5D=2026-12-02");
    expect(url).toContain("updated%5Blt%5D=2026-12-03");
    expect(url).toContain("metadata%5Border_id%5D=1234");
    expect(url).toContain("card_last_digits=1111");
    expect(url).toContain("receipt_no=123456789012");
    expect(data.meta.total_count).toBe(1);
  });

  it("list_payments sends no query string when unfiltered", async () => {
    const { client, calls } = mockClient(paymentList);
    await listPayments(client, {});
    expect(calls[0]?.url).toBe(MOYASAR_BASE_URL + "/payments");
  });

  it("fetch_invoice hits GET /invoices/{id}", async () => {
    const { client, calls } = mockClient(invoice);
    const data = await fetchInvoice(client, { id: invoice.id });
    expect(data).toEqual(invoice);
    expect(calls[0]?.url).toBe(MOYASAR_BASE_URL + "/invoices/" + invoice.id);
  });

  it("list_invoices sends the documented query parameters", async () => {
    const { client, calls } = mockClient({ invoices: [invoice], meta: { total_count: 1 } });
    await listInvoices(client, {
      status: "initiated",
      created_gt: "2026-12-01",
      metadata: { order_id: "1234" },
    });
    const url = calls[0]?.url ?? "";
    expect(url.startsWith(MOYASAR_BASE_URL + "/invoices?")).toBe(true);
    expect(url).toContain("status=initiated");
    expect(url).toContain("created%5Bgt%5D=2026-12-01");
    expect(url).toContain("metadata%5Border_id%5D=1234");
    expect(url).not.toContain("updated%5B");
  });

  it("create_invoice posts the documented body and nothing else", async () => {
    const { client, calls } = mockClient(invoice, 201);
    const data = (await createInvoice(client, {
      amount: 100,
      currency: "SAR",
      description: "Radiator leak fix",
      callback_url: "https://example.com/paid",
      success_url: "https://example.com/done",
      back_url: "https://example.com/back",
      expired_at: "2038-01-19T03:14:07Z",
      phone: "0500000000",
      metadata: { order_id: "1234" },
    })) as { url: string };
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(MOYASAR_BASE_URL + "/invoices");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      amount: 100,
      currency: "SAR",
      description: "Radiator leak fix",
      callback_url: "https://example.com/paid",
      success_url: "https://example.com/done",
      back_url: "https://example.com/back",
      expired_at: "2038-01-19T03:14:07Z",
      phone: "0500000000",
      metadata: { order_id: "1234" },
    });
    expect(data.url).toBe(invoice.url);
  });

  it("create_invoice omits optional fields that were not supplied", async () => {
    const { client, calls } = mockClient(invoice, 201);
    await createInvoice(client, { amount: 100, currency: "SAR", description: "x" });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      amount: 100,
      currency: "SAR",
      description: "x",
    });
  });
});

describe("createServer", () => {
  it("builds an MCP server without network access", () => {
    const server = createServer(
      new MoyasarClient({ fetchImpl: vi.fn() as unknown as typeof fetch }),
    );
    expect(server).toBeDefined();
  });
});
