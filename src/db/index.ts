import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";

import { defaultBots } from "../utils/defaultBots";
import * as schema from "./schema";

export type AppDatabase = PgliteDatabase<typeof schema> & {
    $client: PGlite;
};

const DB_DATA_DIR = "idb://darts-time";
const SEEDED_DEFAULT_BOTS_KEY = "seeded_default_bots";

const initializeSchema = async (client: PGlite) => {
    await client.exec(`
        CREATE TABLE IF NOT EXISTS "_meta" (
            "key" text PRIMARY KEY NOT NULL,
            "value" text NOT NULL
        );

        CREATE TABLE IF NOT EXISTS "profiles" (
            "id" serial PRIMARY KEY NOT NULL,
            "name" text NOT NULL,
            "type" text NOT NULL,
            "average" integer NOT NULL,
            "checkout" integer NOT NULL
        );

        CREATE TABLE IF NOT EXISTS "match_history" (
            "id" serial PRIMARY KEY NOT NULL,
            "profiles" jsonb NOT NULL,
            "winner_id" integer NOT NULL,
            "date" timestamp with time zone NOT NULL,
            "config" jsonb,
            "game" jsonb
        );
    `);
};

const seedDefaultBots = async (db: AppDatabase) => {
    const seeded = await db
        .select()
        .from(schema.metaTable)
        .where(eq(schema.metaTable.key, SEEDED_DEFAULT_BOTS_KEY))
        .limit(1);

    if (seeded.length > 0) {
        return;
    }

    const existingProfiles = await db
        .select({ id: schema.profilesTable.id })
        .from(schema.profilesTable)
        .limit(1);

    if (existingProfiles.length === 0) {
        await db.insert(schema.profilesTable).values(defaultBots).onConflictDoNothing();
        await db.$client.exec(
            `SELECT setval(pg_get_serial_sequence('profiles', 'id'), COALESCE((SELECT MAX(id) FROM profiles), 1), true);`,
        );
    }

    await db
        .insert(schema.metaTable)
        .values({ key: SEEDED_DEFAULT_BOTS_KEY, value: "true" })
        .onConflictDoNothing();
};

let dbPromise: Promise<AppDatabase> | undefined;

export const getDatabase = (): Promise<AppDatabase> => {
    if (!dbPromise) {
        dbPromise = (async () => {
            const client = new PGlite(DB_DATA_DIR);
            await client.waitReady;
            await initializeSchema(client);
            const db = drizzle(client, { schema });
            await seedDefaultBots(db);
            return db;
        })().catch((error) => {
            dbPromise = undefined;
            throw error;
        });
    }

    return dbPromise;
};
