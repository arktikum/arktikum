const DOT_POSITIONS = [3.25, 8, 12.75]

export function SnapToGridIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
    >
      {DOT_POSITIONS.flatMap((y) =>
        DOT_POSITIONS.map((x) => (
          <circle
            key={`${x}-${y}`}
            cx={x}
            cy={y}
            r="1.25"
          />
        ))
      )}
    </svg>
  )
}
