import { useState } from 'react'
import { photo } from '../lib/photo'

export type ProjectItem = {
  id: string
  name: string
  location: string
  type: string
  detail: string
  images: string[]
  /** Which part of the photo to keep when the card crops it. */
  focus?: string
}

type Props = {
  project: ProjectItem
  onOpen: (project: ProjectItem, origin: DOMRect) => void
}

export function ProjectCard({ project, onOpen }: Props) {
  const [index, setIndex] = useState(0)
  const images = project.images
  const hasGallery = images.length > 1
  const current = images[index]

  const go = (dir: -1 | 1) => {
    if (!hasGallery) return
    setIndex((i) => (i + dir + images.length) % images.length)
  }

  return (
    <article className="project">
      <div className="project-visual has-image">
        <button
          type="button"
          className="project-open"
          onClick={(e) => onOpen(project, e.currentTarget.getBoundingClientRect())}
          aria-label={`Open gallery for ${project.name}`}
        >
          <img
            key={current}
            srcSet={photo(current).srcSet}
            sizes="(max-width: 560px) 75vw, (max-width: 900px) 46vw, 360px"
            src={current}
            alt=""
            style={{ objectPosition: project.focus }}
            loading="lazy"
            decoding="async"
          />
        </button>

        {hasGallery && (
          <>
            <button
              type="button"
              className="project-nav project-nav-prev"
              aria-label={`Previous photo of ${project.name}`}
              onClick={() => go(-1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="project-nav project-nav-next"
              aria-label={`Next photo of ${project.name}`}
              onClick={() => go(1)}
            >
              ›
            </button>
            <div className="project-dots" role="group" aria-label={`Photos of ${project.name}`}>
              {images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  className={i === index ? 'is-active' : ''}
                  aria-label={`Photo ${i + 1}`}
                  aria-current={i === index || undefined}
                  onClick={() => setIndex(i)}
                />
              ))}
            </div>
            <span className="project-count">
              <span className="project-count-position">
                {index + 1}/{images.length}
              </span>
              <span className="project-count-total">{images.length} photos</span>
            </span>
          </>
        )}
      </div>
      <div className="project-meta">
        <h3>
          <button type="button" className="project-title-btn" onClick={(e) => onOpen(project, e.currentTarget.getBoundingClientRect())}>
            {project.name}
          </button>
        </h3>
        <p>
          {[project.type, project.location].filter(Boolean).join(', ')}
        </p>
        {project.detail && <p>{project.detail}</p>}
      </div>
    </article>
  )
}
