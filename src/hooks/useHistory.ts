import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import {
    createHistoryItem,
    deleteHistoryItem,
    historyQueryOptions,
    queryKeys,
} from "../db/queries";
import type { HistoryItem, HistoryItemInput } from "../schemas/history";
import type { Id } from "../schemas/id";

export type { HistoryItem, HistoryItemInput } from "../schemas/history";

const emptyHistory: Array<HistoryItem> = [];

export const useHistory = () => {
    const queryClient = useQueryClient();
    const historyQuery = useQuery(historyQueryOptions);
    const history = historyQuery.data ?? emptyHistory;

    const addMutation = useMutation({
        mutationFn: createHistoryItem,
        onSuccess: (created) => {
            queryClient.setQueryData<Array<HistoryItem>>(queryKeys.history, (prev = []) => [
                ...prev,
                created,
            ]);
        },
    });

    const removeMutation = useMutation({
        mutationFn: deleteHistoryItem,
        onSuccess: (_data, id) => {
            queryClient.setQueryData<Array<HistoryItem>>(queryKeys.history, (prev = []) =>
                prev.filter((item) => item.id !== id),
            );
        },
    });

    const { mutateAsync: addAsync } = addMutation;
    const { mutateAsync: removeAsync } = removeMutation;

    const add = useCallback(
        async (item: HistoryItemInput): Promise<Id> => {
            const created = await addAsync(item);
            return created.id;
        },
        [addAsync],
    );

    const remove = useCallback(
        async (id: Id): Promise<void> => {
            await removeAsync(id);
        },
        [removeAsync],
    );

    const getById = useCallback((id: Id) => history.find((item) => item.id === id), [history]);

    const getStats = useCallback(
        (id: Id) => {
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
        },
        [history],
    );

    return {
        history,
        add,
        remove,
        getById,
        getStats,
        isPending: historyQuery.isPending || addMutation.isPending || removeMutation.isPending,
        error: historyQuery.error ?? addMutation.error ?? removeMutation.error,
    };
};
