import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { wrapTool } from "@open-mena-mcp/core";
import { z } from "zod";

import { MoyasarClient } from "./client.js";

/**
 * Every schema below mirrors a field documented on the official Moyasar API
 * pages. Doc source for each tool is recorded in README.md.
 */

const idField = z
  .string()
  .uuid("Expected the Moyasar resource UUID")
  .describe("Moyasar resource ID (UUID), as returned by a create or list call.");

const pageField = z
  .number()
  .int()
  .min(1)
  .describe(
    "Page number to list, starting at 1. Results come newest first, 40 records per page by default (https://docs.moyasar.com/api/pagination).",
  );

const paymentStatusField = z
  .enum([
    "initiated",
    "paid",
    "authorized",
    "failed",
    "refunded",
    "captured",
    "voided",
    "verified",
    "expired",
  ])
  .describe(
    "Payment status to filter by: initiated, paid, authorized, failed, refunded, captured, voided, verified or expired.",
  );

const invoiceStatusField = z
  .enum(["initiated", "paid", "failed", "refunded", "canceled", "on_hold", "expired", "voided"])
  .describe(
    "Invoice status to filter by: initiated, paid, failed, refunded, canceled, on_hold, expired or voided.",
  );

const createdAtGtField = z
  .string()
  .min(1)
  .describe(
    "Only include records created on or after this timestamp (ISO 8601, e.g. 2026-12-01 or 2026-12-01T00:00:00Z).",
  );

const createdAtLtField = z
  .string()
  .min(1)
  .describe(
    "Only include records created on or before this timestamp (ISO 8601, e.g. 2026-12-31 or 2026-12-31T23:59:59Z).",
  );

const updatedAtGtField = z
  .string()
  .min(1)
  .describe("Only include payments updated on or after this timestamp (ISO 8601). Payments only.");

const updatedAtLtField = z
  .string()
  .min(1)
  .describe("Only include payments updated on or before this timestamp (ISO 8601). Payments only.");

const metadataField = z
  .record(z.string())
  .describe(
    "Arbitrary key/value metadata stored on the resource. When listing, each entry is sent as the documented metadata[key]=value filter.",
  );

const cardLastDigitsField = z
  .string()
  .regex(/^\d{4}$/, "Expected exactly 4 digits")
  .describe(
    "Filter payments by the last 4 digits of the card. Only applies to scheme payments (creditcard, applepay, samsungpay).",
  );

const receiptNoField = z
  .string()
  .regex(/^\d{12}$/, "Expected exactly 12 digits")
  .describe("Filter payments by RRN / retrieval reference number (12 digits).");

const amountField = z
  .number()
  .int()
  .min(100)
  .describe(
    "Amount in the smallest currency unit, as a positive integer >= 100 (1.00 SAR = 100, 1.00 KWD = 1000, 1 JPY = 1).",
  );

const currencyField = z
  .string()
  .regex(/^[A-Z]{3}$/, "Expected a 3-letter ISO-4217 code such as SAR")
  .describe("ISO-4217 three-letter currency code, e.g. SAR, USD, EGP, KWD.");

const descriptionField = z
  .string()
  .min(1)
  .describe(
    "Description of the goods or service being billed. It is shown to the payer on the invoice next to the amount.",
  );

const callbackUrlField = z
  .string()
  .url()
  .describe(
    "Your server endpoint that receives a POST with the invoice object when the invoice is paid. Notification only, the payer is not redirected here.",
  );

const successUrlField = z
  .string()
  .url()
  .describe("URL the payer is redirected to after paying the invoice.");

const backUrlField = z
  .string()
  .url()
  .describe("URL the payer is sent to when they click the back button on the payment page.");

const expiredAtField = z
  .string()
  .min(1)
  .describe(
    "When the invoice expires, as an ISO 8601 date (2017-01-12) or datetime (2018-01-01T09:55:14.000Z). A date-only value expires at 00:00:00 that day. The payer cannot pay an expired invoice.",
  );

const phoneField = z
  .string()
  .min(1)
  .describe(
    "Saudi mobile number to send the invoice payment link to by SMS, e.g. 0500000000, 966500000000 or +966500000000. Only works if Moyasar enabled SMS invoicing for your account; if the SMS cannot be delivered the invoice is not created.",
  );

export const FetchPaymentInputSchema = z.object({
  id: idField,
});
export type FetchPaymentInput = z.infer<typeof FetchPaymentInputSchema>;

export const ListPaymentsInputSchema = z.object({
  page: pageField.optional(),
  id: idField.optional(),
  status: paymentStatusField.optional(),
  created_gt: createdAtGtField.optional(),
  created_lt: createdAtLtField.optional(),
  updated_gt: updatedAtGtField.optional(),
  updated_lt: updatedAtLtField.optional(),
  metadata: metadataField.optional(),
  card_last_digits: cardLastDigitsField.optional(),
  receipt_no: receiptNoField.optional(),
});
export type ListPaymentsInput = z.infer<typeof ListPaymentsInputSchema>;

export const FetchInvoiceInputSchema = z.object({
  id: idField,
});
export type FetchInvoiceInput = z.infer<typeof FetchInvoiceInputSchema>;

export const ListInvoicesInputSchema = z.object({
  page: pageField.optional(),
  id: idField.optional(),
  status: invoiceStatusField.optional(),
  created_gt: createdAtGtField.optional(),
  created_lt: createdAtLtField.optional(),
  metadata: metadataField.optional(),
});
export type ListInvoicesInput = z.infer<typeof ListInvoicesInputSchema>;

export const CreateInvoiceInputSchema = z.object({
  amount: amountField,
  currency: currencyField,
  description: descriptionField,
  callback_url: callbackUrlField.optional(),
  success_url: successUrlField.optional(),
  back_url: backUrlField.optional(),
  expired_at: expiredAtField.optional(),
  phone: phoneField.optional(),
  metadata: metadataField.optional(),
});
export type CreateInvoiceInput = z.infer<typeof CreateInvoiceInputSchema>;

function putString(target: Record<string, string>, key: string, value: string | undefined): void {
  if (value !== undefined) target[key] = value;
}

function metadataFilters(metadata: Record<string, string> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (metadata === undefined) return out;
  for (const [key, value] of Object.entries(metadata)) {
    out["metadata[" + key + "]"] = value;
  }
  return out;
}

/** GET /payments/{id} - https://docs.moyasar.com/api/payments/02-fetch-payment */
export async function fetchPayment(
  client: MoyasarClient,
  input: FetchPaymentInput,
): Promise<unknown> {
  return client.get("/payments/" + encodeURIComponent(input.id));
}

/** GET /payments - https://docs.moyasar.com/api/payments/03-list-payments */
export async function listPayments(
  client: MoyasarClient,
  input: ListPaymentsInput,
): Promise<unknown> {
  const query: Record<string, string> = {};
  if (input.page !== undefined) query.page = String(input.page);
  putString(query, "id", input.id);
  putString(query, "status", input.status);
  putString(query, "created[gt]", input.created_gt);
  putString(query, "created[lt]", input.created_lt);
  putString(query, "updated[gt]", input.updated_gt);
  putString(query, "updated[lt]", input.updated_lt);
  putString(query, "card_last_digits", input.card_last_digits);
  putString(query, "receipt_no", input.receipt_no);
  Object.assign(query, metadataFilters(input.metadata));
  return client.get("/payments", query);
}

/** GET /invoices/{id} - https://docs.moyasar.com/api/invoices/04-show-invoice */
export async function fetchInvoice(
  client: MoyasarClient,
  input: FetchInvoiceInput,
): Promise<unknown> {
  return client.get("/invoices/" + encodeURIComponent(input.id));
}

/** GET /invoices - https://docs.moyasar.com/api/invoices/03-list-invoice */
export async function listInvoices(
  client: MoyasarClient,
  input: ListInvoicesInput,
): Promise<unknown> {
  const query: Record<string, string> = {};
  if (input.page !== undefined) query.page = String(input.page);
  putString(query, "id", input.id);
  putString(query, "status", input.status);
  putString(query, "created[gt]", input.created_gt);
  putString(query, "created[lt]", input.created_lt);
  Object.assign(query, metadataFilters(input.metadata));
  return client.get("/invoices", query);
}

/**
 * POST /invoices - https://docs.moyasar.com/api/invoices/01-create-invoice
 *
 * WRITE ACTION: creates a real invoice on the authenticated account.
 */
export async function createInvoice(
  client: MoyasarClient,
  input: CreateInvoiceInput,
): Promise<unknown> {
  const body: Record<string, unknown> = {
    amount: input.amount,
    currency: input.currency,
    description: input.description,
  };
  if (input.callback_url !== undefined) body.callback_url = input.callback_url;
  if (input.success_url !== undefined) body.success_url = input.success_url;
  if (input.back_url !== undefined) body.back_url = input.back_url;
  if (input.expired_at !== undefined) body.expired_at = input.expired_at;
  if (input.phone !== undefined) body.phone = input.phone;
  if (input.metadata !== undefined) body.metadata = input.metadata;
  return client.post("/invoices", body);
}

const READ_ONLY = { readOnlyHint: true, idempotentHint: true, openWorldHint: true } as const;
const WRITE_ACTION = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: true,
} as const;

export function createServer(client: MoyasarClient = new MoyasarClient()): McpServer {
  const server = new McpServer({
    name: "@open-mena-mcp/moyasar",
    version: "0.1.0",
  });

  server.registerTool(
    "fetch_payment",
    {
      title: "Fetch Payment",
      description:
        "Read-only. Fetch one Moyasar payment by its UUID (GET /payments/{id}): status, amount, fee, refunded and captured amounts, currency, source details, invoice id and metadata. Requires MOYASAR_SECRET_KEY.",
      inputSchema: FetchPaymentInputSchema.shape,
      annotations: READ_ONLY,
    },
    wrapTool((input: FetchPaymentInput) => fetchPayment(client, input)),
  );

  server.registerTool(
    "list_payments",
    {
      title: "List Payments",
      description:
        "Read-only. List payments on the Moyasar account, newest first (GET /payments), with the documented filters: page, id, status, created/updated date ranges, metadata key, card last digits and receipt number. Returns { payments, meta } with pagination info. Requires MOYASAR_SECRET_KEY.",
      inputSchema: ListPaymentsInputSchema.shape,
      annotations: READ_ONLY,
    },
    wrapTool((input: ListPaymentsInput) => listPayments(client, input)),
  );

  server.registerTool(
    "fetch_invoice",
    {
      title: "Fetch Invoice",
      description:
        "Read-only. Fetch one Moyasar invoice by its UUID (GET /invoices/{id}): status, amount, description, the hosted payment url, expiry and the payments made against it. Requires MOYASAR_SECRET_KEY.",
      inputSchema: FetchInvoiceInputSchema.shape,
      annotations: READ_ONLY,
    },
    wrapTool((input: FetchInvoiceInput) => fetchInvoice(client, input)),
  );

  server.registerTool(
    "list_invoices",
    {
      title: "List Invoices",
      description:
        "Read-only. List invoices on the Moyasar account, newest first (GET /invoices), with the documented filters: page, id, status, created date range and metadata key. Returns { invoices, meta } with pagination info. Requires MOYASAR_SECRET_KEY.",
      inputSchema: ListInvoicesInputSchema.shape,
      annotations: READ_ONLY,
    },
    wrapTool((input: ListInvoicesInput) => listInvoices(client, input)),
  );

  server.registerTool(
    "create_invoice",
    {
      title: "Create Invoice (WRITE ACTION - creates a real invoice)",
      description:
        "WRITE ACTION: creates a real invoice on your Moyasar account (POST /invoices) and returns a hosted payment URL that a payer can use to pay it. This is not a draft or a preview and this server cannot delete the invoice afterwards; at most it can be cancelled from the Moyasar dashboard. It bills the payer the given amount and can send them an SMS if `phone` is set. Only call it when the user has explicitly asked to create an invoice, and confirm the amount, currency and description first. Whether real money moves depends on the key: an sk_test_ key uses the sandbox, an sk_live_ key is a live charge. Requires MOYASAR_SECRET_KEY.",
      inputSchema: CreateInvoiceInputSchema.shape,
      annotations: WRITE_ACTION,
    },
    wrapTool((input: CreateInvoiceInput) => createInvoice(client, input)),
  );

  return server;
}
