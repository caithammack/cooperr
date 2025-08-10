# Club Coop

Your weekly grocery deals and AI-powered shopping assistant.

## Features

- **AI-Powered Shopping Assistant**: Cooper helps you find the best deals
- **Weekly Deal Reports**: Personalized grocery deals delivered weekly
- **Multi-Store Search**: Find deals across thousands of stores
- **User Authentication**: Secure login and account management
- **Personalized Experience**: Tailored recommendations based on your preferences

## Tech Stack

- **Frontend**: Next.js 14, React 18, TypeScript
- **Styling**: Tailwind CSS, Shadcn/ui
- **Backend**: Supabase (Database, Authentication)
- **AI**: OpenAI gpt-5 (plan=minimal, verbosity=medium)
- **State Management**: Zustand

## Project Structure

```
cooper/
├── app/
│   ├── (auth)/          # Authentication routes
│   │   ├── login/       # Login page
│   │   ├── onboarding/  # 4-step onboarding
│   │   └── auth/        # Password reset
│   ├── (app)/           # Main app routes
│   │   └── weekly-coop-report/
│   └── api/             # API endpoints
├── components/           # UI components
├── lib/                 # Services and utilities
│   ├── env.ts          # Environment management
│   ├── database.ts     # Database service
│   ├── ai-service.ts   # AI service
│   └── performance.ts  # Performance monitoring
└── public/             # Static assets
```

## Getting Started

1. Create a `.env.local` file with your environment variables:
   ```bash
   # Supabase Configuration
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   
   # OpenAI Configuration (for the agent)
   OPENAI_API_KEY=your_openai_api_key
    # Optional: Postgres crypto extension may be required for migrations
   
   # Base URL for the application
   NEXT_PUBLIC_BASE_URL=http://localhost:3000
   
   # Feature flags
   NEXT_PUBLIC_REPORT_PREF_ONLY=true
   NEXT_PUBLIC_REPORT_AGENT_FORMATTING=true
   NEXT_PUBLIC_REPORT_SELECTION_MODE=live
   
   # Scheduled task token (for weekly report generation)
   SCHEDULED_TASK_TOKEN=your_scheduled_task_token
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Run the development server:
   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000) to view the app.

## Authentication Setup

The app includes full Supabase authentication:

- **Login Page** (`/login`) - Email/password authentication
- **Onboarding Flow** (`/onboarding/step-1` through `/onboarding/step-4`) - User registration
- **Protected Routes** - Main app pages require authentication
- **Password Reset** (`/auth/forgot-password`) - Password recovery

### Supabase Configuration

1. Create a Supabase project at [supabase.com](https://supabase.com)
2. Enable Authentication in your Supabase dashboard
3. Copy your project URL and anon key to `.env.local`

## User Flow

1. **Landing Page** (`/`) - Public page with login/signup options
2. **Authentication** (`/login`, `/onboarding/*`) - Clean auth experience without sidebar
3. **Main App** (`/weekly-coop-report`) - Full app with sidebar and all features

## Development

The app uses route groups for clean separation:

- `(auth)` - Authentication pages (no sidebar)
- `(app)` - Main application pages (with sidebar)

### Key Services

- **Environment Management** (`lib/env.ts`) - Centralized env validation
- **Database Service** (`lib/database.ts`) - Database operations abstraction
- **AI Service** (`lib/ai-service.ts`) - OpenAI integration and response generation
- **Performance Monitoring** (`lib/performance.ts`) - Metrics and response time tracking

### API Endpoints

- `/api/agent` - AI shopping assistant
- `/api/auth/signup` - User registration
- `/api/generate-weekly-report` - Weekly report generation
- `/api/user/settings` - User settings management

## Recent Optimizations

### ✅ **Code Quality Improvements**
- **Service Layer Separation** - Database and AI operations abstracted into services
- **Environment Validation** - Runtime checks for required environment variables
- **Performance Monitoring** - Response time tracking and metrics collection
- **API Route Optimization** - Reduced agent route from 262 to ~30 lines

### ✅ **Architecture Improvements**
- **Type Safety** - Proper TypeScript interfaces for all services
- **Error Handling** - Consistent error handling patterns
- **Code Organization** - Feature-based folder structure
- **Performance** - Optimized database queries and API responses

## Deployment

The project is optimized for deployment on Vercel, Netlify, or any Next.js-compatible platform.

### Environment Variables

Ensure all required environment variables are set in your deployment platform:

```bash
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
OPENAI_API_KEY=your_openai_api_key
NEXT_PUBLIC_BASE_URL=your_deployment_url
SCHEDULED_TASK_TOKEN=your_scheduled_task_token
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is proprietary software. All rights reserved.
