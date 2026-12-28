import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";

// Keeping the history with its report lets one conditional UPDATE append the
// event and change status atomically, including on concurrent requests.
export const reports = sqliteTable(
  "reports",
  {
    id: text("id").primaryKey(),
    owner: text("owner").notNull(),
    title: text("title").notNull(),
    place: text("place").notNull(),
    area: text("area").notNull(),
    category: text("category").notNull(),
    priority: text("priority").notNull(),
    details: text("details").notNull(),
    team: text("team").notNull(),
    status: text("status").notNull(),
    photo: text("photo"),
    history: text("history").notNull(),
    created: integer("created").notNull(),
    updated: integer("updated").notNull(),
    revision: integer("revision").notNull().default(1),
  },
  (r) => [
    index("report_owner").on(r.owner, r.updated),
    index("by_updated").on(r.updated),
  ],
);

// One approved WhatsApp sender belongs to one repair queue at a time.
export const staff = sqliteTable("staff", {
  phone: text("phone").primaryKey(),
  name: text("name").notNull(),
  team: text("team").notNull(),
  added: integer("added").notNull(),
});

// Student phone numbers are represented by a keyed tag, not stored verbatim.
export const chatLinks = sqliteTable("chat_links", {
  owner: text("owner").primaryKey(),
  code: text("code").unique(),
  sender: text("sender").unique(),
  expires: integer("expires").notNull(),
});
