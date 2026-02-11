import { pgTable, text, serial, timestamp, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { users } from "./models/auth";

export * from "./models/auth";

export const models = pgTable("models", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  url: text("url").notNull(),
  category: text("category").notNull().default("student_work"), // 'default', 'student_work', 'site'
  displayWithSite: text("display_with_site").default("false"),
  imageUrl: text("image_url"),
  projectDescription: text("project_description"),
  uploadedBy: varchar("uploaded_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertModelSchema = createInsertSchema(models).omit({ 
  id: true, 
  createdAt: true,
  uploadedBy: true 
}).extend({
  category: z.enum(["default", "student_work", "site"]),
  displayWithSite: z.boolean().optional(),
});

export type Model = typeof models.$inferSelect;
export type InsertModel = z.infer<typeof insertModelSchema>;
