import z from "zod";

import { averageSchema } from "./average";
import { checkoutSchema } from "./checkout";
import { getConfigSchema } from "./config";
import { idSchema } from "./id";
import { validScoreSchema } from "./validScore";

export const historyProfileStatSchema = z.object({
    id: idSchema,
    average: averageSchema,
    checkout: checkoutSchema,
});

export type HistoryProfileStat = z.infer<typeof historyProfileStatSchema>;

export const historyGameSchema = z.object({
    next: z.int().nonnegative(),
    sets: z
        .array(
            z.object({
                legs: z
                    .array(
                        z.object({
                            scores: z.array(
                                z.object({
                                    profileId: idSchema,
                                    score: validScoreSchema,
                                }),
                            ),
                        }),
                    )
                    .nonempty(),
            }),
        )
        .nonempty(),
});

export type HistoryGame = z.infer<typeof historyGameSchema>;

export const historyItemInputSchema = z.object({
    profiles: z.array(historyProfileStatSchema),
    winnerId: idSchema,
    date: z.coerce.date(),
    config: getConfigSchema(1).optional(),
    game: historyGameSchema.optional(),
});

export type HistoryItemInput = z.infer<typeof historyItemInputSchema>;

export const historyItemSchema = historyItemInputSchema.extend({
    id: idSchema,
});

export type HistoryItem = z.infer<typeof historyItemSchema>;
