export default function PagePlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <section className="rounded-card border border-line bg-surface p-8">
      <h1 className="text-h1 text-text">{title}</h1>
      <p className="mt-4 max-w-2xl text-body text-text-2">{description}</p>
    </section>
  )
}
