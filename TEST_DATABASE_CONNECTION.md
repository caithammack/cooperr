# Agent Database Connection Test

This test page allows you to verify that the agent can properly connect to and interact with the Supabase database.

## Accessing the Test Page

1. **From the main app**: Click the "Test Agent Database Connection" link in the footer
2. **Direct URL**: Navigate to `/test-agent-db`
3. **From other test pages**: Use the navigation bar at the top

## Setting Up Authentication

Before running authentication tests, you need to set up a test user account:

1. **Enter Test Credentials**: Use the "Authentication Setup" section at the top of the page
2. **Default Test Account**: 
   - Email: `test@example.com`
   - Password: `testpassword123`
3. **Click "Setup Test Authentication"**: This will create or sign in to a test account
4. **Verify Success**: You should see a green checkmark and success message

## Available Tests

### 1. Basic Connection Test
- **Endpoint**: `/api/test-db`
- **Purpose**: Tests basic database connectivity and table access
- **What it tests**:
  - Connection to Supabase
  - Access to `profiles` table
  - Access to `item` table
  - Access to `ecom_item` table

### 2. User Authentication Test
- **Endpoint**: `/api/test-session`
- **Purpose**: Tests user session management and authentication
- **What it tests**:
  - User token validation
  - Profile creation/update
  - Session establishment
- **Requires**: Authentication setup (see above)

### 3. Row Level Security (RLS) Test
- **Endpoint**: `/api/test-rls`
- **Purpose**: Tests RLS policies and data access controls
- **What it tests**:
  - Read permissions on user tables
  - RLS policy enforcement
  - Data access restrictions

### 4. User Data Access Test
- **Endpoint**: `/api/test-user`
- **Purpose**: Tests user-specific data retrieval
- **What it tests**:
  - User profile access
  - User locations
  - User preferences
  - Deal data access
- **Requires**: Authentication setup (see above)

### 5. Database Insert Test
- **Endpoint**: `/api/test-db-insert`
- **Purpose**: Tests database write operations
- **What it tests**:
  - Insert operations on `user_behavior_analytics` table
  - Data persistence with proper schema validation
  - Write permissions
  - JSONB data handling

## Running Tests

### Individual Tests
Click any of the test cards to run a specific test. Each test will show:
- ✅ **Success**: Test passed with green checkmark
- ❌ **Error**: Test failed with red X
- ⏳ **Pending**: Test is running with spinning loader

### Run All Tests
Click the "Run All Tests" card to execute all tests sequentially. This is useful for:
- Comprehensive testing
- Identifying specific issues
- Verifying all connections work

## Understanding Results

### Success Indicators
- **Connection**: "OK" status for all tables
- **Authentication**: User session established
- **RLS**: Read permissions working
- **User Data**: User-specific data accessible
- **Insert**: Data successfully written

### Error Indicators
- **Connection errors**: Database URL or key issues
- **Authentication errors**: Invalid tokens or auth setup
- **RLS errors**: Policy configuration issues
- **Permission errors**: Missing table access
- **Insert errors**: Write permission or table structure issues

## Troubleshooting

### Common Issues

1. **Environment Variables**
   - Ensure `NEXT_PUBLIC_SUPABASE_URL` is set
   - Ensure `NEXT_PUBLIC_SUPABASE_ANON_KEY` is set

2. **Database Setup**
   - Verify tables exist in Supabase
   - Check RLS policies are configured
   - Ensure proper permissions are granted

3. **Network Issues**
   - Check internet connection
   - Verify Supabase project is accessible
   - Check for CORS issues

### Debug Information

Each test result includes:
- **Response Data**: Full API response for debugging
- **Error Details**: Specific error messages
- **Status Codes**: HTTP response codes

## Test Data

The tests use minimal test data:
- **Insert Test**: Creates a test record in `user_behavior_analytics`
- **Read Tests**: Only read existing data, no modifications
- **Auth Tests**: Use test tokens for validation

## Security Notes

- Tests use anonymous client for basic operations
- Authentication tests require valid tokens
- RLS policies are respected during testing
- No sensitive data is exposed in test results

## Next Steps

After running tests:
1. **All tests pass**: Agent database connection is working correctly
2. **Some tests fail**: Check specific error messages and fix issues
3. **All tests fail**: Verify environment setup and database configuration

For additional testing, see other test pages:
- `/test` - General application tests
- `/test-db-insert` - Detailed insert operation tests
- `/test-signup` - User registration tests 