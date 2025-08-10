import Head from 'next/head';

export default function Saved() {
  // In a real app, fetch user's saved items and shopping lists from Supabase
  return (
    <div>
      <Head>
        <title>Saved Items | Cooper</title>
      </Head>
      <main style={{ maxWidth: 600, margin: '2rem auto', padding: '1rem' }}>
        <h1>Saved Items & Shopping Lists</h1>
        <p>(Your saved items and shopping lists will appear here.)</p>
      </main>
    </div>
  );
}
