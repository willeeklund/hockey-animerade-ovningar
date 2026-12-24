export function Stars({ n, of = 3 }: { n: number; of?: number }) {
  return (
    <span className="stars" role="img" aria-label={`${n} av ${of} stjärnor`}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={i < n ? 'star lit' : 'star'}>
          ★
        </span>
      ))}
    </span>
  )
}
