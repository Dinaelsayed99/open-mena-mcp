/**
 * The four Bosta read tools, as plain functions over a client.
 *
 * Each one calls exactly the path and method documented in the Bosta OpenAPI document
 * (https://docs.bosta.co/api/api.yaml). Responses are returned as Bosta sends them: the
 * `{ success, message, data }` envelope is not reshaped, so nothing is hidden from the
 * client. Where the document is ambiguous, the ambiguity is written down in the tool
 * description and in the README instead of being guessed away.
 */

import { McpToolError } from "@open-mena-mcp/core";

import type { BostaClient } from "./client.js";
import type {
  CalculateDeliveryPricingInput,
  ListDeliveriesInput,
  TrackDeliveryInput,
} from "./schemas.js";

/** GET /deliveries/business/{trackingNumber} */
export async function trackDelivery(
  client: BostaClient,
  input: TrackDeliveryInput,
): Promise<unknown> {
  const trackingNumber = input.tracking_number.trim();
  return client.request("GET", `/deliveries/business/${encodeURIComponent(trackingNumber)}`);
}

/** POST /deliveries/search */
export async function listDeliveries(
  client: BostaClient,
  input: ListDeliveriesInput,
): Promise<unknown> {
  const body: Record<string, unknown> = {};
  if (input.type !== undefined) body.type = input.type;
  if (input.tracking_numbers !== undefined) body.trackingNumbers = input.tracking_numbers;
  if (input.mobile_phones !== undefined) body.mobilePhones = input.mobile_phones;
  if (input.business_reference !== undefined) body.businessReference = input.business_reference;
  if (input.state_codes !== undefined) body.stateCodes = input.state_codes;

  if (Object.keys(body).length === 0) {
    throw new McpToolError(
      "INVALID_INPUT",
      "Provide at least one search filter: type, tracking_numbers, mobile_phones, business_reference or state_codes",
    );
  }

  return client.request("POST", "/deliveries/search", { body });
}

/** GET /pickup-locations */
export async function listPickupLocations(client: BostaClient): Promise<unknown> {
  return client.request("GET", "/pickup-locations");
}

/** GET /pricing/shipment/calculator */
export async function calculateDeliveryPricing(
  client: BostaClient,
  input: CalculateDeliveryPricingInput,
): Promise<unknown> {
  const query = {
    dropOffCity: input.drop_off_city,
    pickupCity: input.pickup_city,
    cod: input.cod,
    type: input.type,
    size: input.size,
  };

  if (Object.values(query).every((value) => value === undefined)) {
    throw new McpToolError(
      "INVALID_INPUT",
      "Provide at least one parameter: drop_off_city, pickup_city, cod, type or size",
    );
  }

  return client.request("GET", "/pricing/shipment/calculator", { query });
}
