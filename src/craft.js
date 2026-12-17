for (const video of document.querySelectorAll('.craft-card video')) {
  const card = video.closest('.craft-card')
  const button = card.querySelector('button')
  const stage = card.querySelector('h3').textContent
  let visible = false
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches
  function update() {
    const title = video.paused ? 'เล่น' : 'หยุด'
    button.textContent = title
    button.setAttribute('aria-label', title+'วิดีโอ '+stage)
  }
  function sync() {
    if (!visible || paused || document.hidden) {
      video.pause()
      return
    }
    if (!video.hasAttribute('src')) video.src = video.dataset.src
    video.muted = true
    video.play().catch(update)
  }
  video.onplaying = () => { card.classList.add('started'); update() }
  video.onpause = update
  video.onerror = () => {
    card.classList.remove('started')
    button.hidden = true
  }
  button.onclick = () => { paused = !video.paused; sync() }
  document.addEventListener('visibilitychange',sync)
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .45
    sync()
  },{threshold:[0,.45]}).observe(video)
  update()
}

// Small decorative clips beside each technique. The poster stays when motion is reduced.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  for (const video of document.querySelectorAll('.tech-media video')) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return video.pause()
      if (!video.hasAttribute('src')) video.src = video.dataset.src
      video.muted = true
      video.play().catch(() => {})
    },{threshold:.3}).observe(video)
  }
}
