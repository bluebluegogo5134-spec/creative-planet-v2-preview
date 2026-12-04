import { registerSW } from 'virtual:pwa-register'
import { prepareFormalPhase2 } from './data/prepare-phase2'

document.documentElement.classList.add('hero-assets-managed')
window.setTimeout(() => {
  if (!document.documentElement.dataset.heroCoordinatorStarted) {
    document.documentElement.classList.remove('hero-assets-managed')
  }
}, 10000)

void (async () => {
  try {
    await prepareFormalPhase2()
    const root = `${import.meta.env.BASE_URL}phase2-release/`
    const response = await fetch(`${root}release.json`)
    if (!response.ok) throw new Error('Release not available')
    const { release } = await response.json()
    if (typeof release !== 'string' || !/^[a-f0-9]{12}$/.test(release)) throw new Error('Invalid release')
    const runtime = await import(/* @vite-ignore */ `${root}${release}/start.mjs`)
    await runtime.start()
    registerSW({ immediate: true })
  } catch (error) {
    console.error('Creative Planet could not start', error)
    const root = document.getElementById('root')
    if (!root) return
    const message = document.createElement('p')
    message.setAttribute('role', 'alert')
    message.textContent = '创作星球暂时没有打开。请联网刷新页面重试，不需要清除本地数据。'
    root.replaceChildren(message)
  }
})()
