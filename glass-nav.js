/**
 * 毛玻璃常驻导航：平滑锚点 + 滚动高亮 + 深浅主题切换
 *
 * 结构：[data-glass-nav] > .nav > (.nav-brand | .nav-list > .nav-item[href^='#'] | .nav-btn)
 * 区块：<section id='work' data-nav-theme='dark'>，不写 data-nav-theme 视为浅色
 */
(() => {
  const wrapper = document.querySelector('[data-glass-nav]')
  if (!wrapper) return

  const nav = wrapper.querySelector('.nav')
  const items = [...wrapper.querySelectorAll('.nav-item[href^="#"]')]
  const blocks = [...document.querySelectorAll('main > section')]
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // 唯一判定线：导航高度 35% 处（偏上）。区块边界越过这条线才算「到了」这个区块。
  // 高亮与深浅主题共用同一条线，二者永远同步。
  const line = () => {
    const box = nav.getBoundingClientRect()
    return box.top + box.height * 0.35
  }

  // 缓动滚动：easeInOutCubic，先慢后快再慢，比浏览器原生 smooth 更柔和
  let scrollRaf = 0
  const cancelScroll = () => {
    if (scrollRaf) cancelAnimationFrame(scrollRaf)
    scrollRaf = 0
  }
  const scrollToY = (targetY) => {
    cancelScroll()
    const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    const to = Math.min(Math.max(0, targetY), maxY)
    const from = window.scrollY
    const distance = to - from
    if (reduced || Math.abs(distance) < 1) {
      window.scrollTo(0, to)
      return
    }
    // 时长随距离伸缩：近处轻快、远处从容，范围 520–1100ms
    const duration = Math.min(1100, Math.max(520, Math.abs(distance) * 0.5))
    const start = performance.now()
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
    const step = (now) => {
      const progress = Math.min(1, (now - start) / duration)
      window.scrollTo(0, from + distance * ease(progress))
      if (progress < 1) scrollRaf = requestAnimationFrame(step)
      else scrollRaf = 0
    }
    scrollRaf = requestAnimationFrame(step)
  }

  // 用户主动滚动/触摸时立刻让出控制权
  window.addEventListener('wheel', cancelScroll, { passive: true })
  window.addEventListener('touchstart', cancelScroll, { passive: true })
  window.addEventListener('keydown', cancelScroll)

  // 点击锚点：目标区块顶部精确对齐视口顶部，整屏都是目标区块，顶部不留上一区块的边
  wrapper.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]')
    if (!link) return
    const target = document.querySelector(link.getAttribute('href'))
    if (!target) return
    event.preventDefault()
    const top = target.getBoundingClientRect().top + window.scrollY
    scrollToY(top)
    history.replaceState(null, '', link.getAttribute('href'))
  })

  // 滚动时：高亮对应菜单项，按当前区块的 data-nav-theme 切换深浅
  let ticking = false
  const update = () => {
    ticking = false
    const y = line()
    const current = blocks.filter((el) => el.getBoundingClientRect().top <= y).pop() || null

    for (const item of items) {
      const active = !!current && item.getAttribute('href') === '#' + current.id
      item.classList.toggle('is-active', active)
      if (active) item.setAttribute('aria-current', 'true')
      else item.removeAttribute('aria-current')
    }

    nav.classList.toggle('is-dark', !!current && current.dataset.navTheme === 'dark')
  }

  window.addEventListener(
    'scroll',
    () => {
      if (ticking) return
      ticking = true
      requestAnimationFrame(update)
    },
    { passive: true },
  )
  window.addEventListener('resize', update)
  update()
})()
