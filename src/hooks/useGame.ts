import { useCallback } from "react";
import z from "zod";

import { checkoutScoreSchema } from "../schemas/checkoutScore";
import { idSchema } from "../schemas/id";
import { validScoreSchema } from "../schemas/validScore";
import { calculateAverage } from "../utils/calculateAverage";
import { useConfig } from "./useConfig";
import { useProfiles } from "./useProfiles";
import { useValidLocalStorage } from "./useValidLocalStorage";

export const gameSchema = (profileCount: number) =>
    z.object({
        next: z
            .int()
            .nonnegative()
            .max(Math.max(profileCount - 1, 0)),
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

export type StoredGame = z.infer<ReturnType<typeof gameSchema>>;

const defaultGame: Readonly<StoredGame> = {
    next: 0,
    sets: [{ legs: [{ scores: [] }] }],
};

const getProfileScore = (
    scores: StoredGame["sets"][number]["legs"][number]["scores"],
    profileId: number,
) => scores.reduce((total, entry) => total + (entry.profileId === profileId ? entry.score : 0), 0);

const getCheckoutRate = (sets: StoredGame["sets"], profileId: number, startingScore: number) => {
    let attempts = 0;
    let checkouts = 0;

    for (const set of sets) {
        for (const leg of set.legs) {
            let remaining = startingScore;

            for (const entry of leg.scores) {
                if (entry.profileId !== profileId) {
                    continue;
                }

                if (checkoutScoreSchema.safeParse(remaining).success) {
                    attempts += 1;
                    if (entry.score === remaining) {
                        checkouts += 1;
                    }
                }

                remaining -= entry.score;
            }
        }
    }

    return attempts ? Math.round((checkouts / attempts) * 100) : 0;
};

export const useGame = () => {
    const { getById } = useProfiles();
    const [config, setConfig] = useConfig();

    const [game, setGame] = useValidLocalStorage({
        key: "game",
        schema: gameSchema(config.profiles.length),
        defaultValue: defaultGame,
    });
    const [historyRecorded, setHistoryRecorded] = useValidLocalStorage({
        key: "game-history-recorded",
        schema: z.boolean(),
        defaultValue: false,
    });

    const activeSet = game.sets.at(-1);
    const activeLeg = activeSet?.legs.at(-1);

    const getLegWinner = (leg: StoredGame["sets"][number]["legs"][number]) =>
        config.profiles.find(
            (profile) =>
                config.startscore + profile.handicap - getProfileScore(leg.scores, profile.id) ===
                0,
        )?.id;

    const getSetWinner = (set: StoredGame["sets"][number]) => {
        const legWins = new Map<number, number>();

        for (const leg of set.legs) {
            const winnerId = getLegWinner(leg);
            if (winnerId !== undefined) {
                legWins.set(winnerId, (legWins.get(winnerId) ?? 0) + 1);
            }
        }

        return [...legWins].find(([, wins]) => wins >= config.legsForSet)?.[0];
    };

    const effectiveSetsToWin = config.enableSets ? config.setsToWin : 1;

    const winnerId = config.profiles.find(
        (profile) =>
            game.sets.filter((set) => getSetWinner(set) === profile.id).length >=
            effectiveSetsToWin,
    )?.id;

    const profiles = config.profiles.map((configuredProfile, index) => {
        const profile = getById(configuredProfile.id);
        const legScores =
            activeLeg?.scores
                .filter((entry) => entry.profileId === configuredProfile.id)
                .map((entry) => entry.score) ?? [];
        const matchScores = game.sets.flatMap((set) =>
            set.legs.flatMap((leg) =>
                leg.scores
                    .filter((entry) => entry.profileId === configuredProfile.id)
                    .map((entry) => entry.score),
            ),
        );

        return {
            id: configuredProfile.id,
            name: profile?.name,
            type: profile?.type,
            average: profile?.type === "DARTBOT" ? profile.average : 0,
            checkoutPercentage: profile?.type === "DARTBOT" ? profile.checkout : 0,
            isNext: index === game.next,
            remaining:
                config.startscore +
                configuredProfile.handicap -
                legScores.reduce((total, score) => total + score, 0),
            legAverage: calculateAverage(legScores),
            matchAverage: calculateAverage(matchScores),
            checkout: getCheckoutRate(
                game.sets,
                configuredProfile.id,
                config.startscore + configuredProfile.handicap,
            ),
            legs: game.sets.reduce(
                (total, set) =>
                    total +
                    set.legs.filter((leg) => getLegWinner(leg) === configuredProfile.id).length,
                0,
            ),
            sets: game.sets.filter((set) => getSetWinner(set) === configuredProfile.id).length,
        };
    });

    const recordScore = (amount: number) => {
        if (!validScoreSchema.safeParse(amount).success) {
            return;
        }

        setGame((previous) => {
            const configuredProfile = config.profiles[previous.next];
            const lastSet = previous.sets.at(-1);
            const lastLeg = lastSet?.legs.at(-1);
            if (!configuredProfile || !lastSet || !lastLeg) {
                return previous;
            }

            const remaining =
                config.startscore +
                configuredProfile.handicap -
                getProfileScore(lastLeg.scores, configuredProfile.id);
            if (remaining <= 0) {
                return previous;
            }

            const isBust =
                amount > remaining ||
                (amount === remaining && !checkoutScoreSchema.safeParse(amount).success);
            const score = isBust ? 0 : amount;
            const completedLeg = !isBust && score === remaining;
            const updatedLeg = {
                scores: [...lastLeg.scores, { profileId: configuredProfile.id, score }],
            };
            const updatedSet = {
                ...lastSet,
                legs: [...lastSet.legs.slice(0, -1), updatedLeg],
            };
            let sets = [...previous.sets.slice(0, -1), updatedSet];
            let next = (previous.next + 1) % config.profiles.length;

            if (completedLeg) {
                const setWinnerId = getSetWinner(updatedSet);
                if (setWinnerId !== undefined) {
                    const completedSets = sets.filter(
                        (set) => getSetWinner(set) === setWinnerId,
                    ).length;

                    if (completedSets >= effectiveSetsToWin) {
                        next = config.profiles.findIndex((profile) => profile.id === setWinnerId);
                    } else {
                        sets = [...sets, { legs: [{ scores: [] }] }];
                    }
                } else {
                    sets = [
                        ...sets.slice(0, -1),
                        {
                            ...updatedSet,
                            legs: [...updatedSet.legs, { scores: [] }],
                        },
                    ];
                }
            }

            return { ...previous, next, sets };
        });
    };

    const undo = () => {
        if (!window.confirm("Would you like to undo?")) {
            return;
        }

        setGame((previous) => {
            const sets = previous.sets.map((set) => ({
                ...set,
                legs: set.legs.map((leg) => ({ scores: [...leg.scores] })),
            }));

            while (sets.length > 1 && sets.at(-1)!.legs.every((leg) => leg.scores.length === 0)) {
                sets.pop();
            }

            const lastSet = sets.at(-1);
            if (!lastSet) {
                return previous;
            }

            while (lastSet.legs.length > 1 && lastSet.legs.at(-1)!.scores.length === 0) {
                lastSet.legs.pop();
            }

            const lastLeg = lastSet.legs.at(-1);
            const lastEntry = lastLeg?.scores.at(-1);
            if (!lastLeg || !lastEntry) {
                return previous;
            }

            lastLeg.scores.pop();
            const next = config.profiles.findIndex((profile) => profile.id === lastEntry.profileId);

            return {
                ...previous,
                next: next < 0 ? previous.next : next,
                sets,
            };
        });
    };

    const score = (amount: number) => recordScore(amount);
    const remains = (targetRemaining: number) => {
        const currentRemaining = profiles.find((profile) => profile.isNext)?.remaining;
        const scoreAmount = (currentRemaining ?? 0) - targetRemaining;
        if (
            currentRemaining === undefined ||
            !Number.isInteger(targetRemaining) ||
            targetRemaining < 0 ||
            targetRemaining > currentRemaining ||
            !validScoreSchema.safeParse(scoreAmount).success ||
            (targetRemaining === 0 && !checkoutScoreSchema.safeParse(scoreAmount).success)
        ) {
            return false;
        }

        recordScore(scoreAmount);
        return true;
    };

    const stopGame = useCallback(() => {
        setGame(defaultGame);
        setHistoryRecorded(false);
    }, [setGame, setHistoryRecorded]);
    const markHistoryRecorded = useCallback(() => setHistoryRecorded(true), [setHistoryRecorded]);
    const restoreGame = useCallback(
        (storedConfig: typeof config, storedGame: StoredGame) => {
            setConfig(storedConfig);
            setGame(storedGame);
            setHistoryRecorded(true);
        },
        [setConfig, setGame, setHistoryRecorded],
    );

    return {
        config,
        game: { ...game, profiles, winnerId },
        historyRecorded,
        markHistoryRecorded,
        restoreGame,
        undo,
        score,
        remains,
        stopGame,
    };
};
