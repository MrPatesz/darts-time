import { ActionIcon, Button, Group, Modal, Stack, Table, Text, Tooltip } from "@mantine/core";
import { IconTrash } from "@tabler/icons-react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { PageTitle } from "../components/PageTitle";
import { useHistory } from "../hooks/useHistory";
import { useProfiles } from "../hooks/useProfiles";

export const Route = createFileRoute("/history")({
    component: RouteComponent,
});

function RouteComponent() {
    const { history, remove } = useHistory();
    const { getById } = useProfiles();
    const [deleteIndex, setDeleteIndex] = useState<number | null>(null);
    const navigate = useNavigate();

    return (
        <Stack h={"100%"}>
            <PageTitle title="History" />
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
                            {[...history].reverse().map((item, reverseIndex) => {
                                const index = history.length - 1 - reverseIndex;
                                const winner = getById(item.winnerId);
                                const winnerName = winner?.name ?? "Unknown player";

                                return (
                                    <Table.Tr
                                        key={`${item.date.toISOString()}-${index}`}
                                        style={{ cursor: "pointer" }}
                                        onClick={() =>
                                            void navigate({
                                                to: "/game-result",
                                                search: { id: index },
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
                                                    onClick={() => setDeleteIndex(index)}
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
            <Modal
                opened={deleteIndex !== null}
                onClose={() => setDeleteIndex(null)}
                title={"Delete history item?"}
            >
                <Stack>
                    <Text>This completed game will be removed from history.</Text>
                    <Group justify={"flex-end"}>
                        <Button variant={"default"} onClick={() => setDeleteIndex(null)}>
                            Cancel
                        </Button>
                        <Button
                            color={"red"}
                            onClick={() => {
                                if (deleteIndex !== null) {
                                    remove(deleteIndex);
                                    setDeleteIndex(null);
                                }
                            }}
                        >
                            Delete
                        </Button>
                    </Group>
                </Stack>
            </Modal>
        </Stack>
    );
}
