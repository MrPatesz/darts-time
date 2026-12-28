import z from "zod";

import { idSchema, type Id } from "./id";

export const getConfigSchema = (minProfiles: 0 | 1) =>
    z.object({
        startscore: z.int().min(101).max(2501),
        enableSets: z.boolean(),
        legsForSet: z.int().min(1).max(30),
        setsToWin: z.int().min(1).max(30),
        profiles: z
            .array(z.object({ id: idSchema, handicap: z.int().min(0).max(1000) }))
            .min(minProfiles)
            .max(4),
    });

export type Config = z.infer<ReturnType<typeof getConfigSchema>>;

export const defaultConfig: Readonly<Config> = {
    startscore: 501,
    enableSets: false,
    legsForSet: 1,
    setsToWin: 1,
    profiles: Array<{
        id: Id;
        handicap: number;
    }>(),
};
