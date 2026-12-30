import {
  COL_LABELS,
  COLS,
  LEVEL_LABELS,
  PHOTO_H,
  SLAB_WIDTH,
  VIEW_H,
  VIEW_W,
  buildShapes,
} from './geometry'

const shapes = buildShapes()

type Props = {
  photo: string
  title: string
  location: string
  area: string
  levels: string
}

/** Photograph with the structural drawing over it, and a CAD-style title block below. */
export function StructureFigure({ photo, title, location, area, levels }: Props) {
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
          <defs>
            <pattern
              id="sd-concrete"
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line x1="0" y1="0" x2="0" y2="6" className="sd-hatch-line" />
            </pattern>
            <pattern id="sd-soil" width="9" height="9" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="0.9" className="sd-soil-dot" />
              <circle cx="6.5" cy="6" r="0.7" className="sd-soil-dot" />
            </pattern>
          </defs>

          {shapes.map((s, i) => {
            switch (s.type) {
              case 'draw':
                return (
                  <path
                    key={i}
                    d={s.d}
                    pathLength={1}
                    strokeDasharray="1 1"
                    className="sd-member"
                    data-draw=""
                    data-kind="draw"
                    data-group={s.group}
                  />
                )
              case 'accent':
                return (
                  <path
                    key={i}
                    d={s.d}
                    pathLength={1}
                    strokeDasharray="1 1"
                    className="sd-accent"
                    data-draw=""
                    data-kind="accent"
                    data-group={s.group}
                  />
                )
              case 'center':
                return (
                  <path
                    key={i}
                    d={s.d}
                    className="sd-center"
                    data-kind="center"
                    data-group={s.group}
                  />
                )
              case 'hidden':
                return (
                  <path
                    key={i}
                    d={s.d}
                    className="sd-hidden"
                    data-kind="hidden"
                    data-group={s.group}
                  />
                )
              case 'hatch':
                return (
                  <rect
                    key={i}
                    x={s.x}
                    y={s.y}
                    width={s.w}
                    height={s.h}
                    fill={s.pattern === 'soil' ? 'url(#sd-soil)' : 'url(#sd-concrete)'}
                    className="sd-hatch"
                    data-kind="hatch"
                    data-group={s.group}
                  />
                )
              case 'slab':
                return (
                  <rect
                    key={i}
                    x={s.x}
                    y={s.y}
                    width={SLAB_WIDTH}
                    height={4}
                    className="sd-slab"
                    data-kind="slab"
                    data-group={s.group}
                  />
                )
              case 'rebar':
                return (
                  <circle
                    key={i}
                    cx={s.cx}
                    cy={s.cy}
                    r={1.9}
                    className="sd-rebar"
                    data-kind="rebar"
                    data-group={s.group}
                  />
                )
            }
          })}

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
              <g key={`level-${l.y}`} className="sd-level-row">
                <path d={`M936 ${l.y} l8 -9 l8 9 Z`} className="sd-datum" />
                <text x={958} y={l.y + 5} className="sd-level">
                  {l.text}
                </text>
              </g>
            ))}
          </g>

          <g className="sd-head" aria-hidden="true">
            <circle r={4.5} />
            <path d="M-11 0 H11 M0 -11 V11" />
          </g>
        </svg>
      </div>

      <figcaption className="sd-caption">
        <dl className="sd-titleblock">
          <div>
            <dt>Project</dt>
            <dd>{title}</dd>
          </div>
          <div>
            <dt>Location</dt>
            <dd>{location}</dd>
          </div>
          <div>
            <dt>Area · levels</dt>
            <dd>
              {area} · {levels}
            </dd>
          </div>
          <div>
            <dt>Basis</dt>
            <dd>Site photograph with illustrative line work. Not to scale.</dd>
          </div>
        </dl>
      </figcaption>
    </figure>
  )
}
