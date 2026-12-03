import caption from './assets/hero-lettering/ink-caption.webp'
import home from './assets/hero-lettering/ref-lettering.webp'
import headings from './assets/hero-lettering/hero-headings-atlas.webp'
import projects from './assets/hero-lettering/project-copy-atlas.webp'
import original from './assets/hero-lettering/original-copy-atlas.webp'
import review from './assets/hero-lettering/review-copy-atlas.webp'
import divider from './assets/hero-lettering/pen-tail.svg'
import { installHeroPresentation } from './hero-presentation'

export function enableHeroLettering() {
  installHeroPresentation({ home: [caption, home], sections: [headings, projects, original, review, divider] })
}
