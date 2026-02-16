import { db } from "./db";
import { models, studentWorkContent, allowedUsers, users, type InsertModel, type Model, type InsertStudentWorkContent, type StudentWorkContent, type AllowedUser, type User } from "@shared/schema";
import { eq } from "drizzle-orm";

export interface IStorage {
  getModels(): Promise<Model[]>;
  getModel(id: number): Promise<Model | undefined>;
  createModel(model: InsertModel & { uploadedBy?: string }): Promise<Model>;
  updateModel(id: number, data: Partial<InsertModel>): Promise<Model | undefined>;
  deleteModel(id: number): Promise<void>;
  getStudentWorkContent(modelId: number): Promise<StudentWorkContent | undefined>;
  upsertStudentWorkContent(modelId: number, data: Partial<InsertStudentWorkContent> & { updatedBy?: string }): Promise<StudentWorkContent>;
  getAllowedUsers(): Promise<AllowedUser[]>;
  addAllowedUser(email: string, addedBy?: string): Promise<AllowedUser>;
  removeAllowedUser(id: number): Promise<void>;
  isEmailAllowed(email: string): Promise<boolean>;
  getUsers(): Promise<User[]>;
  deleteUser(id: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getModels(): Promise<Model[]> {
    return await db.select().from(models);
  }

  async getModel(id: number): Promise<Model | undefined> {
    const [model] = await db.select().from(models).where(eq(models.id, id));
    return model;
  }

  async createModel(insertModel: InsertModel & { uploadedBy?: string }): Promise<Model> {
    const [model] = await db
      .insert(models)
      .values(insertModel)
      .returning();
    return model;
  }

  async updateModel(id: number, data: Partial<InsertModel>): Promise<Model | undefined> {
    const [model] = await db
      .update(models)
      .set(data)
      .where(eq(models.id, id))
      .returning();
    return model;
  }

  async deleteModel(id: number): Promise<void> {
    await db.delete(studentWorkContent).where(eq(studentWorkContent.modelId, id));
    await db.delete(models).where(eq(models.id, id));
  }

  async getStudentWorkContent(modelId: number): Promise<StudentWorkContent | undefined> {
    const [content] = await db.select().from(studentWorkContent).where(eq(studentWorkContent.modelId, modelId));
    return content;
  }

  async upsertStudentWorkContent(modelId: number, data: Partial<InsertStudentWorkContent> & { updatedBy?: string }): Promise<StudentWorkContent> {
    const existing = await this.getStudentWorkContent(modelId);
    if (existing) {
      const [updated] = await db
        .update(studentWorkContent)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(studentWorkContent.modelId, modelId))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(studentWorkContent)
        .values({ modelId, ...data })
        .returning();
      return created;
    }
  }
  async getAllowedUsers(): Promise<AllowedUser[]> {
    return await db.select().from(allowedUsers);
  }

  async addAllowedUser(email: string, addedBy?: string): Promise<AllowedUser> {
    const [user] = await db
      .insert(allowedUsers)
      .values({ email: email.toLowerCase(), addedBy })
      .returning();
    return user;
  }

  async removeAllowedUser(id: number): Promise<void> {
    await db.delete(allowedUsers).where(eq(allowedUsers.id, id));
  }

  async isEmailAllowed(email: string): Promise<boolean> {
    const all = await db.select().from(allowedUsers);
    if (all.length === 0) return true;
    return all.some(u => u.email.toLowerCase() === email.toLowerCase());
  }

  async getUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  async deleteUser(id: string): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }
}

export const storage = new DatabaseStorage();
