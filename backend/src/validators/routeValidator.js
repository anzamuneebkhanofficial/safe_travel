import { z } from 'zod';

const pointSchema = z.union([
  z.object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  }),
  z.object({
    placeId: z.string().min(1).max(300),
  }),
]);

const stopSchema = z.object({
  point: pointSchema,
  stayMin: z.number().int().min(0).max(1440).default(0),
  preferredArrival: z.string().datetime().optional(),
  optional: z.boolean().default(false),
});

export const routesRequestSchema = z.object({
  origin: pointSchema,
  destination: pointSchema,
  stops: z.array(stopSchema).max(10).default([]),
  vehicle: z.enum(['car', 'motorcycle', 'walking']).default('car'),
  departureTime: z.string().default('now'),
  mode: z.enum(['fastest', 'shortest', 'safest', 'balanced']).default('balanced'),
  avoid: z
    .object({
      tolls: z.boolean().default(false),
      highways: z.boolean().default(false),
      ferries: z.boolean().default(true),
    })
    .default({}),
  consider: z
    .object({
      fog: z.boolean().default(true),
      rain: z.boolean().default(true),
      snow: z.boolean().default(true),
      heat: z.boolean().default(true),
      wind: z.boolean().default(true),
      smog: z.boolean().default(true),
      night: z.boolean().default(true),
      advisories: z.boolean().default(true),
      reports: z.boolean().default(true),
    })
    .default({}),
});

export const conditionsRequestSchema = z.object({
  points: z
    .array(
      z.object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        etaIso: z.string().datetime().optional(),
      })
    )
    .min(1)
    .max(12),
});
