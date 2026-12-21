// TEMPORARY repro route for the theme-toggle-on-404 bug. Delete after.
import { Suspense } from 'react';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';

export default function Page({ params }: PageProps<'/repro-404/[id]'>) {
  return (
    <main>
      <Suspense fallback={<p>loading</p>}>
        <Inner params={params} />
      </Suspense>
    </main>
  );
}

async function Inner({ params }: { params: PageProps<'/repro-404/[id]'>['params'] }) {
  await connection();
  const { id } = await params;
  if (id !== 'ok') notFound();
  return <p>found</p>;
}
