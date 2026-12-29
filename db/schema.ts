import { sqliteTable, text } from "drizzle-orm/sqlite-core";
export const ballots = sqliteTable("ballots", {
  voter: text("voter").primaryKey(),
  ratings: text("ratings").notNull(),
});
const songTable = (name: string) => sqliteTable(name, {
  voter: text("voter").primaryKey(),
  picks: text("picks").notNull(),
});
export const opvotes = songTable("opvotes");
export const edvotes = songTable("edvotes");
