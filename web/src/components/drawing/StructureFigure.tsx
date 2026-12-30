import {
  COL_LABELS,
  COLS,
  LEVEL_LABELS,
  PHOTO_H,
  VIEW_H,
  VIEW_W,
  buildMembers,
} from './geometry'

const members = buildMembers()

type Props = {
  photo: string
  title: string
  location: string
  detail: string
}

/** Photograph with the traced structural drawing laid over it, and a title block below. */
export function StructureFigure({ photo, title, location, detail }: Props) {
  return (
    <figure className="sd-figure">
      <div className="sd-frame">
        <img
          className="sd-photo"
          src={photo}
          alt=""
          width={VIEW_W}
          height={PHOTO_H}
          decoding="async"
        />
        <svg
          className="sd-lines"
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          aria-hidden="true"
          focusable="false"
        >
          {members.map((m, i) => (
            <path
              key={i}
              d={m.d}
              pathLength={1}
              strokeDasharray="1 1"
              data-draw=""
              data-group={m.group}
              data-member={m.kind === 'member' ? '' : undefined}
              data-accent={m.kind === 'accent' ? '' : undefined}
              className={
                m.kind === 'grid' ? 'sd-grid' : m.kind === 'accent' ? 'sd-accent' : 'sd-member'
              }
            />
          ))}

          <g data-label="" className="sd-label">
            {COLS.map((x, i) => (
              <g key={`bubble-${COL_LABELS[i]}`}>
                <circle cx={x} cy={782} r={15} className="sd-bubble" />
                <text x={x} y={788} textAnchor="middle" className="sd-bubble-text">
                  {COL_LABELS[i]}
                </text>
              </g>
            ))}
            {LEVEL_LABELS.map((l) => (
              <text key={`level-${l.y}`} x={960} y={l.y + 6} className="sd-level">
                {l.text}
              </text>
            ))}
          </g>
        </svg>
      </div>

      <figcaption className="sd-caption">
        <strong>{title}</strong>
        <span>
          {location} · {detail}
        </span>
        <span className="sd-note">
          Line drawing traced from a site photograph. Illustrative, not to scale.
        </span>
      </figcaption>
    </figure>
  )
}
