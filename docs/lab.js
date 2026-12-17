'use strict'

const $ = selector => document.querySelector(selector)
const slider = $('#width')
const statusLine = $('#status')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let moving = !reduced.matches
let phase = 0
let lastTick = 0
let sequence = 0
let visible = true

// Reset the bitmap only when the display dimensions or pixel ratio change.
function context(canvas) {
  const { width, height } = canvas.getBoundingClientRect()
  const ratio = window.devicePixelRatio || 1
  if (!width || !height) return
  const w = Math.round(width * ratio)
  const h = Math.round(height * ratio)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  const ctx = canvas.getContext('2d')
  ctx.setTransform(w / width, 0, 0, h / height, 0, 0)
  ctx.clearRect(0, 0, width, height)
  return { ctx, width, height }
}

function paintSnow(canvas) {
  const surface = context(canvas)
  if (!surface) return
  const { ctx, width } = surface
  const fill = ctx.createLinearGradient(0, 4, 0, 16)
  fill.addColorStop(0, '#ffffff')
  fill.addColorStop(.65, '#ecf8ff')
  fill.addColorStop(1, '#85c5eb')
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.moveTo(0, 13)
  for (let x = 0; x < width; x++) {
    const taper = Math.min(1, x / 10, (width - x) / 10)
    const depth = 8 + 1.3 * Math.sin(x / 12) + 1.1 * Math.cos(x / 23) + .6 * Math.sin(x / 4)
    ctx.lineTo(x, 13 - taper * depth)
  }
  ctx.lineTo(width, 13)
  for (let x = width; x > 0; x--) ctx.lineTo(x, 14 + Math.sin(x / 19))
  ctx.fill()
}

function flakes(canvas) {
  const surface = context(canvas)
  if (!surface) return
  const { ctx, width, height } = surface
  ctx.fillStyle = '#ecf8ff'
  for (let i = 1; i <= 34; i++) {
    const x = width * ((i * .61803) % 1) + Math.sin(i + phase / 1100) * 8
    const y = (height * ((i * .33761) % 1) + phase * (.015 + .005 * (i % 5))) % height
    ctx.globalAlpha = .28 + i % 4 * .13
    ctx.beginPath()
    ctx.arc(x, y, .8 + .4 * (i % 3), 0, Math.PI * 2)
    ctx.fill()
  }
}

const panels = [...document.querySelectorAll('.panel')].map(panel => {
  const find = sel => panel.querySelector(sel)
  const pane = find('.pane')
  pane.append($('#sample').content.cloneNode(true))
  return { pane, card: find('.card'), ridge: find('.ridge'), scene: find('.scene'),
    fall: find('.fall'), gap: find('.gap'), peak: find('.peak'), max: 0 }
})
const [before, after] = panels
// Let CSS carry the ridge through scroll and layout, even between bitmap redraws.
after.card.append(after.ridge)
new ResizeObserver(() => paintSnow(after.ridge)).observe(after.card)
for (const panel of panels) {
  const other = panel === before ? after : before
  panel.pane.addEventListener('scroll', () => {
    if (other.pane.scrollTop !== panel.pane.scrollTop) other.pane.scrollTop = panel.pane.scrollTop
  }, { passive: true })
  new ResizeObserver(() => flakes(panel.fall)).observe(panel.scene)
}

// Model the old renderer with a deliberately slow, scene-relative overlay.
function syncOverlay() {
  const rect = before.card.getBoundingClientRect()
  const scene = before.scene.getBoundingClientRect()
  Object.assign(before.ridge.style, {
    width: rect.width + 'px', left: rect.left - scene.left + 'px',
    top: rect.top - scene.top - 12 + 'px'
  })
  paintSnow(before.ridge)
}
function measure(panel) {
  const a = panel.card.getBoundingClientRect()
  const b = panel.ridge.getBoundingClientRect()
  const delta = Math.round(Math.max(Math.abs(a.top - b.top - 12),
    Math.abs(a.left - b.left), Math.abs(a.right - b.right)))
  panel.max = Math.max(panel.max, delta)
  if (panel.gap.textContent !== delta + ' px') panel.gap.textContent = delta + ' px'
  if (panel.peak.textContent !== panel.max + ' px') panel.peak.textContent = panel.max + ' px'
}
function tick(time) {
  if (visible) {
    if (moving) phase += Math.min(50, time - lastTick)
    for (const panel of panels) {
      measure(panel)
      if (moving) flakes(panel.fall)
    }
  }
  lastTick = time
  requestAnimationFrame(tick)
}
function width(value) {
  slider.value = value
  $('#pct').value = value + '%'
  for (const panel of panels) panel.card.style.width = value + '%'
}
function reset() {
  sequence++
  width(94)
  for (const panel of panels) {
    panel.pane.scrollTop = 0
    panel.max = 0
  }
  syncOverlay()
  paintSnow(after.ridge)
  panels.forEach(measure)
  statusLine.textContent = 'Ready. Try a scroll burst or change the card width.'
}
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
async function run(resize) {
  reset()
  const id = sequence
  statusLine.textContent = resize ? 'Changing both card widths…' : 'Scrolling both panes…'
  const limit = Math.min(104, before.card.getBoundingClientRect().top - before.scene.getBoundingClientRect().top - 19)
  for (const stop of [.34, .66, 1, .8, .23, 0, .5, 1, .65, .33, 0]) {
    if (sequence !== id) return
    if (resize) width(Math.round(94 - 39 * stop))
    else for (const panel of panels) panel.pane.scrollTop = Math.round(limit * stop)
    panels.forEach(measure)
    await sleep(105)
  }
  await sleep(240)
  if (sequence === id) {
    statusLine.textContent = 'Finished. Compare the peak gaps, then try the other test.'
  }
}
function motion(enabled) {
  moving = enabled
  $('#motion').setAttribute('aria-pressed', String(enabled))
  $('#motion').textContent = enabled ? 'Pause flakes' : 'Resume flakes'
  panels.forEach(panel => flakes(panel.fall))
}
$('#scroll').onclick = () => run(false)
$('#resize').onclick = () => run(true)
$('#motion').onclick = () => motion(!moving)
$('#reset').onclick = reset
slider.onpointerdown = () => { sequence++; panels.forEach(p => { p.max = 0 }) }
slider.oninput = () => {
  sequence++
  width(slider.value)
  panels.forEach(measure)
  statusLine.textContent = 'Manual resize. Reset to clear the peaks.'
}
reduced.addEventListener('change', event => motion(!event.matches))
window.addEventListener('resize', () => paintSnow(after.ridge))
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting }).observe($('.lab'))
reset()
motion(moving)
setInterval(() => { if (visible) syncOverlay() }, 220)
requestAnimationFrame(tick)
