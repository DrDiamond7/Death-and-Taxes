# Overview

"Death and Taxes" is a 3D architectural model viewer web application for the Memorial Drive Greenway project. Users can browse and interact with 3D models (GLB/GLTF format) in a full-screen Three.js viewer. The app features a minimalist navigation menu, dynamic student work pages per model, and an admin dashboard for authenticated users to upload and manage models.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend
- **Framework**: React 18 with TypeScript, bundled by Vite
- **Routing**: Wouter with pages: Home (`/`), About (`/about`), Student Work (`/student-work/:modelId`), Admin (`/admin`)
- **State Management**: TanStack React Query for server state (fetching, caching, mutations)
- **UI Components**: shadcn/ui (new-york style) built on Radix UI primitives, styled with Tailwind CSS
- **3D Rendering**: @react-three/fiber and @react-three/drei for rendering GLB/GLTF models in a full-screen canvas with auto-scaling and architectural orbit controls
- **File Uploads**: Uppy with AWS S3 plugin for presigned URL uploads to Replit Object Storage
- **Design System**: Minimalist/brutalist theme — black and white, sharp corners (`--radius: 0px`), Inter font family
- **Path Aliases**: `@/` maps to `client/src/`, `@shared/` maps to `shared/`

## Backend
- **Framework**: Express.js running on Node with TypeScript (via tsx)
- **Server Entry**: `server/index.ts` creates an HTTP server, registers routes, and serves static files in production or uses Vite dev server middleware in development
- **API Design**: REST API with routes defined in `shared/routes.ts` using Zod schemas for input validation and response typing. All API endpoints are under `/api/`

## Database
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Connection**: `node-postgres` (pg) Pool, configured via `DATABASE_URL` environment variable
- **Schema Location**: `shared/schema.ts` (main) and `shared/models/auth.ts` (auth tables)
- **Schema Push**: `npm run db:push` uses `drizzle-kit push` to sync schema to database
- **Tables**:
  - `users` — stores user profiles (id, email, name, profile image, timestamps). Required for Replit Auth.
  - `sessions` — stores express sessions for auth persistence. Required for Replit Auth.
  - `models` — stores 3D model metadata (id, name, description, url, category, uploadedBy FK to users, createdAt). Category can be: "standard", "default_model", "site", "display_within_site"
  - `student_work_content` — stores per-model student work page content (id, modelId FK to models, description, imageUrl, updatedBy FK to users, updatedAt)
  - `allowed_users` — email whitelist for login access control (id, email unique, addedBy FK to users, createdAt). If empty, all users can log in.

## Model Categories
- **standard**: Regular model shown in dropdown
- **default_model**: Shown first when entering the site
- **site**: Background/context model (the Site)
- **display_within_site**: Rendered together with the Site model when selected

## Authentication
- **Method**: Replit OpenID Connect (OIDC) Auth via Passport.js
- **Session Storage**: PostgreSQL-backed sessions using `connect-pg-simple`
- **Flow**: Login redirects to `/api/login`, auth callback handled by Passport, user info upserted to `users` table
- **Middleware**: `isAuthenticated` middleware protects routes that require login
- **Client Hook**: `useAuth()` hook fetches current user from `/api/auth/user`
- **Whitelist**: Login is restricted to emails in the `allowed_users` table. If the table is empty, anyone can log in. Checked during OIDC verify step.

## File Storage
- **Service**: Replit Object Storage (Google Cloud Storage under the hood)
- **Upload Flow**: Two-step presigned URL pattern:
  1. Client sends file metadata (name, size, contentType) to `POST /api/uploads/request-url`
  2. Server returns a presigned upload URL
  3. Client uploads file directly to the presigned URL
- **Access**: Objects served via `/objects/` path prefix

## Storage Layer Pattern
- `server/storage.ts` defines an `IStorage` interface with `DatabaseStorage` implementation
- CRUD operations for models and student work content are abstracted behind this interface
- Auth storage is separate in `server/replit_integrations/auth/storage.ts`

# External Dependencies

- **PostgreSQL**: Primary database, connected via `DATABASE_URL` environment variable. Required for all data storage including sessions.
- **Replit Object Storage**: File/blob storage for 3D model files (GLB/GLTF) and student work images. Uses Google Cloud Storage SDK internally, connects through Replit sidecar at `http://127.0.0.1:1106`. Configured via `PUBLIC_OBJECT_SEARCH_PATHS` env var.
- **Replit OIDC Auth**: OpenID Connect authentication provider. Requires `ISSUER_URL` (defaults to `https://replit.com/oidc`), `REPL_ID`, and `SESSION_SECRET` environment variables.
- **Google Fonts**: Inter font loaded from Google Fonts CDN for the UI typography.
