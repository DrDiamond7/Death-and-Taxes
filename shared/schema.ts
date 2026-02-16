import { pgTable, text, serial, timestamp, varchar, integer, doublePrecision, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { users } from "./models/auth";

export * from "./models/auth";

export const modelCategoryEnum = z.enum(["standard", "default_model", "site", "display_within_site"]);
export type ModelCategory = z.infer<typeof modelCategoryEnum>;

export const models = pgTable("models", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  url: text("url").notNull(),
  category: text("category").default("standard").notNull(),
  uploadedBy: varchar("uploaded_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  cameraPosX: doublePrecision("camera_pos_x"),
  cameraPosY: doublePrecision("camera_pos_y"),
  cameraPosZ: doublePrecision("camera_pos_z"),
  cameraTargetX: doublePrecision("camera_target_x"),
  cameraTargetY: doublePrecision("camera_target_y"),
  cameraTargetZ: doublePrecision("camera_target_z"),
});

export const insertModelSchema = createInsertSchema(models).omit({ 
  id: true, 
  createdAt: true,
  uploadedBy: true 
});

export type Model = typeof models.$inferSelect;
export type InsertModel = z.infer<typeof insertModelSchema>;

export const studentWorkContent = pgTable("student_work_content", {
  id: serial("id").primaryKey(),
  modelId: integer("model_id").references(() => models.id).notNull().unique(),
  description: text("description"),
  imageUrl: text("image_url"),
  updatedBy: varchar("updated_by").references(() => users.id),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertStudentWorkContentSchema = createInsertSchema(studentWorkContent).omit({
  id: true,
  updatedAt: true,
  updatedBy: true,
});

export type StudentWorkContent = typeof studentWorkContent.$inferSelect;
export type InsertStudentWorkContent = z.infer<typeof insertStudentWorkContentSchema>;

export const allowedUsers = pgTable("allowed_users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  addedBy: varchar("added_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAllowedUserSchema = createInsertSchema(allowedUsers).omit({
  id: true,
  createdAt: true,
  addedBy: true,
});

export type AllowedUser = typeof allowedUsers.$inferSelect;
export type InsertAllowedUser = z.infer<typeof insertAllowedUserSchema>;
