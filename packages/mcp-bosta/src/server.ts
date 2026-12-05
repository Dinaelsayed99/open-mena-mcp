/**
 * Tool registration for @open-mena-mcp/bosta.
 *
 * All four tools are read-only calls against the Bosta v2 API. The client is created on
 * first use so the server can start and list its tools even when BOSTA_API_KEY is
 * missing; a call made without a key returns an AUTH_MISSING error result instead.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

import { BostaClient } from "./client.js";
import { DEFAULT_BASE_URL, readConfig } from "./config.js";
import {
  calculateDeliveryPricingSchema,
  listDeliveriesSchema,
  listPickupLocationsSchema,
  trackDeliverySchema,
} from "./schemas.js";
import {
  calculateDeliveryPricing,
  listDeliveries,
  listPickupLocations,
  trackDelivery,
} from "./tools.js";
import { defineTool } from "./toolkit.js";

export const SERVER_NAME = "@open-mena-mcp/bosta";
export const SERVER_VERSION = "0.1.0";

export const SERVER_INSTRUCTIONS =
  "Bosta (Egyptian shipping) read tools: track_delivery looks up one delivery by tracking " +
  "number, list_deliveries searches deliveries by type, tracking numbers, phone, business " +
  "reference or state codes, list_pickup_locations returns the business pickup locations, " +
  "and calculate_delivery_pricing estimates a shipping fee. Every call needs a Bosta API " +
  "key in the BOSTA_API_KEY environment variable. All four tools are read-only.";

export interface ServerOptions {
  /** Pre-built client, for tests. Defaults to one built from the environment on first use. */
  client?: BostaClient;
}

const READ_ONLY = { readOnlyHint: true, idempotentHint: true, openWorldHint: true } as const;

export function createServer(options: ServerOptions = {}): McpServer {
  let cached: BostaClient | undefined = options.client;

  const getClient = (): BostaClient => {
    cached ??= new BostaClient(readConfig());
    return cached;
  };

  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { instructions: SERVER_INSTRUCTIONS },
  );

  server.registerTool(
    "track_delivery",
    {
      title: "Track a Bosta delivery",
      description:
        "Look up one Bosta delivery by its tracking number (GET /deliveries/business/{trackingNumber}). Returns the Bosta response envelope unchanged: current state, masked state, addresses, receiver, COD amount, package specs and timestamps. Read-only; needs BOSTA_API_KEY.",
      inputSchema: trackDeliverySchema.shape,
      annotations: READ_ONLY,
    },
    defineTool(trackDeliverySchema, (input) => trackDelivery(getClient(), input)),
  );

  server.registerTool(
    "list_deliveries",
    {
      title: "Search Bosta deliveries",
      description:
        "Search the business's deliveries (POST /deliveries/search) by type, tracking numbers, customer phone, business reference or state codes. At least one filter is required. The Bosta document defines no pagination parameters for this endpoint, so results come back as the API sends them. Read-only; needs BOSTA_API_KEY.",
      inputSchema: listDeliveriesSchema.shape,
      annotations: READ_ONLY,
    },
    defineTool(listDeliveriesSchema, (input) => listDeliveries(getClient(), input)),
  );

  server.registerTool(
    "list_pickup_locations",
    {
      title: "List Bosta pickup locations",
      description:
        "List the business's pickup locations (GET /pickup-locations), the addresses Bosta collects from and returns to. Each location's _id is the businessLocationId used when creating deliveries. The response includes page, limit and pages fields; the document defines no query parameters for this endpoint. Read-only; needs BOSTA_API_KEY.",
      inputSchema: listPickupLocationsSchema.shape,
      annotations: READ_ONLY,
    },
    defineTool(listPickupLocationsSchema, () => listPickupLocations(getClient())),
  );

  server.registerTool(
    "calculate_delivery_pricing",
    {
      title: "Estimate a Bosta shipping fee",
      description:
        "Estimate a shipping fee (GET /pricing/shipment/calculator) from pickup city, drop-off city, COD amount, delivery type and size. The document marks every parameter optional and documents no response schema, so pass what you know and read the fee from the response. Read-only; needs BOSTA_API_KEY.",
      inputSchema: calculateDeliveryPricingSchema.shape,
      annotations: READ_ONLY,
    },
    defineTool(calculateDeliveryPricingSchema, (input) =>
      calculateDeliveryPricing(getClient(), input),
    ),
  );

  return server;
}

/** Where the client will send requests, for logs and diagnostics. Never includes the key. */
export function describeTarget(env: Record<string, string | undefined> = process.env): string {
  return (env.BOSTA_BASE_URL ?? DEFAULT_BASE_URL).trim().replace(/\/+$/u, "");
}
