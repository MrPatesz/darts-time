import { useCallback } from "react";
import z from "zod";

import { averageSchema } from "../schemas/average";
import { checkoutSchema } from "../schemas/checkout";
import { getConfigSchema } from "../schemas/config";
import { idSchema, type Id } from "../schemas/id";
import { validScoreSchema } from "../schemas/validScore";
import { useValidLocalStorage } from "./useValidLocalStorage";

const historyItemSchema = z.object({
    profiles: z.array(
        z.object({
            id: idSchema,
            average: averageSchema,
            checkout: checkoutSchema,
        }),
    ),
    winnerId: idSchema,
    date: z.coerce.date(),
    config: getConfigSchema(1).optional(),
    game: z
        .object({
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
        })
        .optional(),
});

export type HistoryItem = z.infer<typeof historyItemSchema>;

export const useHistory = () => {
    const [history, setHistory] = useValidLocalStorage({
        key: "history",
        schema: z.array(historyItemSchema),
        defaultValue: [],
    });

    const add = useCallback(
        (item: HistoryItem) => {
            const id = history.length;
            setHistory((prev) => [...prev, item]);
            return id;
        },
        [history.length, setHistory],
    );

    const remove = useCallback(
        (index: number) => setHistory((prev) => prev.toSpliced(index, 1)),
        [setHistory],
    );

    const getStats = (id: Id) => {
        return history
            .map((item) => {
                const player = item.profiles.find((p) => p.id === id);
                return (
                    player && {
                        average: player.average,
                        checkout: player.checkout,
                        won: item.winnerId === id,
                        date: item.date,
                    }
                );
            })
            .filter(Boolean);
    };

    return { history, add, remove, getStats };
};
