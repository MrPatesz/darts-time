import {
    ActionIcon,
    Chip,
    Group,
    Paper,
    ScrollArea,
    SimpleGrid,
    Stack,
    Title,
    Tooltip,
    useMantineTheme,
} from "@mantine/core";
import { IconArrowBackUp, IconTransfer } from "@tabler/icons-react";
import { createFileRoute, useBlocker, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import z from "zod";

import { PageTitle } from "../components/PageTitle";
import { ProfileType } from "../enums/profileType";
import { useAppForm } from "../hooks/useAppForm";
import { useGame } from "../hooks/useGame";
import { checkoutScoreSchema } from "../schemas/checkoutScore";
import { validScoreSchema } from "../schemas/validScore";

export const Route = createFileRoute("/game")({
    component: RouteComponent,
});

function RouteComponent() {
    const theme = useMantineTheme();
    const navigate = useNavigate();

    useEffect(() => {
        let wakeLockRequest: Promise<WakeLockSentinel> | undefined;

        try {
            wakeLockRequest = navigator.wakeLock.request("screen");
            // @ts-expect-error
            navigator.virtualKeyboard.overlaysContent = true;
        } catch {
            // Wake Lock and Virtual Keyboard APIs are not available in every browser.
        }

        return () => {
            if (wakeLockRequest) {
                void wakeLockRequest
                    .then((lock) => lock.release())
                    .catch(() => {
                        // The wake lock was not acquired or has already been released.
                    });
            }

            try {
                // @ts-expect-error
                navigator.virtualKeyboard.overlaysContent = false;
            } catch {
                // Virtual Keyboard API is not available in every browser.
            }
        };
    }, []);

    const { game, config, undo, score, remains, stopGame } = useGame();
    const nextProfile = game.profiles.find((profile) => profile.isNext);
    const nextIsBot = nextProfile?.type === ProfileType.DARTBOT;

    useEffect(() => {
        if (!nextIsBot || game.winnerId !== undefined) {
            return;
        }

        const timeout = setTimeout(() => {
            const average = nextProfile?.average ?? 0;
            const remaining = nextProfile?.remaining ?? 0;
            let dartbotScore =
                average === 0
                    ? 0
                    : Math.min(180, Math.floor((Math.random() * 180) / (90 / average)));

            while (!validScoreSchema.safeParse(dartbotScore).success && dartbotScore > 0) {
                dartbotScore -= 1;
            }

            const isCheckoutAttempt = checkoutScoreSchema.safeParse(remaining).success;
            if (isCheckoutAttempt) {
                const missedCheckouts = (() => {
                    const activeLeg = game.sets.at(-1)?.legs.at(-1);
                    const configuredProfile = config.profiles.find(
                        (profile) => profile.id === nextProfile?.id,
                    );
                    if (!activeLeg || !configuredProfile || !nextProfile) {
                        return 0;
                    }

                    let checkoutRemaining = config.startscore + configuredProfile.handicap;
                    let misses = 0;
                    for (const entry of activeLeg.scores) {
                        if (entry.profileId !== nextProfile.id) {
                            continue;
                        }

                        if (
                            checkoutScoreSchema.safeParse(checkoutRemaining).success &&
                            entry.score !== checkoutRemaining
                        ) {
                            misses += 1;
                        }
                        checkoutRemaining -= entry.score;
                    }
                    return misses;
                })();

                const checkoutPercentage = (nextProfile?.checkoutPercentage ?? 0) / 100;
                const checkoutProbability =
                    checkoutPercentage / (1 - checkoutPercentage) ** missedCheckouts;

                if (Math.random() < Math.min(checkoutProbability, 1)) {
                    dartbotScore = remaining;
                } else if (dartbotScore >= remaining) {
                    dartbotScore = Math.floor(remaining / 3);
                }
            }

            score(dartbotScore);
        }, 3000);

        return () => clearTimeout(timeout);
    }, [config, game.sets, game.winnerId, nextIsBot, nextProfile, score]);

    useBlocker({
        shouldBlockFn: () => {
            if (game.winnerId !== undefined) {
                return false;
            }

            const result = window.confirm("Would you like to stop the game?");

            if (result) {
                stopGame();
            }

            return !result;
        },
    });

    useEffect(() => {
        if (game.winnerId !== undefined) {
            void navigate({ to: "/game-result", replace: true });
        }
    }, [game.winnerId, navigate]);

    const form = useAppForm({
        defaultValues: { amount: 0 },
        validators: {
            onSubmit: z.object({
                amount: validScoreSchema.refine(
                    (v) => (game.profiles.find((p) => p.isNext)?.remaining ?? 0) >= v,
                    { error: "Score exceeds remaining score" },
                ),
            }),
        },
        onSubmit: ({ value }) => {
            score(value.amount);
            form.reset();
        },
    });

    const setsFormat = config.enableSets;
    const canUndo = game.sets.some((set) => set.legs.some((leg) => leg.scores.length > 0));

    const recordRemains = () => {
        if (remains(form.getFieldValue("amount"))) {
            form.reset();
        } else {
            form.setErrorMap({
                onChange: {
                    fields: {
                        amount: "Remaining score cannot be achieved with a valid score",
                    },
                },
            });
        }
    };

    return (
        <Stack>
            <PageTitle
                title={`First to ${setsFormat ? `${config.setsToWin} sets (${config.legsForSet} legs)` : `${config.legsForSet} legs`}`}
            />
            <SimpleGrid cols={Math.min(game.profiles.length, 2)}>
                {game.profiles.map((p) => (
                    <Paper key={p.id} bg={p.isNext ? theme.primaryColor : undefined}>
                        <Stack align={"center"} gap={0}>
                            <Group>
                                <Title order={4}>{p.name}</Title>
                                <Tooltip
                                    label={setsFormat ? "Won Sets (Legs)" : "Won Legs"}
                                    refProp={"rootRef"}
                                >
                                    <Chip>{setsFormat ? `${p.sets} (${p.legs})` : p.legs}</Chip>
                                </Tooltip>
                            </Group>
                            <Title fz={48}>{p.remaining}</Title>
                            <ScrollArea w={"calc(100% + 20px)"} type={"never"}>
                                <Group
                                    gap={4}
                                    wrap={"nowrap"}
                                    w={"max-content"}
                                    miw={"100%"}
                                    justify={"center"}
                                >
                                    <Tooltip refProp={"rootRef"} label={"Match Average"}>
                                        <Chip>ma: {p.matchAverage}</Chip>
                                    </Tooltip>
                                    <Tooltip refProp={"rootRef"} label={"Leg Average"}>
                                        <Chip>la: {p.legAverage}</Chip>
                                    </Tooltip>
                                    <Tooltip refProp={"rootRef"} label={"Checkout"}>
                                        <Chip>c: {p.checkout}%</Chip>
                                    </Tooltip>
                                </Group>
                            </ScrollArea>
                        </Stack>
                    </Paper>
                ))}
            </SimpleGrid>
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    void form.handleSubmit();
                }}
            >
                <form.AppField name={"amount"}>
                    {(field) => (
                        <field.NumberField
                            hideControls
                            placeholder="Score"
                            min={0}
                            max={180}
                            leftSection={
                                <Tooltip label={"Undo"}>
                                    <ActionIcon
                                        type={"button"}
                                        onClick={undo}
                                        disabled={!canUndo || nextIsBot}
                                    >
                                        <IconArrowBackUp />
                                    </ActionIcon>
                                </Tooltip>
                            }
                            rightSectionWidth={34}
                            rightSection={
                                <Tooltip label={"Remains"}>
                                    <ActionIcon
                                        type={"button"}
                                        onClick={recordRemains}
                                        disabled={nextIsBot}
                                    >
                                        <IconTransfer />
                                    </ActionIcon>
                                </Tooltip>
                            }
                        />
                    )}
                </form.AppField>
            </form>
            {/* TODO score history */}
        </Stack>
    );
}
