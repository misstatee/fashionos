for (const video of document.querySelectorAll('.craft-card video')) {
  const card = video.closest('.craft-card')
  const button = card.querySelector('button')
  const stage = card.querySelector('h3').textContent
  video.setAttribute('aria-label',stage)
  button.textContent = ''
  let visible = false
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches
  function update() {
    const title = video.paused ? 'เล่น' : 'หยุด'
    button.classList.toggle('playing',!video.paused)
    button.title = title+'วิดีโอ'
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
  video.onplaying = update
  video.onpause = update
  video.onerror = () => {
    video.hidden = true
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
