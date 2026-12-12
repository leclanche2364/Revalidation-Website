// Runs only inside the opt-in, opaque-origin frame. No access to parent DOM.
if (parent !== window && self.origin === 'null') {
  const id = 'G-0CJ1TLM25S'
  window.dataLayer = []
  function tag() { window.dataLayer.push(arguments) }
  tag('consent', 'default', {
    analytics_storage:'denied', ad_storage:'denied',
    ad_user_data:'denied', ad_personalization:'denied'
  })
  tag('js', new Date())
  tag('config', id, {
    send_page_view:false, allow_google_signals:false, allow_ad_personalization_signals:false,
    page_location:'https://www.revalidationaicopilot.co.uk/tools/nmc-practice-hours-calculator/',
    page_referrer:''
  })
  const actions = new Map([
    ['viewed', {}], ['started', {}], ['completed', {}],
    ['example', {placement:'example',destination:'web_app'}],
    ['guide', {placement:'guide',destination:'web_app'}],
    ['guide_download', {placement:'guide',destination:'download'}],
    ['result', {placement:'result',destination:'web_app'}],
    ['download', {placement:'result',destination:'download'}],
    ['footer', {placement:'footer',destination:'web_app'}],
    ['footer_download', {placement:'footer',destination:'download'}]
  ])
  window.addEventListener('message', event => {
    if (event.source !== parent || event.origin !== location.origin || !actions.has(event.data)) return
    const props = actions.get(event.data)
    const name = props.placement ? 'cta_clicked' : event.data
    tag('event', 'practice_hours_calculator_' + name, {tool_id:'practice_hours', ...props})
  })
  const script = document.createElement('script')
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id
  document.head.append(script)
}
