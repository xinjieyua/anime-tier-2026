import { sqliteTable, text } from "drizzle-orm/sqlite-core";
export const ballots = sqliteTable("ballots", {
  voter: text("voter").primaryKey(),
  ratings: text("ratings").notNull(),
});
