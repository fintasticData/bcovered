export function Problem({ error }: { error: unknown }) {
  return error ? (
    <p className="field-error" role="alert">
      {(error as Error).message}
    </p>
  ) : null
}
