import z from "zod";

export const validScoreSchema = z
    .int()
    .min(0)
    .max(180)
    .refine((v) => ![179, 178, 176, 175, 173, 172, 169, 166, 163].includes(v));
