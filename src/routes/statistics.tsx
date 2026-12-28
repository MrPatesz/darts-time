import { Select, Stack, Text } from "@mantine/core";
import { defineChart, dot, lineY } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { scaleOrdinal } from "@tanstack/charts/scales/ordinal";
import { scalePoint } from "@tanstack/charts/scales/point";
import { tooltip } from "@tanstack/charts/tooltip";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

import { PageTitle } from "../components/PageTitle";
import { ProfileType } from "../enums/profileType";
import { useHistory } from "../hooks/useHistory";
import { useProfiles } from "../hooks/useProfiles";

export const Route = createFileRoute("/statistics")({
    component: RouteComponent,
});

type DailyStat = {
    date: Date;
    seriesId: string;
    average: number;
    highestScore: number | null;
    highestCheckout: number;
};

const playerColors = [
    "#4c6ef5",
    "#fa5252",
    "#12b886",
    "#f59f00",
    "#be4bdb",
    "#15aabf",
    "#fd7e14",
    "#82c91e",
];

function dateKey(date: Date) {
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, "0");
    const day = `${date.getDate()}`.padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function RouteComponent() {
    const { history } = useHistory();
    const { profiles } = useProfiles();
    const players = profiles.filter((profile) => profile.type === ProfileType.PLAYER);
    const latestPlayerId = useMemo(() => {
        const latestMatch = history.at(-1);
        if (!latestMatch) return undefined;

        const winner = players.find((player) => player.id === latestMatch.winnerId);
        if (winner) return winner.id;

        return latestMatch.profiles
            .map((profile) => profile.id)
            .map((id) => players.find((player) => player.id === id))
            .find((player) => player !== undefined)?.id;
    }, [history, players]);
    const [selectedPlayerId, setSelectedPlayerId] = useState<number | null>(
        latestPlayerId ?? players[0]?.id ?? null,
    );

    useEffect(() => {
        if (
            selectedPlayerId === null ||
            !players.some((player) => player.id === selectedPlayerId)
        ) {
            setSelectedPlayerId(latestPlayerId ?? players[0]?.id ?? null);
        }
    }, [latestPlayerId, players, selectedPlayerId]);

    const selectedSeriesId = selectedPlayerId === null ? null : `player-${selectedPlayerId}`;

    const rows = useMemo(() => {
        const grouped = new Map<
            string,
            {
                date: Date;
                seriesId: string;
                averages: number[];
                highestScores: number[];
                highestCheckouts: number[];
            }
        >();

        history.forEach((item) => {
            const date = new Date(item.date);
            date.setHours(0, 0, 0, 0);

            item.profiles.forEach((profileStats) => {
                const player = players.find((profile) => profile.id === profileStats.id);
                if (!player) return;

                const key = `${player.id}-${dateKey(date)}`;
                const existing = grouped.get(key);
                const group = existing ?? {
                    date,
                    seriesId: `player-${player.id}`,
                    averages: [] as number[],
                    highestScores: [] as number[],
                    highestCheckouts: [] as number[],
                };

                group.averages.push(profileStats.average);

                if (item.game) {
                    const startingScore = item.config?.startscore ?? 501;
                    const handicap =
                        item.config?.profiles.find((configured) => configured.id === player.id)
                            ?.handicap ?? 0;
                    const playerStartingScore = startingScore + handicap;
                    const scores: number[] = [];
                    const checkouts: number[] = [];

                    item.game.sets.forEach((set) => {
                        set.legs.forEach((leg) => {
                            let remaining = playerStartingScore;
                            leg.scores.forEach((entry) => {
                                if (entry.profileId !== player.id) return;
                                remaining -= entry.score;
                                scores.push(entry.score);
                                if (remaining === 0) {
                                    checkouts.push(entry.score);
                                }
                            });
                        });
                    });

                    if (scores.length) {
                        group.highestScores.push(Math.max(...scores));
                    }
                    if (checkouts.length) {
                        group.highestCheckouts.push(Math.max(...checkouts));
                    }
                }

                grouped.set(key, group);
            });
        });

        return [...grouped.values()]
            .map<DailyStat>((group) => ({
                date: group.date,
                seriesId: group.seriesId,
                average: Math.round(
                    group.averages.reduce((sum, value) => sum + value, 0) / group.averages.length,
                ),
                highestScore: group.highestScores.length ? Math.max(...group.highestScores) : null,
                highestCheckout: group.highestCheckouts.length
                    ? Math.max(...group.highestCheckouts)
                    : 0,
            }))
            .sort((left, right) => left.date.getTime() - right.date.getTime());
    }, [history, players]);

    const averageRows = useMemo(
        () => rows.filter((row) => row.seriesId === selectedSeriesId),
        [rows, selectedSeriesId],
    );
    const scoreRows = useMemo(
        () => rows.filter((row) => row.seriesId === selectedSeriesId && row.highestScore !== null),
        [rows, selectedSeriesId],
    );
    const checkoutRows = useMemo(
        () => rows.filter((row) => row.seriesId === selectedSeriesId),
        [rows, selectedSeriesId],
    );

    const definition = useMemo(() => {
        const selectedPlayerIndex = players.findIndex((player) => player.id === selectedPlayerId);
        const selectedColor =
            selectedPlayerIndex >= 0
                ? (playerColors[selectedPlayerIndex % playerColors.length] ?? "#868e96")
                : "#868e96";
        const seriesIds = selectedSeriesId ? [selectedSeriesId] : [];
        const color = scaleOrdinal<string, string>().domain(seriesIds).range([selectedColor]);
        const yScale = scaleLinear().domain([0, 180]);

        return defineChart({
            marks: [
                lineY(averageRows, {
                    x: "date",
                    y: "average",
                    z: "seriesId",
                    color: "seriesId",
                    strokeWidth: 2.5,
                    points: true,
                }),
                dot(scoreRows, {
                    x: "date",
                    y: "highestScore",
                    z: "seriesId",
                    color: "seriesId",
                    r: 5,
                    stroke: "#ffffff",
                    strokeWidth: 1,
                }),
                dot(checkoutRows, {
                    x: "date",
                    y: "highestCheckout",
                    z: "seriesId",
                    color: "seriesId",
                    r: 3,
                    stroke: "#ffffff",
                    strokeWidth: 1,
                }),
            ],
            scales: {
                x: {
                    scale: () => scalePoint<Date>().padding(0.2),
                    axis: {
                        label: "Date",
                        ticks: {
                            format: (value) =>
                                value instanceof Date ? value.toLocaleDateString() : String(value),
                        },
                    },
                },
                y: {
                    scale: yScale,
                    grid: true,
                    axis: {
                        label: "Score",
                    },
                },
            },
            color: { scale: color },
            focus: "nearest",
            maxFocusDistance: 48,
            tooltip: {
                use: tooltip,
                anchor: "point",
                placement: ["top", "right", "bottom", "left"],
                format: (point) => {
                    const row = point.datum;
                    const date =
                        row.date instanceof Date ? row.date.toLocaleDateString() : String(row.date);
                    const values = [`Date: ${date}`, `Average: ${row.average}`];

                    if (row.highestScore !== null) {
                        values.push(`Highest score: ${row.highestScore}`);
                    }
                    values.push(`Highest checkout: ${row.highestCheckout}`);

                    return values.join("\n");
                },
            },
        });
    }, [averageRows, scoreRows, checkoutRows, players, selectedPlayerId, selectedSeriesId]);

    return (
        <Stack h={"100%"}>
            <PageTitle title="Statistics" />
            <Select
                label={"Player"}
                value={selectedPlayerId?.toString() ?? null}
                data={players.map((player) => ({
                    value: player.id.toString(),
                    label: player.name,
                }))}
                onChange={(value) => setSelectedPlayerId(value === null ? null : Number(value))}
                searchable
            />
            {averageRows.length === 0 ? (
                <Text ta={"center"}>No player statistics yet.</Text>
            ) : (
                <Stack flex={1} justify={"center"} style={{ minHeight: 0 }}>
                    <Chart
                        definition={definition}
                        height={420}
                        ariaLabel="Player averages, highest scores, and highest checkouts by date"
                    />
                </Stack>
            )}
        </Stack>
    );
}
