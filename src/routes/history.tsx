import { ActionIcon, Stack, Table, Text, Tooltip } from "@mantine/core";
import { IconTrash } from "@tabler/icons-react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { PageTitle } from "../components/PageTitle";
import { useHistory } from "../hooks/useHistory";
import { useProfiles } from "../hooks/useProfiles";

export const Route = createFileRoute("/history")({
    component: RouteComponent,
});

function RouteComponent() {
    const { history, remove, error } = useHistory();
    const { getById } = useProfiles();
    const navigate = useNavigate();

    return (
        <Stack h={"100%"}>
            <PageTitle title="History" />
            {error && (
                <Text c={"var(--mantine-color-error)"} size={"sm"}>
                    {error instanceof Error ? error.message : "Failed to update match history."}
                </Text>
            )}
            {history.length === 0 ? (
                <Text ta={"center"}>No completed games yet.</Text>
            ) : (
                <Table.ScrollContainer
                    flex={1}
                    minWidth={undefined}
                    maxHeight={"100%"}
                    scrollAreaProps={{ scrollbars: "y" }}
                >
                    <Table withTableBorder withColumnBorders>
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th>Date</Table.Th>
                                <Table.Th>Winner</Table.Th>
                                <Table.Th>Players</Table.Th>
                                <Table.Th />
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {[...history].reverse().map((item) => {
                                const winner = getById(item.winnerId);
                                const winnerName = winner?.name ?? "Unknown player";

                                return (
                                    <Table.Tr
                                        key={item.id}
                                        style={{ cursor: "pointer" }}
                                        onClick={() =>
                                            void navigate({
                                                to: "/game-result",
                                                search: { id: item.id },
                                            })
                                        }
                                    >
                                        <Table.Td>{item.date.toLocaleString()}</Table.Td>
                                        <Table.Td>{winnerName}</Table.Td>
                                        <Table.Td>
                                            {item.profiles
                                                .map((profile) => {
                                                    const name =
                                                        getById(profile.id)?.name ??
                                                        `Unknown player (${profile.id})`;
                                                    return `${name}: ${profile.average} avg, ${profile.checkout}% checkout`;
                                                })
                                                .join("; ")}
                                        </Table.Td>
                                        <Table.Td onClick={(event) => event.stopPropagation()}>
                                            <Tooltip label={"Delete"}>
                                                <ActionIcon
                                                    aria-label={"Delete history item"}
                                                    onClick={() => {
                                                        if (
                                                            window.confirm(
                                                                "Would you like to delete this history item?",
                                                            )
                                                        ) {
                                                            void remove(item.id).catch(() => {});
                                                        }
                                                    }}
                                                >
                                                    <IconTrash />
                                                </ActionIcon>
                                            </Tooltip>
                                        </Table.Td>
                                    </Table.Tr>
                                );
                            })}
                        </Table.Tbody>
                    </Table>
                </Table.ScrollContainer>
            )}
        </Stack>
    );
}
