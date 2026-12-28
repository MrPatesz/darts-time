import z from "zod";

export const averageSchema = z.int().min(0).max(180);
