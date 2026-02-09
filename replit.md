# Overview

"Death and Taxes" is a 3D model viewer web application. Users can browse and interact with 3D models (GLB/GLTF format) in a full-screen Three.js viewer. Authenticated users (students) can access an admin dashboard to upload, manage, and delete 3D models. The app uses a minimalist, brutalist black-and-white design aesthetic.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend
- **Framework**: React 18 with TypeScript, bundled by Vite
- **Routing**: Wouter (lightweight client-side router) with two main pages: Home (`/`) and Admin (`/admin`)
- **State Management**: TanStack React Query for server state (fetching, caching, mutations)
- **UI Components**: shadcn/ui (new-york style) built on Radix UI primitives, styled with Tailwind CSS
- **3D Rendering**: @react-three/fiber and @react-three/drei for rendering GLB/GLTF models in a full-screen canvas
- **File Uploads**: Uppy with AWS S3 plugin for presigned URL uploads to Replit Object Storage
- **Design System**: Minimalist/brutalist theme — black and white, sharp corners (`--radius: 0px`), Inter font family
- **Path Aliases**: `@/` maps to `client/src/`, `@shared/` maps to `shared/`

## Backend
- **Framework**: Express.js running on Node with TypeScript (via tsx)
- **Server Entry**: `server/index.ts` creates an HTTP server, registers routes, and serves static files in production or uses Vite dev server middleware in development
- **API Design**: REST API with routes defined in `shared/routes.ts` using Zod schemas for input validation and response typing. All API endpoints are under `/api/`
- **Build Process**: Custom build script (`script/build.ts`) that uses Vite for client build and esbuild for server bundling. Production output goes to `dist/` with the server as `dist/index.cjs` and client as `dist/public/`

## Database
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Connection**: `node-postgres` (pg) Pool, configured via `DATABASE_URL` environment variable
- **Schema Location**: `shared/schema.ts` (main) and `shared/models/auth.ts` (auth tables)
- **Schema Push**: `npm run db:push` uses `drizzle-kit push` to sync schema to database
- **Tables**:
  - `users` — stores user profiles (id, email, name, profile image, timestamps). Required for Replit Auth.
  - `sessions` — stores express sessions for auth persistence. Required for Replit Auth.
  - `models` — stores 3D model metadata (id, name, description, url, uploadedBy FK to users, createdAt)

## Authentication
- **Method**: Replit OpenID Connect (OIDC) Auth via Passport.js
- **Session Storage**: PostgreSQL-backed sessions using `connect-pg-simple`
- **Flow**: Login redirects to `/api/login`, auth callback handled by Passport, user info upserted to `users` table
- **Middleware**: `isAuthenticated` middleware protects routes that require login
- **Client Hook**: `useAuth()` hook fetches current user from `/api/auth/user`

## File Storage
- **Service**: Replit Object Storage (Google Cloud Storage under the hood)
- **Upload Flow**: Two-step presigned URL pattern:
  1. Client sends file metadata (name, size, contentType) to `POST /api/uploads/request-url`
  2. Server returns a presigned upload URL
  3. Client uploads file directly to the presigned URL
- **Client Integration**: Uppy dashboard modal with custom `useUpload` hook
- **Access**: Objects served via `/objects/` path prefix

## Storage Layer Pattern
- `server/storage.ts` defines an `IStorage` interface with `DatabaseStorage` implementation
- CRUD operations for models are abstracted behind this interface
- Auth storage is separate in `server/replit_integrations/auth/storage.ts`

# External Dependencies

- **PostgreSQL**: Primary database, connected via `DATABASE_URL` environment variable. Required for all data storage including sessions.
- **Replit Object Storage**: File/blob storage for 3D model files (GLB/GLTF). Uses Google Cloud Storage SDK internally, connects through Replit sidecar at `http://127.0.0.1:1106`. Configured via `PUBLIC_OBJECT_SEARCH_PATHS` env var.
- **Replit OIDC Auth**: OpenID Connect authentication provider. Requires `ISSUER_URL` (defaults to `https://replit.com/oidc`), `REPL_ID`, and `SESSION_SECRET` environment variables.
- **Google Fonts**: Inter font loaded from Google Fonts CDN for the UI typography.