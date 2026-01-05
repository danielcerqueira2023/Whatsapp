# WhatsApp Bot SaaS with AI

## Overview

This is a SaaS application that allows businesses to connect their WhatsApp via QR Code, configure an AI agent with custom prompts, and view customers and conversations in real-time. The platform supports hybrid customer service (AI + human handoff) and includes authentication, billing structure for freemium plans.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript
- **Styling**: TailwindCSS with shadcn/ui components (New York style)
- **State Management**: TanStack React Query for server state
- **Build Tool**: Vite with path aliases (`@/` for client source, `@shared/` for shared code)
- **UI Components**: Radix UI primitives with custom styling via class-variance-authority

### Backend Architecture
- **Runtime**: Node.js with Express
- **Language**: TypeScript (ESM modules)
- **Architecture Pattern**: MVC with Services layer
- **API Design**: RESTful endpoints defined in `shared/routes.ts` with Zod validation
- **Authentication**: JWT tokens with bcrypt password hashing

### WhatsApp Integration
- **Library**: Baileys (@whiskeysockets/baileys) for unofficial WhatsApp Web API
- **Connection**: QR Code based authentication
- **Session Management**: Multi-file auth state stored in `auth_info_baileys/user_{id}/` directories
- **Features**: Real-time message handling, contact management, conversation tracking

### AI Integration
- **Provider**: OpenAI API (gpt-4o-mini model)
- **Purpose**: Automated responses with customizable system prompts per user
- **Fallback**: Graceful degradation when API key not configured

### Database Layer
- **Database**: PostgreSQL (via Neon serverless)
- **ORM**: Drizzle ORM with drizzle-zod for schema validation
- **Schema Location**: `shared/schema.ts`
- **Migrations**: Managed via `drizzle-kit push`

### Data Models
- **Users**: Authentication, subscription plans (free/pro), custom AI prompts
- **WhatsApp Sessions**: Connection status, QR codes, credentials storage
- **Contacts**: Customer information linked to WhatsApp JIDs
- **Conversations**: Chat threads with AI pause functionality and unread counts
- **Messages**: Individual messages with sender type (client/ai/human)

### Build System
- **Development**: Vite dev server with HMR
- **Production**: esbuild for server bundling, Vite for client
- **Output**: `dist/` directory with `public/` for static assets

## External Dependencies

### Core Services
- **PostgreSQL Database**: Required via `DATABASE_URL` environment variable (Neon serverless compatible)
- **OpenAI API**: Optional via `OPENAI_API_KEY` for AI responses

### Environment Variables
- `DATABASE_URL`: PostgreSQL connection string (required)
- `OPENAI_API_KEY`: OpenAI API key (optional, enables AI features)
- `JWT_SECRET`: Secret for JWT token signing (defaults to fallback)

### Third-Party Libraries
- **@neondatabase/serverless**: Serverless PostgreSQL driver with WebSocket support
- **@whiskeysockets/baileys**: WhatsApp Web API client
- **openai**: Official OpenAI SDK
- **qrcode**: QR code generation for WhatsApp pairing
- **jsonwebtoken**: JWT authentication
- **bcrypt**: Password hashing

### Replit-Specific Integrations
- **@replit/vite-plugin-runtime-error-modal**: Error overlay in development
- **@replit/vite-plugin-cartographer**: Development tooling
- **@replit/vite-plugin-dev-banner**: Development environment indicator