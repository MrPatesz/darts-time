import { integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

import type { ProfileType } from "../enums/profileType";
import type { Config } from "../schemas/config";
import type { HistoryGame, HistoryProfileStat } from "../schemas/history";

export const metaTable = pgTable("_meta", {
    key: text("key").primaryKey(),
    value: text("value").notNull(),
});

export const profilesTable = pgTable("profiles", {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    type: text("type").$type<ProfileType>().notNull(),
    average: integer("average").notNull(),
    checkout: integer("checkout").notNull(),
});

export const matchHistoryTable = pgTable("match_history", {
    id: serial("id").primaryKey(),
    profiles: jsonb("profiles").$type<Array<HistoryProfileStat>>().notNull(),
    winnerId: integer("winner_id").notNull(),
    date: timestamp("date", { mode: "date", withTimezone: true }).notNull(),
    config: jsonb("config").$type<Config>(),
    game: jsonb("game").$type<HistoryGame>(),
});
