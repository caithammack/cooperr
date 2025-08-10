const { createClient } = require('@supabase/supabase-js')
require('dotenv').config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY // You'll need this

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing environment variables. Please check your .env.local file.')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)

async function generateToken() {
  try {
    // Generate a token for the specific user
    const { data, error } = await supabase.auth.admin.generateLink({
      type: 'magiclink',
      email: 'elizabetheastell9@gmail.com',
      options: {
        redirectTo: 'http://localhost:3000/test'
      }
    })

    if (error) {
      console.error('Error generating token:', error)
      return
    }

    console.log('Generated token link:', data.properties.action_link)
    
    // Extract the access token from the link
    const url = new URL(data.properties.action_link)
    const accessToken = url.searchParams.get('access_token')
    
    if (accessToken) {
      console.log('\nAccess Token:')
      console.log(accessToken)
    } else {
      console.log('No access token found in the generated link')
    }

  } catch (error) {
    console.error('Script error:', error)
  }
}

generateToken() 