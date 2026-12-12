export const registrations = new Map([
  ['Nurse', ['Nurse']],
  ['Midwife', ['Midwife']],
  ['Nursing associate', ['Nursing associate']],
  ['Nurse + SCPHN', ['Nurse']],
  ['Midwife + SCPHN', ['Midwife']],
  ['Nurse + midwife', ['Nurse', 'Midwife']],
  ['Nurse + nursing associate', ['Nurse', 'Nursing associate']],
  ['Nurse + midwife + nursing associate', ['Nurse', 'Midwife', 'Nursing associate']]
])
export const target = 450 * 60
export const maxRows = 30
export const londonDate = (now = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/London' }).format(now)

function check(condition, field, message) {
  if (!condition) throw Object.assign(new Error(message), { field })
}

// Use UTC only to subtract calendar dates, independent of clock changes.
function day(value, field) {
  const ms = Date.parse(value + 'T00:00:00Z')
  check(Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value,
    field, 'Enter a valid calendar date.')
  return ms / 86400000
}

function number(value, field, max, min = 0, decimal = false) {
  const pattern = decimal ? /^\d{1,6}(\.\d{1,3})?$/ : /^\d{1,6}$/
  check(pattern.test(value) && +value <= max && +value >= min, field,
    'Enter ' + (decimal ? 'a number with up to three decimal places' : 'a whole number') +
    ' between ' + min + ' and ' + max + '.')
  return +value
}

function duration(data, key, max, optional = false, allowZero = false) {
  const h = data[key], m = data[key + 'Min']
  if (!h && !m && optional) return null
  const minutes = number(h || (m ? '0' : ''), key, max) * 60 +
    number(m || '0', key + 'Min', 59)
  check(minutes <= max * 60 && (allowZero || minutes > 0), key,
    'Check the duration. Enter ' + (allowZero ? 'zero or more' : 'more than zero') +
    ' and at most ' + max + ' hours.')
  return minutes
}

function completed(data, key) {
  switch (data[key]) {
    case 'Total': return duration(data, key + 'total', 30000, false, true)
    case 'Shifts': {
      const rows = data[key + 'rows']
      check(rows?.length && rows.length <= maxRows, key, 'Use 1 to 30 shift groups.')
      return rows.reduce((sum, id) => {
        const count = number(data[id + 'count'], id + 'count', 2000, 1)
        const gross = duration(data, id + 'gross', 24)
        const rest = duration(data, id + 'break', 24, false, true)
        check(rest < gross, id + 'break', 'Breaks must be shorter than the shift.')
        return sum + count * (gross - rest)
      }, 0)
    }
    case 'Pattern': {
      const weekly = duration(data, key + 'weekly', 168)
      const weeks = number(data[key + 'weeks'], key + 'weeks', 200, 0.001, true)
      return Math.floor(weekly * Math.round(weeks * 1000) / 1000)
    }
    default: check(false, key, 'Choose how to calculate your hours.')
  }
}

export function calculate(data, today) {
  const roles = registrations.get(data.registration)
  if (!roles || data.exception) return { special: true }
  const now = day(today, 'today')
  const start = data.start ? day(data.start, 'start') : null
  const due = data.due ? day(data.due, 'due') : null
  const apply = data.apply ? day(data.apply, 'apply') : null
  check(start == null || start <= now, 'start', 'Your cycle must have started by today.')
  check(apply == null || due == null || apply <= due, 'apply', 'Choose a date on or before your deadline.')
  const limit = apply ?? due
  check(start == null || limit == null || limit >= start, apply == null ? 'due' : 'apply',
    'Choose a date on or after your cycle began.')
  const days = limit == null ? null : limit - now
  const closed = days != null && days <= 0
  const results = roles.map(key => {
    const minutes = completed(data, key)
    check(minutes <= 30000 * 60, key, 'Check your groups. This tool supports up to 30,000 hours per profession.')
    const left = Math.max(0, target - minutes)
    const shift = duration(data, key + 'shift', 24, true)
    const pace = duration(data, key + 'pace', 168, true)
    const available = data[key + 'available']
      ? number(data[key + 'available'], key + 'available', 200, 0.001, true) : null
    check(!available || days == null || closed || available * 7 <= days, key + 'available',
      'Reduce working weeks to fit the calendar time left.')
    const plan = {}
    if (left && !closed) {
      if (shift) plan.shifts = Math.ceil(left / shift)
      if (pace) plan.weeks = left / pace
      if (available) plan.working = Math.ceil(left / available)
      if (days) plan.calendar = Math.ceil(left * 7 / days)
    }
    return { key, mode: data[key], minutes, left, shift, pace, plan,
      percent: left ? Math.min(99.9, Math.round(minutes * 1000 / target) / 10) : 100 }
  })
  check(roles.length === 1 || data.distinct, 'distinct', 'Check that you counted each hour only once.')
  const total = results.reduce((sum, r) => sum + r.minutes, 0)
  const remaining = results.reduce((sum, r) => sum + r.left, 0)
  const elapsed = start == null ? null : (Math.min(now, limit ?? now) - start + 1)
  check(elapsed == null || total <= elapsed * 1440, 'start',
    'These hours exceed the time in your period. Check your dates and use only hours worked in it.')
  return { results, total, remaining, closed, days,
    unusual: total > (elapsed ?? 1096) * 12 * 60 || results.some(r =>
      r.shift > 16 * 60 || r.pace > 80 * 60 || r.plan.calendar > 4800 || r.plan.working > 4800) }
}
