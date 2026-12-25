import { Counter } from '@/components/counter'

export default function HomePage() {
  return (
    <main className='mx-auto flex min-h-dvh max-w-3xl flex-col justify-center px-6 py-16'>
      <h1 className='text-4xl font-semibold tracking-tight'>next-template</h1>
      <p className='mt-3 text-lg text-muted-foreground'>
        A minimal Next.js starter template.
      </p>
      <Counter />
    </main>
  )
}
