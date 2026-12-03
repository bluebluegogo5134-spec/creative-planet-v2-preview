import caption from './assets/hero-lettering/ink-caption.webp'
import home from './assets/hero-lettering/ref-lettering.webp'
import headings from './assets/hero-lettering/hero-headings-atlas.webp'
import projects from './assets/hero-lettering/project-copy-atlas.webp'
import original from './assets/hero-lettering/original-copy-atlas.webp'
import review from './assets/hero-lettering/review-copy-atlas.webp'

function preload(url: string) {
  return new Promise<void>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve()
    image.onerror = reject
    image.src = url
  })
}

export function enableHeroLettering() {
  // Keep the live text if a graphic fails to load. No change to app or storage state.
  void Promise.all([caption, home].map(preload))
    .then(() => document.documentElement.classList.add('fixed-home-art'))
    .catch(() => {})
  void Promise.all([headings, projects, original, review].map(preload))
    .then(() => document.documentElement.classList.add('fixed-hero-art'))
    .catch(() => {})
}
