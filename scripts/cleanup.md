# Project Cleanup Guide

## Current Issues

### 1. Duplicate Projects
- `cooper/` - Main application
- `club-coop-interface/` - Duplicate of main app
- `login/` - Standalone login app
- `onboarding/` - Standalone onboarding app

### 2. Duplicate Dependencies
- Multiple `package.json` files with similar dependencies
- Redundant UI components across projects
- Duplicate configuration files

## Recommended Cleanup Steps

### Phase 1: Consolidate into Single Project

1. **Keep `cooper/` as the main project**
2. **Move essential features from other projects:**
   - Login functionality from `login/`
   - Onboarding flow from `onboarding/`
   - Any unique components from `club-coop-interface/`

3. **Delete duplicate projects:**
   ```bash
   rm -rf club-coop-interface/
   rm -rf login/
   rm -rf onboarding/
   ```

### Phase 2: Optimize Dependencies

1. **Audit and remove unused dependencies:**
   ```bash
   npm audit
   npm prune
   ```

2. **Consolidate similar packages:**
   - Keep only necessary Radix UI components
   - Remove duplicate utility libraries

### Phase 3: Code Organization

1. **Create feature-based folder structure:**
   ```
   cooper/
   ├── app/
   │   ├── (auth)/
   │   │   ├── login/
   │   │   ├── signup/
   │   │   └── onboarding/
   │   ├── (app)/
   │   │   ├── dashboard/
   │   │   ├── deals/
   │   │   └── settings/
   │   └── api/
   ├── components/
   │   ├── auth/
   │   ├── deals/
   │   ├── ui/
   │   └── shared/
   ├── lib/
   │   ├── auth/
   │   ├── database/
   │   ├── ai/
   │   └── utils/
   └── types/
   ```

2. **Create shared type definitions:**
   ```typescript
   // types/index.ts
   export interface User {
     id: string;
     email: string;
     full_name?: string;
   }

   export interface Deal {
     id: string;
     name: string;
     price: number;
     merchant: string;
   }
   ```

### Phase 4: Environment Management

1. **Create environment templates:**
   ```bash
   # .env.example
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   OPENAI_API_KEY=
   NEXT_PUBLIC_BASE_URL=http://localhost:3000
   ```

2. **Add environment validation:**
   ```typescript
   // lib/env.ts
   export function validateEnv() {
     const required = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'OPENAI_API_KEY'];
     // ... validation logic
   }
   ```

## Benefits After Cleanup

1. **Reduced bundle size** - No duplicate dependencies
2. **Easier maintenance** - Single codebase to manage
3. **Better performance** - Optimized imports and builds
4. **Improved developer experience** - Clear project structure
5. **Cost savings** - Fewer deployments and hosting costs

## Migration Checklist

- [ ] Backup all projects before deletion
- [ ] Extract unique features from duplicate projects
- [ ] Update import paths in consolidated code
- [ ] Test all functionality after consolidation
- [ ] Update deployment configurations
- [ ] Update documentation
- [ ] Remove duplicate repositories 