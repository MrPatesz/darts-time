import {
    ActionIcon,
    Chip,
    Group,
    Paper,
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
import { useAppForm } from "../hooks/useAppForm";
import { useGame } from "../hooks/useGame";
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

    useBlocker({
        shouldBlockFn: () => {
            if (game.winnerId !== undefined) {
                return false;
            }

            const result = confirm("Would you like to stop the game?");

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

    const setsFormat = config.setsToWin > 1;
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
            <SimpleGrid cols={Math.max(game.profiles.length, 2)}>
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
                            <Group wrap="wrap" gap={4} justify={"center"}>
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
                                    <ActionIcon type={"button"} onClick={undo} disabled={!canUndo}>
                                        <IconArrowBackUp />
                                    </ActionIcon>
                                </Tooltip>
                            }
                            rightSectionWidth={34}
                            rightSection={
                                <Tooltip label={"Remains"}>
                                    <ActionIcon type={"button"} onClick={recordRemains}>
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
