import z from "zod";

export const checkoutSchema = z.int().min(0).max(100);
