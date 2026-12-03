import currentInk from './assets/paper-ink/current.webp?inline'
import weekInk from './assets/paper-ink/week.webp?inline'
import recentInk from './assets/paper-ink/recent.webp?inline'
import projectsInk from './assets/paper-ink/projects.webp?inline'
import boundariesInk from './assets/paper-ink/boundaries.webp?inline'
import dimensions from './assets/paper-ink/widths.json'

const sheet = {
  '当前创作': [currentInk, dimensions.current],
  '本周计划': [weekInk, dimensions.week],
  '最近记录': [recentInk, dimensions.recent],
  '已建立项目': [projectsInk, dimensions.projects],
  '本周创作边界': [boundariesInk, dimensions.boundaries]
} as const

// Fixed lettering, just like the Hero and voyage log: running text stays editable and legible.
export function PaperInk({ text }: { text: keyof typeof sheet }) {
  const [src, width] = sheet[text]
  return <span className="paper-ink">
    <span className="paper-ink-source">{text}</span>
    <img src={src} width={width} height={100} alt="" aria-hidden="true" />
  </span>
}
