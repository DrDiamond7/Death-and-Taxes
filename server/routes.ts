import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  await setupAuth(app);
  registerAuthRoutes(app);
  registerObjectStorageRoutes(app);

  app.get(api.models.list.path, async (req, res) => {
    const models = await storage.getModels();
    res.json(models);
  });

  app.get("/api/models/:id", async (req, res) => {
    const model = await storage.getModel(Number(req.params.id));
    if (!model) {
      return res.status(404).json({ message: 'Model not found' });
    }
    res.json(model);
  });

  app.post(api.models.create.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.models.create.input.parse(req.body);
      const user = req.user as any;
      
      const model = await storage.createModel({
        ...input,
        uploadedBy: user.claims.sub,
      });
      res.status(201).json(model);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.patch("/api/models/:id", isAuthenticated, async (req, res) => {
    try {
      const data = api.models.update.input.parse(req.body);
      const model = await storage.updateModel(Number(req.params.id), data);
      if (!model) {
        return res.status(404).json({ message: 'Model not found' });
      }
      res.json(model);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.delete("/api/models/:id", isAuthenticated, async (req, res) => {
    await storage.deleteModel(Number(req.params.id));
    res.status(204).send();
  });

  app.get("/api/student-work/:modelId", async (req, res) => {
    const content = await storage.getStudentWorkContent(Number(req.params.modelId));
    if (!content) {
      return res.status(404).json({ message: 'No student work content found' });
    }
    res.json(content);
  });

  app.put("/api/student-work/:modelId", isAuthenticated, async (req, res) => {
    try {
      const input = api.studentWork.upsert.input.parse(req.body);
      const user = req.user as any;
      const content = await storage.upsertStudentWorkContent(
        Number(req.params.modelId),
        { ...input, updatedBy: user.claims.sub }
      );
      res.json(content);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.get("/api/allowed-users", isAuthenticated, async (req, res) => {
    const allowedUsers = await storage.getAllowedUsers();
    res.json(allowedUsers);
  });

  app.post("/api/allowed-users", isAuthenticated, async (req, res) => {
    try {
      const { email } = req.body;
      if (!email || typeof email !== "string") {
        return res.status(400).json({ message: "Email is required" });
      }
      const user = req.user as any;
      const allowedUser = await storage.addAllowedUser(email, user.claims.sub);
      res.status(201).json(allowedUser);
    } catch (err: any) {
      if (err?.code === "23505") {
        return res.status(409).json({ message: "Email already in whitelist" });
      }
      throw err;
    }
  });

  app.delete("/api/allowed-users/:id", isAuthenticated, async (req, res) => {
    await storage.removeAllowedUser(Number(req.params.id));
    res.status(204).send();
  });

  app.get("/api/users", isAuthenticated, async (req, res) => {
    const users = await storage.getUsers();
    res.json(users);
  });

  app.delete("/api/users/:id", isAuthenticated, async (req, res) => {
    const currentUser = req.user as any;
    if (currentUser.claims.sub === String(req.params.id)) {
      return res.status(400).json({ message: "Cannot delete your own account" });
    }
    await storage.deleteUser(String(req.params.id));
    res.status(204).send();
  });

  const existingModels = await storage.getModels();
  if (existingModels.length === 0) {
    await storage.createModel({
      name: "Default Cube",
      description: "A simple test cube from Khronos Group.",
      url: "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/Box/glTF-Binary/Box.glb",
      category: "default_model",
    });
    console.log("Seeded default model");
  }

  return httpServer;
}
