import { useMemo, type CSSProperties } from 'react'
import { buildDrawing, type Building } from './geometry'

type Props = {
  photo: string
  building: Building
  title: string
  location: string
  area: string
  levels: string
}

/** Photograph with the structural drawing over it, and a CAD-style title block below. */
export function StructureFigure({ photo, building, title, location, area, levels }: Props) {
  const drawing = useMemo(() => buildDrawing(building), [building])
  const { shapes, cols, colLabels, datums, bubbleY, viewH } = drawing
  const [viewX, viewW] = building.view
  const dx = building.datumX
  return (
    <figure className="sd-figure" style={{ '--sd-ratio': viewW / viewH } as CSSProperties}>
      <div className="sd-track">
        <div className="sd-frame">
          <img
            className="sd-photo"
            src={photo}
            alt=""
            width={viewW}
            height={building.photoH}
            decoding="async"
          />
          <svg
            className="sd-lines"
            viewBox={`${viewX} 0 ${viewW} ${viewH}`}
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
                      width={s.w}
                      height={s.h}
                      data-w={s.w}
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
              {cols.map((x, i) => (
                <g key={`bubble-${colLabels[i]}`}>
                  <circle cx={x} cy={bubbleY} r={15} className="sd-bubble" />
                  <text x={x} y={bubbleY + 5} textAnchor="middle" className="sd-bubble-text">
                    {colLabels[i]}
                  </text>
                </g>
              ))}
              {datums.map((l) => (
                <g key={`level-${l.y}`} className="sd-level-row">
                  <path d={`M${dx} ${l.y} l5 -7 l5 7 Z`} className="sd-datum" />
                  <text x={dx + 13} y={l.y} className="sd-level">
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
