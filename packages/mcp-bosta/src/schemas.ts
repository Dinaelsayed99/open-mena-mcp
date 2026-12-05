/**
 * Zod input schemas for the Bosta tools.
 *
 * Field names and enums follow the Bosta OpenAPI document
 * (https://docs.bosta.co/api/api.yaml) exactly; the tool-side names are snake_case and
 * mapped to the API's camelCase in `tools.ts`. Every field carries a `.describe()`.
 */

import { z } from "zod";

/** Delivery types accepted by POST /deliveries/search. */
export const searchDeliveryTypeSchema = z
  .enum(["SEND", "CASH_COLLECTION", "RETURN", "RTO", "EXCHANGE", "CUSTOMER_RETURN_PICKUP"])
  .describe(
    "Delivery type to filter by: SEND, CASH_COLLECTION, RETURN, RTO, EXCHANGE or CUSTOMER_RETURN_PICKUP.",
  );

/** Delivery types accepted by GET /pricing/shipment/calculator (a different set). */
export const pricingDeliveryTypeSchema = z
  .enum(["SEND", "CASH_COLLECTION", "CUSTOMER_RETURN_PICKUP", "EXCHANGE", "SIGN_AND_RETURN"])
  .describe(
    "Delivery type for the estimate: SEND, CASH_COLLECTION, CUSTOMER_RETURN_PICKUP, EXCHANGE or SIGN_AND_RETURN. The pricing endpoint does not accept RETURN or RTO.",
  );

export const trackDeliverySchema = z.object({
  tracking_number: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/u, "Tracking numbers are letters, digits, hyphens or underscores")
    .describe(
      'Bosta tracking number of the delivery to look up, for example "5108002". This is the customer-facing tracking number, not the internal delivery id.',
    ),
});

export const listDeliveriesSchema = z.object({
  type: searchDeliveryTypeSchema.optional(),
  tracking_numbers: z
    .array(z.string().min(1))
    .min(1)
    .max(50)
    .optional()
    .describe(
      "Tracking numbers to search for. The OpenAPI document declares trackingNumbers as an array of strings, so pass a list; at least one filter is required.",
    ),
  mobile_phones: z
    .string()
    .min(1)
    .optional()
    .describe(
      "Customer phone number to search for. The OpenAPI document declares mobilePhones as a single string, so pass one number per call.",
    ),
  business_reference: z
    .string()
    .min(1)
    .optional()
    .describe("Your own order reference (businessReference) to search for."),
  state_codes: z
    .array(z.string().min(1))
    .min(1)
    .max(20)
    .optional()
    .describe(
      'Delivery state codes to filter by, for example ["10","40"]. Codes come from Bosta delivery states, not from this server.',
    ),
});

export const listPickupLocationsSchema = z.object({});

export const calculateDeliveryPricingSchema = z.object({
  drop_off_city: z
    .string()
    .min(1)
    .optional()
    .describe('City the order is delivered to, as a city name such as "Cairo".'),
  pickup_city: z
    .string()
    .min(1)
    .optional()
    .describe('City the order is picked up from, as a city name such as "Cairo".'),
  cod: z
    .number()
    .min(0)
    .optional()
    .describe(
      "Cash-on-delivery amount in EGP, which changes the fee. Use 0 when there is no collection.",
    ),
  type: pricingDeliveryTypeSchema.optional(),
  size: z
    .enum(["Normal", "Light Bulky", "Heavy Bulky"])
    .optional()
    .describe(
      "Shipment size used for the estimate. The pricing endpoint documents Normal, Light Bulky and Heavy Bulky.",
    ),
});

export type TrackDeliveryInput = z.infer<typeof trackDeliverySchema>;
export type ListDeliveriesInput = z.infer<typeof listDeliveriesSchema>;
export type CalculateDeliveryPricingInput = z.infer<typeof calculateDeliveryPricingSchema>;
