"use client";

export default function EducationError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="education-shell">
      <main className="education-main">
        <section className="education-error" role="alert">
          <p>Não foi possível abrir este conteúdo. Tente novamente.</p>
          <button type="button" onClick={reset}>
            Tentar novamente
          </button>
        </section>
      </main>
    </div>
  );
}
