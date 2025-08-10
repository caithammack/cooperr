import Head from 'next/head';
import Link from 'next/link';

export default function Profile() {
  // In a real app, fetch user profile and preferences from Supabase
  return (
    <div>
      <Head>
        <title>Profile | Cooper</title>
      </Head>
      <main style={{ maxWidth: 500, margin: '2rem auto', padding: '1rem' }}>
        <h1>Your Profile</h1>
        <p>(Profile details would appear here.)</p>
        <Link href="/onboarding"><button>Edit Profile</button></Link>
      </main>
    </div>
  );
}
