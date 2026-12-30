import { queryOptions } from "@tanstack/react-query";
import { asc, eq } from "drizzle-orm";

import { getDatabase } from ".";
import {
    historyItemInputSchema,
    historyItemSchema,
    type HistoryItem,
    type HistoryItemInput,
} from "../schemas/history";
import type { Id } from "../schemas/id";
import { profileSchema, type Profile } from "../schemas/profile";
import { matchHistoryTable, profilesTable } from "./schema";

export const queryKeys = {
    profiles: ["profiles"] as const,
    history: ["history"] as const,
};

const mapHistoryRow = (row: typeof matchHistoryTable.$inferSelect): HistoryItem =>
    historyItemSchema.parse({
        id: row.id,
        profiles: row.profiles,
        winnerId: row.winnerId,
        date: row.date,
        config: row.config ?? undefined,
        game: row.game ?? undefined,
    });

export const profilesQueryOptions = queryOptions({
    queryKey: queryKeys.profiles,
    queryFn: async (): Promise<Array<Profile>> => {
        const db = await getDatabase();
        const rows = await db.select().from(profilesTable).orderBy(asc(profilesTable.id));
        return rows.map((row) => profileSchema.parse(row));
    },
});

export const historyQueryOptions = queryOptions({
    queryKey: queryKeys.history,
    queryFn: async (): Promise<Array<HistoryItem>> => {
        const db = await getDatabase();
        const rows = await db.select().from(matchHistoryTable).orderBy(asc(matchHistoryTable.id));
        return rows.map(mapHistoryRow);
    },
});

export const createProfile = async (profile: Profile): Promise<Profile> => {
    const db = await getDatabase();
    const validated = profileSchema.parse(profile);
    const [inserted] = await db
        .insert(profilesTable)
        .values({
            name: validated.name,
            type: validated.type,
            average: validated.average,
            checkout: validated.checkout,
        })
        .returning();

    if (!inserted) {
        throw new Error("Failed to insert profile.");
    }

    return profileSchema.parse(inserted);
};

export const updateProfile = async (profile: Profile): Promise<Profile | undefined> => {
    const db = await getDatabase();
    const validated = profileSchema.parse(profile);
    const [updated] = await db
        .update(profilesTable)
        .set({
            name: validated.name,
            type: validated.type,
            average: validated.average,
            checkout: validated.checkout,
        })
        .where(eq(profilesTable.id, validated.id))
        .returning();

    return updated ? profileSchema.parse(updated) : undefined;
};

export const deleteProfile = async (id: Id): Promise<void> => {
    const db = await getDatabase();
    await db.delete(profilesTable).where(eq(profilesTable.id, id));
};

export const createHistoryItem = async (item: HistoryItemInput): Promise<HistoryItem> => {
    const db = await getDatabase();
    const validated = historyItemInputSchema.parse(item);
    const [inserted] = await db
        .insert(matchHistoryTable)
        .values({
            profiles: validated.profiles,
            winnerId: validated.winnerId,
            date: validated.date,
            config: validated.config ?? null,
            game: validated.game ?? null,
        })
        .returning();

    if (!inserted) {
        throw new Error("Failed to insert match history.");
    }

    return mapHistoryRow(inserted);
};

export const deleteHistoryItem = async (id: Id): Promise<void> => {
    const db = await getDatabase();
    await db.delete(matchHistoryTable).where(eq(matchHistoryTable.id, id));
};
