import { useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import Head from 'next/head';

export default function Onboarding() {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [zip, setZip] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    // This is a placeholder. In a real app, you would create a profile, location, and preferences.
    await new Promise((res) => setTimeout(res, 1000));
    setLoading(false);
    setSuccess(true);
  }

  return (
    <div>
      <Head>
        <title>Onboarding | Cooper</title>
      </Head>
      <main style={{ maxWidth: 500, margin: '2rem auto', padding: '1rem' }}>
        <h1>Get Started</h1>
        {success ? (
          <div>
            <h2>Welcome aboard!</h2>
            <p>Your profile has been created. You can now find deals tailored to you.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <label>Email:<br />
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
            </label><br /><br />
            <label>Full Name:<br />
              <input type="text" value={fullName} onChange={e => setFullName(e.target.value)} required />
            </label><br /><br />
            <label>ZIP Code:<br />
              <input type="text" value={zip} onChange={e => setZip(e.target.value)} required />
            </label><br /><br />
            <label>Favorite Shopping Category:<br />
              <input type="text" value={category} onChange={e => setCategory(e.target.value)} />
            </label><br /><br />
            <button type="submit" disabled={loading}>{loading ? 'Creating...' : 'Create Profile'}</button>
          </form>
        )}
      </main>
    </div>
  );
}
