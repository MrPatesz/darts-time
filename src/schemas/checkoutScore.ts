import z from "zod";

export const checkoutScoreSchema = z
    .int()
    .min(2)
    .max(170)
    .refine((v) => ![169, 168, 166, 165, 163, 162, 159].includes(v));
