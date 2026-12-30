import { Button, Chip, Group, Paper, Stack, Text, Title } from "@mantine/core";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import z from "zod";

import { PageTitle } from "../components/PageTitle";
import { useGame } from "../hooks/useGame";
import { useHistory } from "../hooks/useHistory";

export const Route = createFileRoute("/game-result")({
    component: RouteComponent,
    validateSearch: z.object({
        id: z.coerce.number().int().nonnegative().optional(),
    }),
});

function RouteComponent() {
    const { id } = Route.useSearch();
    const navigate = useNavigate();
    const { config, game, historyRecorded, markHistoryRecorded, restoreGame, stopGame } = useGame();
    const { getById: getHistoryById, add: addHistory, error: historyError } = useHistory();
    const historyRecordingStarted = useRef(false);
    const historyRestoreStarted = useRef(false);
    const winner = game.profiles.find((profile) => profile.id === game.winnerId);
    const setsFormat = config.enableSets;
    const gameInProgress = game.sets.some((set) => set.legs.some((leg) => leg.scores.length > 0));

    useEffect(() => {
        if (id !== undefined && !historyRestoreStarted.current) {
            historyRestoreStarted.current = true;
            const item = getHistoryById(id);
            if (item?.config && item.game) {
                restoreGame(item.config, item.game);
            } else {
                void navigate({ to: "/play", replace: true });
            }
        }
    }, [getHistoryById, id, navigate, restoreGame]);

    useEffect(() => {
        if (
            id === undefined &&
            winner &&
            game.winnerId !== undefined &&
            !historyRecorded &&
            !historyRecordingStarted.current
        ) {
            historyRecordingStarted.current = true;
            void addHistory({
                profiles: game.profiles.map((profile) => ({
                    id: profile.id,
                    average: profile.matchAverage,
                    checkout: profile.checkout,
                })),
                winnerId: game.winnerId,
                date: new Date(),
                config,
                game: {
                    next: game.next,
                    sets: game.sets,
                },
            })
                .then((historyId) => {
                    historyRestoreStarted.current = true;
                    markHistoryRecorded();
                    void navigate({
                        to: "/game-result",
                        search: { id: historyId },
                        replace: true,
                    });
                })
                .catch(() => {
                    historyRecordingStarted.current = false;
                });
        }
    }, [
        addHistory,
        game.profiles,
        game.winnerId,
        historyRecorded,
        id,
        config,
        game,
        markHistoryRecorded,
        navigate,
        winner,
    ]);

    useEffect(() => {
        if (id === undefined && !winner) {
            void navigate({
                to: gameInProgress ? "/game" : "/play",
                replace: true,
            });
        }
    }, [gameInProgress, id, navigate, winner]);

    const playAgain = () => {
        stopGame();
        void navigate({ to: "/play" });
    };

    return (
        <Stack h={"100%"}>
            <PageTitle
                title={winner ? "Game Results" : "Game Details"}
                backTo={id !== undefined ? "/history" : "/"}
            />
            {historyError && (
                <Text c={"var(--mantine-color-error)"} size={"sm"}>
                    {historyError instanceof Error
                        ? historyError.message
                        : "Failed to save match history."}
                </Text>
            )}
            {winner ? (
                <Stack flex={1} style={{ overflow: "auto" }}>
                    <Paper>
                        <Stack align={"center"}>
                            <Text>Winner</Text>
                            <Title>{winner.name}</Title>
                            <Text>
                                First to{" "}
                                {setsFormat
                                    ? `${config.setsToWin} sets (${config.legsForSet} legs)`
                                    : `${config.legsForSet} legs`}
                            </Text>
                        </Stack>
                    </Paper>
                    <Title order={3}>Players</Title>
                    {game.profiles.map((profile) => (
                        <Paper key={profile.id}>
                            <Group justify={"space-between"}>
                                <Title order={4}>{profile.name}</Title>
                                <Group wrap={"wrap"} gap={4}>
                                    <Chip>
                                        {setsFormat
                                            ? `${profile.sets} sets · ${profile.legs} legs`
                                            : `${profile.legs} legs`}
                                    </Chip>
                                    <Chip>Match average: {profile.matchAverage}</Chip>
                                    <Chip>Checkout: {profile.checkout}%</Chip>
                                </Group>
                            </Group>
                        </Paper>
                    ))}
                    <Title order={3}>Legs</Title>
                    {game.sets.map((set, setIndex) => (
                        <Paper key={setIndex}>
                            <Stack>
                                <Title order={4}>
                                    {setsFormat ? `Set ${setIndex + 1}` : "Game"}
                                </Title>
                                {set.legs.map((leg, legIndex) => {
                                    const legWinner = game.profiles.find(
                                        (profile) =>
                                            config.startscore +
                                                (config.profiles.find(
                                                    (configured) => configured.id === profile.id,
                                                )?.handicap ?? 0) -
                                                leg.scores
                                                    .filter(
                                                        (entry) => entry.profileId === profile.id,
                                                    )
                                                    .reduce(
                                                        (total, entry) => total + entry.score,
                                                        0,
                                                    ) ===
                                            0,
                                    );

                                    return (
                                        <Stack key={legIndex} gap={4}>
                                            <Text>
                                                Leg {legIndex + 1}
                                                {legWinner ? ` · ${legWinner.name} won` : ""}
                                            </Text>
                                            <Group wrap={"wrap"} gap={4}>
                                                {leg.scores.map((entry, scoreIndex) => (
                                                    <Chip key={scoreIndex}>
                                                        {game.profiles.find(
                                                            (profile) =>
                                                                profile.id === entry.profileId,
                                                        )?.name ?? "Unknown"}{" "}
                                                        {entry.score}
                                                    </Chip>
                                                ))}
                                            </Group>
                                        </Stack>
                                    );
                                })}
                            </Stack>
                        </Paper>
                    ))}
                </Stack>
            ) : (
                <Stack flex={1} justify={"center"} align={"center"}>
                    <Text>No completed game to show.</Text>
                    <Link to={"/game"}>
                        <Button>Return to game</Button>
                    </Link>
                </Stack>
            )}
            {winner && <Button onClick={playAgain}>Play again</Button>}
        </Stack>
    );
}
