import { calculate, registrations, londonDate, maxRows, target } from './rules.mjs'

const get = id => document.getElementById(id)
const form = document.querySelector('form')
const field = key => form.elements.namedItem(key)
const registration = field('registration')
const roles = () => registrations.get(registration.value)
const sections = new Map()
let serial = 0
const time = n => Math.floor(n / 60) + 'h' + (n % 60 ? ' ' + n % 60 + 'm' : '')
const input = (key, label, mode = 'numeric') =>
  `<label>${label}<input name="${key}" inputmode="${mode}" maxlength="10"></label>`
const duration = (key, label) => `<fieldset><legend>${label}</legend><div class="pair">
  ${input(key,'Hours')}${input(key+'Min','Minutes')}</div></fieldset>`

function appendGroup(container) {
  const id = 'row' + serial++
  const group = document.createElement('fieldset')
  group.dataset.row = id
  group.innerHTML = `<legend></legend>${input(id+'count','Number of shifts')}
    ${duration(id+'gross','Length per shift')}${duration(id+'break','Break per shift (0 if already excluded)')}
    <button type="button">Remove group</button>`
  container.append(group)
  const add = container.nextElementSibling
  function update() {
    add.disabled = container.children.length >= maxRows
    Array.from(container.children).forEach((item, i) => {
      item.firstElementChild.textContent = 'Shift group ' + (i + 1)
      item.querySelector('button').hidden = container.children.length === 1
    })
    invalidate()
  }
  group.querySelector('button').onclick = () => {
    group.remove()
    update()
    add.focus()
  }
  update()
  return group
}

// Only fixed registration names and internal row IDs enter these templates.
function section(key) {
  const el = document.createElement('fieldset')
  el.innerHTML = `<legend>${key} · 450h target</legend>
    <label>Use only these hours<select name="${key}">
      <option value="Total">Known total</option><option value="Shifts">Completed shifts</option>
      <option value="Pattern">Regular working pattern</option></select></label>
    <div data-mode="Total">${duration(key+'total','Completed eligible time')}</div>
    <div data-mode="Shifts" hidden><p>Group identical shifts together. Do not repeat shifts between groups.</p>
    <div class="rows"></div><button type="button">Add shift group</button></div>
    <div data-mode="Pattern" hidden>${duration(key+'weekly','Average eligible time per week')}
    ${input(key+'weeks','Weeks actually worked, e.g. 20.5','decimal')}</div>
    <details><summary>Plan future shifts and weeks (optional)</summary>
    ${duration(key+'shift','Eligible time per future shift')}
    ${duration(key+'pace','Expected eligible time per working week')}
    ${input(key+'available','Available working weeks, e.g. 10.5','decimal')}</details>`
  const rows = el.querySelector('.rows')
  appendGroup(rows)
  rows.nextElementSibling.onclick = () => appendGroup(rows).querySelector('input').focus()
  sections.set(key,el)
  get('professions').append(el)
}

function invalidate() {
  get('result').hidden = true
  get('result').replaceChildren()
  get('example').hidden = false
  form.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid')
  form.querySelector('[aria-describedby]')?.removeAttribute('aria-describedby')
  get('error')?.remove()
}

function sync() {
  invalidate()
  const active = roles()
  const special = !active || field('exception').checked
  get('standard').hidden = special
  get('special').hidden = !special
  if (special) return
  active.forEach(key => { if (!sections.has(key)) section(key) })
  for (const [key, el] of sections) {
    el.hidden = !active.includes(key)
    el.querySelectorAll('[data-mode]').forEach(panel => {
      panel.hidden = panel.dataset.mode !== field(key).value
    })
  }
  field('distinct').parentElement.hidden = active.length === 1
}

function report({key, mode, minutes, left, percent, shift, pace, plan}) {
  const estimate = mode === 'Pattern'
  const lines = []
  if (plan.shifts) lines.push(`${plan.shifts} more whole shifts at ${time(shift)} each`)
  if (plan.weeks) lines.push(`About ${Math.ceil(plan.weeks * 10) / 10} working weeks at ${time(pace)} per week`)
  if (plan.working) lines.push(`${time(plan.working)} per available working week`)
  if (plan.calendar) lines.push(`${time(plan.calendar)} per week on average across remaining calendar time`)
  return `<h3>${key} · ${mode}</h3>
    ${estimate ? 'Estimated completed hours' : 'Hours entered'} <strong>${time(minutes)}</strong> · ${percent}%
    <progress max="100" value="${percent}" aria-label="${key} progress"></progress>
    <strong>${time(left)} left of 450h</strong>
    ${left ? '' : `<p>Your ${estimate ? 'estimate reaches' : 'entered hours reach'} the standard practice-hours target.</p>`}
    ${lines.length ? '<h4>Future plan</h4><ul><li>' + lines.join('</li><li>') + '</li></ul>' : ''}`
}

function show(result, today, data) {
  const panel = get('result')
  const {results, remaining, total, closed, unusual} = result
  panel.innerHTML = `<p class="tag">Your calculation · ${today}</p>
    <h2>${time(remaining)} remaining</h2>
    ${results.length > 1 ? `Combined entries ${time(total)} against ${time(target * results.length)}. Each target stands alone.` : ''}
    ${results.map(report).join('')}
    ${closed ? '<p>Your planning date is today or has passed. Check MyNMC and contact the NMC now. Do not assume extra time.</p>' :
      result.days ? `<p>${result.days} calendar days before ${data.apply || data.due}. Finish before applying.</p>` : ''}
    ${unusual ? '<strong>These figures look high. Check your entries and discuss a realistic plan with your manager.</strong>' : ''}
    <p>Practice hours only. Eligibility, dates and evidence are unverified. Check estimates against your records. Plans are separate from completed hours. Work within safe limits.</p>
    ${remaining ? '<a href="#short">NMC guidance if you are short</a>' : ''}
    <h3>${remaining ? 'Keep track of the hours you work next' : 'Have your practice records ready for confirmation'}</h3>
    <p>${remaining ? 'Log your completed hours in Revalidation Copilot. Add new hours as you work them so you won’t need to count from scratch.' : 'Record your dates, scope of practice and hours in Revalidation Copilot alongside your CPD, feedback and reflections.'}</p>
    <p>Enter your checked hours in the app. Calculator entries don’t transfer automatically.</p>`
  panel.append(document.querySelector('.closing .app-options').cloneNode(true))
  get('example').hidden = true
  panel.hidden = false
  track("completed")
  panel.focus()
  panel.scrollIntoView({block:'start'})
}

form.onsubmit = event => {
  event.preventDefault()
  invalidate()
  const data = Object.fromEntries(new FormData(form))
  for (const [key, el] of sections) {
    data[key+'rows'] = Array.from(el.querySelectorAll('[data-row]'), row => row.dataset.row)
  }
  const today = londonDate()
  try {
    for (const date of form.querySelectorAll('[type=date]')) {
      if (date.validity.badInput) {
        throw Object.assign(new Error('Enter a complete date or clear this field.'), {field:date.name})
      }
    }
    const result = calculate(data,today)
    if (!result.special) show(result,today,data)
  } catch (error) {
    const el = field(error.field)
    if (!el) throw error
    const message = document.createElement('span')
    message.id = 'error'
    message.textContent = error.message
    el.closest('details')?.setAttribute('open','')
    el.closest('label').after(message)
    el.setAttribute('aria-invalid','true')
    el.setAttribute('aria-describedby','error')
    el.focus()
  }
}
form.oninput = sync
form.onreset = () => {
  sections.clear()
  get('professions').replaceChildren()
  form.querySelectorAll('details').forEach(el => el.open = false)
  setTimeout(() => { sync(); registration.focus() })
}
for (const label of registrations.keys()) registration.add(new Option(label,label))
registration.add(new Option('Other or unsure','other'))
sync()
get('calculator').hidden = false

// One page lifetime. Never queue actions before consent or persist a choice.
const sent = new Set()
let frame
let pending = []
function track(action, once = true) {
  if (!frame || (once && sent.has(action))) return
  if (once) sent.add(action)
  // Sandboxed frames have opaque origins. Send only constant action names.
  if (pending) pending.push(action)
  else frame.contentWindow.postMessage(action, '*')
}

const choice = get('analytics')
const preferences = get('preferences')
preferences.hidden = false
preferences.onclick = () => choice.showModal()
get('decline').onclick = () => setAnalytics(false)
get('allow').onclick = () => setAnalytics(true)
choice.showModal()

function setAnalytics(enabled) {
  choice.close()
  preferences.textContent = enabled ? 'Analytics settings (on)' : 'Analytics settings (off)'
  get('decline').textContent = enabled ? 'Stop analytics' : 'No thanks'
  if (enabled && frame) return
  if (!enabled) {
    frame?.remove()
    frame = null
    pending = []
    return
  }
  frame = document.createElement('iframe')
  frame.hidden = true
  frame.title = 'Optional usage statistics'
  frame.sandbox = 'allow-scripts'
  frame.referrerPolicy = 'no-referrer'
  frame.src = new URL('./metrics.html', import.meta.url).href
  frame.onload = event => {
    if (event.target !== frame || !pending) return
    for (const action of pending) frame.contentWindow.postMessage(action, '*')
    pending = null
  }
  document.body.append(frame)
  track('viewed')
}
form.addEventListener('input', () => track('started'))
form.addEventListener('submit', () => track('started'), true)
document.addEventListener('click', event => {
  const link = event.target.closest('a')
  if (link?.closest('.log-tip')) track('example',false)
  else if (link?.closest('.log-prompt')) track(link.matches('.action') ? 'guide' : 'guide_download',false)
  else if (link?.closest('#result')) {
    if (link.matches('.action')) track('result',false)
    else if (link.pathname === '/get') track('download',false)
  } else if (link?.closest('.closing')) {
    track(link.matches('.action') ? 'footer' : 'footer_download', false)
  }
})
