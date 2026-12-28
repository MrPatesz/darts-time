import z from "zod";

import { ProfileType } from "../enums/profileType";
import type { Id } from "../schemas/id";
import { profileSchema, type Profile } from "../schemas/profile";
import { calculateAverage } from "../utils/calculateAverage";
import { defaultBots } from "../utils/defaultBots";
import { useHistory } from "./useHistory";
import { useValidLocalStorage } from "./useValidLocalStorage";

export const useProfiles = () => {
    const [_profiles, setProfiles] = useValidLocalStorage({
        key: "profiles",
        schema: z.array(profileSchema),
        defaultValue: defaultBots,
    });

    const { getStats } = useHistory();

    const profiles = _profiles.map((p) => {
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

    const add = (profile: Profile) => {
        const maxId = Math.max(...profiles.map((p) => p.id));
        const newId = maxId + 1;
        setProfiles((prev) => [...prev, { ...profile, id: newId }]);
        return newId;
    };

    const remove = (id: Id) =>
        setProfiles((prev) => {
            const index = prev.findIndex((p) => p.id === id);
            return prev.toSpliced(index, 1);
        });

    const update = (profile: Profile): undefined => {
        setProfiles((prev) => {
            const index = prev.findIndex((p) => p.id === profile.id);

            return prev.toSpliced(index, 1, profile);
        });
    };

    const getById = (id: Id) => profiles.find((p) => p.id === id);

    return { profiles, add, remove, update, getById };
};
