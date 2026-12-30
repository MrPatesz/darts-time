import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import {
    createProfile,
    deleteProfile,
    profilesQueryOptions,
    queryKeys,
    updateProfile,
} from "../db/queries";
import { ProfileType } from "../enums/profileType";
import type { Id } from "../schemas/id";
import type { Profile } from "../schemas/profile";
import { calculateAverage } from "../utils/calculateAverage";
import { useHistory } from "./useHistory";

const emptyProfiles: Array<Profile> = [];

export const useProfiles = () => {
    const queryClient = useQueryClient();
    const profilesQuery = useQuery(profilesQueryOptions);
    const storedProfiles = profilesQuery.data ?? emptyProfiles;
    const { getStats } = useHistory();

    const addMutation = useMutation({
        mutationFn: createProfile,
        onSuccess: (created) => {
            queryClient.setQueryData<Array<Profile>>(queryKeys.profiles, (prev = []) => [
                ...prev,
                created,
            ]);
        },
    });

    const updateMutation = useMutation({
        mutationFn: updateProfile,
        onSuccess: (updated) => {
            if (!updated) {
                return;
            }
            queryClient.setQueryData<Array<Profile>>(queryKeys.profiles, (prev = []) =>
                prev.map((item) => (item.id === updated.id ? updated : item)),
            );
        },
    });

    const removeMutation = useMutation({
        mutationFn: deleteProfile,
        onSuccess: (_data, id) => {
            queryClient.setQueryData<Array<Profile>>(queryKeys.profiles, (prev = []) =>
                prev.filter((item) => item.id !== id),
            );
        },
    });

    const { mutateAsync: addAsync } = addMutation;
    const { mutateAsync: updateAsync } = updateMutation;
    const { mutateAsync: removeAsync } = removeMutation;

    const add = useCallback(
        async (profile: Profile): Promise<Id> => {
            const created = await addAsync(profile);
            return created.id;
        },
        [addAsync],
    );

    const update = useCallback(
        async (profile: Profile): Promise<undefined> => {
            await updateAsync(profile);
            return undefined;
        },
        [updateAsync],
    );

    const remove = useCallback(
        async (id: Id): Promise<void> => {
            await removeAsync(id);
        },
        [removeAsync],
    );

    const profiles = storedProfiles.map((p) => {
        if (p.type === ProfileType.DARTBOT) {
            return p;
        }
        const stats = getStats(p.id);
        return {
            ...p,
            average: calculateAverage(stats.map((s) => s.average)),
            checkout: calculateAverage(stats.map((s) => s.checkout)),
        };
    });

    const getById = (id: Id) => profiles.find((p) => p.id === id);

    return {
        profiles,
        add,
        remove,
        update,
        getById,
        isPending:
            profilesQuery.isPending ||
            addMutation.isPending ||
            updateMutation.isPending ||
            removeMutation.isPending,
        error:
            profilesQuery.error ??
            addMutation.error ??
            updateMutation.error ??
            removeMutation.error,
    };
};
