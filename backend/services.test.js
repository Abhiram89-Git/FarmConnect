const { test, before, after, beforeEach } = require('node:test')
const assert = require('node:assert/strict')
const express = require('express')
const { DatabaseSync } = require('node:sqlite')
const registerServices = require('./services')

const app = express()
app.locals.db = new DatabaseSync(':memory:')
app.use(express.json())
registerServices(app, (req, res, next) => {
  if (!req.headers.authorization) return res.sendStatus(401)
  req.user = { id: 'farmer' }
  next()
})
app.use((error, req, res, next) => res.status(error.status || 500).json({ error: error.message }))

const localFetch = global.fetch
let server, base, provider
before(async () => {
  server = app.listen(0, '127.0.0.1')
  await new Promise(resolve => server.once('listening', resolve))
  base = `http://127.0.0.1:${server.address().port}/api`
})
after(() => {
  server.close()
  app.locals.db.close()
})
beforeEach(t => {
  app.locals.db.exec('DELETE FROM mandi_snapshots')
  const env = process.env
  process.env = { ...env, WEATHERAPI_KEY: '', DATA_GOV_IN_API_KEY: '', OPENAI_API_KEY: '', OPENAI_MODEL: '', GEMINI_API_KEY: '', GEMINI_MODEL: '' }
  t.after(() => { process.env = env })
  provider = t.mock.method(global, 'fetch', () => { throw new Error('Unexpected outbound call') })
})

const get = path => localFetch(base + path)
const ask = (body, auth = true) => localFetch(base + '/chat', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: auth ? 'test' : '' },
  body: JSON.stringify(body)
})
const forecast = {
  current: { time: '2026-01-02T12:00', temperature_2m: 21, wind_speed_10m: 4, relative_humidity_2m: 60, precipitation: 0 },
  daily: { time: ['2026-01-02'], temperature_2m_min: [12], temperature_2m_max: [24], precipitation_probability_max: [0], wind_speed_10m_max: [26] }
}

test('manual location resolves an Indian town and returns dated forecast data', async () => {
  provider.mock.mockImplementationOnce(() => Response.json({ results: [
    { name: 'Pune', admin1: 'Other', latitude: 21, longitude: 72 },
    { name: 'Pune', admin1: 'Maharashtra', latitude: 18, longitude: 73 }
  ] }))
  provider.mock.mockImplementationOnce(() => Response.json(forecast), 1)
  const result = await (await get('/weather?location=Pune&state=Maharashtra')).json()
  assert.equal(result.location, 'Pune, Maharashtra')
  assert.deepEqual(result.forecast, [{ date: '2026-01-02', low: 12, high: 24, rain: 0, wind: 26 }])
  const [search, weather] = provider.mock.calls.map(call => new URL(call.arguments[0]))
  assert.equal(search.searchParams.get('countryCode'), 'IN')
  assert.equal(weather.searchParams.get('longitude'), '73')
  assert.ok(weather.searchParams.get('daily').includes('wind_speed_10m_max'))
})

test('town suggestions restrict geocoding to India and return usable coordinates', async () => {
  provider.mock.mockImplementationOnce(() => Response.json({ results: [
    { name: 'Pune', admin2: 'Pune', admin1: 'Maharashtra', latitude: 18, longitude: 73 },
    { name: 'Missing coordinates' }
  ] }))
  const result = await (await get('/weather/towns?q=Pun')).json()
  assert.deepEqual(result, [{ label: 'Pune', detail: 'Maharashtra', latitude: 18, longitude: 73 }])
  assert.equal(new URL(provider.mock.calls[0].arguments[0]).searchParams.get('countryCode'), 'IN')
})

test('weather retries temporary geocoding and forecast failures once', async () => {
  const places = { results: [{ name: 'Khammam', admin1: 'Telangana', latitude: 17.25, longitude: 80.15 }] }
  provider.mock.mockImplementationOnce(() => { throw new TypeError('fetch failed') })
  provider.mock.mockImplementationOnce(() => Response.json(places), 1)
  provider.mock.mockImplementationOnce(() => new Response(null, { status: 503 }), 2)
  provider.mock.mockImplementationOnce(() => Response.json(forecast), 3)
  const response = await get('/weather?location=Khammam&state=Telangana')
  assert.equal(response.status, 200)
  assert.equal((await response.json()).location, 'Khammam, Telangana')
  assert.equal(provider.mock.callCount(), 4)
  const urls = provider.mock.calls.map(call => call.arguments[0])
  assert.equal(urls[0], urls[1])
  assert.equal(urls[2], urls[3])
})

test('weather retries timeouts but stops after the second failure', async () => {
  provider.mock.mockImplementation(() => { throw new DOMException('Timed out', 'TimeoutError') })
  const response = await get('/weather?latitude=17.26&longitude=80.15')
  assert.equal(response.status, 504)
  assert.match((await response.json()).error, /Provider timed out/)
  assert.equal(provider.mock.callCount(), 2)
})

test('weather shares requests, refreshes at 30 minutes and stops serving stale data at six hours', async t => {
  const start = Date.now()
  let now = start
  t.mock.method(Date, 'now', () => now)
  const path = '/weather?location=Salem'
  provider.mock.mockImplementation(async url => {
    if (url.includes('geocoding-api')) return Response.json({ results: [{ name: 'Salem', latitude: 11.65, longitude: 78.16 }] })
    if (now !== start) return new Response(null, { status: 429 })
    await new Promise(resolve => setTimeout(resolve, 20))
    return Response.json(forecast)
  })
  const results = await Promise.all([get(path), get(path)])
  assert.deepEqual(results.map(r => r.status), [200, 200])
  now += 30 * 60000 - 1
  const cached = await (await get('/weather?latitude=11.65&longitude=78.16')).json()
  assert.equal(cached.location, '11.65, 78.16')
  assert.equal(cached.temperature, 21)
  assert.equal(provider.mock.callCount(), 2)
  now++
  const stale = await (await get(path)).json()
  assert.equal(stale.stale, true)
  assert.equal(stale.cachedAt, start)
  assert.equal(provider.mock.callCount(), 3)
  assert.equal((await get('/weather?latitude=12&longitude=78')).status, 429)
  now = start + 6 * 3600000
  assert.equal((await get(path)).status, 429)
})

test('weather uses approximate coordinates for the optional backup and validates its forecast', async () => {
  process.env.WEATHERAPI_KEY = 'fictional'
  provider.mock.mockImplementation(url => {
    if (url.includes('open-meteo.com')) return new Response(null, { status: 429 })
    if (new URL(url).searchParams.get('q') !== '17.3,80.2') return Response.json({})
    return Response.json({
      current: { last_updated: '2026-01-02 12:00', temp_c: 21, humidity: 60, wind_kph: 4, precip_mm: 0 },
      forecast: { forecastday: [{ date: '2026-01-02', day: {
        mintemp_c: 12, maxtemp_c: 24, daily_chance_of_rain: 0, maxwind_kph: 26
      } }] }
    })
  })
  const result = await (await get('/weather?latitude=17.2845&longitude=80.1791')).json()
  assert.equal(result.source, 'WeatherAPI.com')
  assert.equal(result.time, '2026-01-02T12:00')
  assert.deepEqual(result.forecast, [{ date: '2026-01-02', low: 12, high: 24, rain: 0, wind: 26 }])
  assert.equal(provider.mock.callCount(), 2)
  assert.equal((await get('/weather?latitude=13&longitude=78')).status, 502)
})

test('town suggestions surface persistent outages and never retry rate limits', async () => {
  provider.mock.mockImplementation(() => new Response(null, { status: 503 }))
  assert.equal((await get('/weather/towns?q=Kha')).status, 502)
  assert.equal(provider.mock.callCount(), 2)
  provider.mock.mockImplementation(() => new Response(null, { status: 429 }))
  assert.equal((await get('/weather/towns?q=Kha')).status, 429)
  assert.equal(provider.mock.callCount(), 3)
})

test('coordinates bypass geocoding; invalid values never reach the provider', async () => {
  assert.equal((await get('/weather?latitude=92&longitude=10')).status, 400)
  assert.equal((await get('/weather?latitude=0')).status, 400)
  provider.mock.mockImplementationOnce(() => Response.json(forecast))
  assert.equal((await get('/weather?latitude=0&longitude=-1')).status, 200)
  assert.equal(provider.mock.callCount(), 1)
  provider.mock.mockImplementationOnce(() => Response.json({}))
  assert.equal((await get('/weather?location=Unknown')).status, 404)
})

test('without a key mandi reports missing setup without requesting a mirror or returning saved prices', async () => {
  const index = await (await get('/prices/states')).json()
  assert.equal(index.configured, false)
  assert.ok(index.states.includes('Telangana'))
  app.locals.db.prepare('INSERT INTO mandi_snapshots VALUES (?,?,?)').run('Telangana-government', Date.now(), '{"records":[]}')
  const response = await get('/prices?state=Telangana')
  assert.equal(response.status, 503)
  assert.match((await response.json()).error, /DATA_GOV_IN_API_KEY/)
  assert.equal(provider.mock.callCount(), 0)
})

test('Telangana outages can only reuse recent, unfiltered reports from the same source', async () => {
  const path = '/prices?state=Telangana'
  process.env.DATA_GOV_IN_API_KEY = 'test'
  provider.mock.mockImplementationOnce(() => Response.json({ records: [
    { state: 'Telangana', district: 'Rangareddy', commodity: 'Maize', market: 'Example',
      arrival_date: '20/01/2025', modal_price: '1800' }
  ] }))
  const first = await (await get(path)).json()
  assert.equal(first.records[0].district, 'Ranga Reddy')
  assert.equal(first.cachedAt, undefined)
  assert.ok(first.fetchedAt)
  const fallback = await (await get(path)).json()
  assert.ok(fallback.cachedAt)
  assert.deepEqual(fallback.records, first.records)
  assert.equal((await get(`${path}&district=Khammam`)).status, 502)
  process.env.DATA_GOV_IN_API_KEY = ''
  assert.equal((await get(path)).status, 503)
  process.env.DATA_GOV_IN_API_KEY = 'test'
  app.locals.db.exec('UPDATE mandi_snapshots SET fetchedAt=0')
  assert.equal((await get(path)).status, 502)
})

test('shared price history uses observation days, exact grades and complete statewide responses only', async () => {
  process.env.DATA_GOV_IN_API_KEY = 'test'
  const day = n => new Date(Date.now() + 330 * 60000 - n * 86400000).toISOString().slice(0, 10)
  const item = { state: 'Tamil Nadu', district: 'Salem', market: 'Town', commodity: 'Cotton', variety: 'Local', grade: 'A' }
  const history = '/prices/history?' + new URLSearchParams(item)
  const path = '/prices?state=Tamil+Nadu'
  provider.mock.mockImplementationOnce(() => Response.json({ records: [
    ...[0, 7, 30, 31].map(n => ({ ...item, modal_price: 3000 - n, arrival_date: day(n).split('-').reverse().join('/') })),
    { ...item, grade: 'B', modal_price: 999, arrival_date: day(0) }
  ] }))
  assert.equal((await get(path)).status, 200)
  provider.mock.mockImplementation(() => Response.json({ records: [{ ...item, modal_price: 3020, arrival_date: day(0) }] }))
  assert.equal((await get(path + '&district=Salem')).status, 200)
  assert.equal((await (await get(history)).json()).points.at(-1).modal, 3000)
  assert.equal((await get(path)).status, 200)
  assert.deepEqual((await (await get(history)).json()).points, [
    { date: day(30), modal: 2970 }, { date: day(7), modal: 2993 }, { date: day(0), modal: 3020 }
  ])
  assert.equal((await get('/prices/history?state=Tamil+Nadu')).status, 400)
  const highlights = await (await get('/market-highlights?state=Tamil+Nadu&district=Salem')).json()
  assert.equal(highlights.length, 1)
  assert.equal(highlights[0].modal, 3020)
  assert.equal(highlights[0].date, day(0))
  assert.deepEqual(await (await get('/market-highlights?state=Tamil+Nadu&district=Erode')).json(), [])
  assert.equal(provider.mock.callCount(), 3)
})

test('daily feed excludes invalid and future report dates and returns fetch time', async () => {
  process.env.DATA_GOV_IN_API_KEY = 'test'
  assert.equal((await (await get('/prices/states')).json()).configured, true)
  const row = { commodity: 'Wheat', market: 'Town', modal_price: '2600' }
  provider.mock.mockImplementationOnce(() => Response.json({ records: [
    { ...row, arrival_date: '2025-01-20' },
    { ...row, arrival_date: '21/01/2025' },
    { ...row, arrival_date: '2025-02-30' },
    { ...row, arrival_date: '2099-01-01' }
  ] }))
  const result = await (await get('/prices?state=Telangana')).json()
  assert.deepEqual(result.records.map(record => record.date), ['21/01/2025', '2025-01-20'])
  assert.ok(result.fetchedAt)
})

test('government check never uses a mirror or cache and validates state and coverage', async () => {
  const check = registerServices.checkGovernmentFeed
  await assert.rejects(check(), /not configured/)
  assert.equal(provider.mock.callCount(), 0)
  process.env.DATA_GOV_IN_API_KEY = 'test'
  const row = { commodity: 'Cotton', market: 'Town', state: 'Telangana', district: 'Khammam', arrival_date: '01/02/2025', modal_price: '4000' }
  provider.mock.mockImplementation(url => {
    const { hostname, searchParams } = new URL(url)
    assert.equal(hostname, 'api.data.gov.in')
    assert.equal(searchParams.get('filters[state]'), 'Telangana')
    return Response.json({ total: 2, records: [searchParams.get('offset') === '1'
      ? { ...row, district: 'Rangareddy', commodity: 'Maize' } : row] })
  })
  const report = await check()
  assert.equal(report.latestDate, '2025-02-01')
  assert.equal(report.reportingDistricts, 2)
  assert.equal(report.missingDistricts.length, 31)
  assert.deepEqual(report.commodities, ['Cotton', 'Maize'])
  provider.mock.mockImplementation(() => Response.json({ records: [{ ...row, state: 'Karnataka' }] }))
  await assert.rejects(check(), /requested state/)
  provider.mock.mockImplementation(() => new Response(null, { status: 429 }))
  await assert.rejects(check(), /limit reached/)
})

test('state mandi pages advance by actual count and reject repeated or incomplete results', async () => {
  process.env.DATA_GOV_IN_API_KEY = 'test'
  const row = { commodity: 'Cotton', market: 'Town', district: 'Salem', arrival_date: '01/02/2025', modal_price: '4000' }
  const path = '/prices?state=Tamil%20Nadu&commodity=Cotton'
  provider.mock.mockImplementation(url => {
    const query = new URL(url).searchParams
    assert.equal(query.get('filters[state]'), 'Tamil Nadu')
    assert.equal(query.get('filters[commodity]'), 'Cotton')
    return Response.json({ total: '2', records: [query.get('offset') === '1' ? { ...row, district: 'Erode' } : row] })
  })
  const result = await (await get(path)).json()
  assert.deepEqual(result.records.map(r => r.district), ['Salem', 'Erode'])
  assert.equal(result.limited, false)
  for (const records of [[row], [], null]) {
    provider.mock.mockImplementation(url => Response.json({
      total: 2, records: new URL(url).searchParams.get('offset') === '0' ? [row] : records
    }))
    assert.equal((await get(path)).status, 502)
  }
})

test('mandi handles encoded filters and absent values', async () => {
  process.env.DATA_GOV_IN_API_KEY = 'test'
  provider.mock.mockImplementationOnce(() => Response.json({ records: [
    { commodity: 'Rice', market: 'Town', arrival_date: '01/02/2026', modal_price: '4000', min_price: '3500', max_price: '4200' },
    { commodity: 'Rice', market: 'Town', arrival_date: '01/02/2026', modal_price: null }
  ] }))
  const { records } = await (await get('/prices?state=Tamil%20Nadu&commodity=Rice')).json()
  assert.equal(records.length, 1)
  assert.equal(records[0].modal, 4000)
  assert.equal(records[0].min, 3500)
  assert.equal(records[0].max, 4200)
  assert.equal(new URL(provider.mock.calls[0].arguments[0]).searchParams.get('filters[state]'), 'Tamil Nadu')
  provider.mock.mockImplementationOnce(() => { throw new Error('private details') })
  const failed = await get('/prices')
  assert.equal(failed.status, 502)
  assert.doesNotMatch(await failed.text(), /private details/)
})

test('chat requires sign-in and validates messages and history before contacting a provider', async () => {
  assert.equal((await ask({ message: 'Hi' }, false)).status, 401)
  assert.equal((await ask({ message: 'Hi' })).status, 503)
  assert.equal((await ask({ message: ' ' })).status, 400)
  assert.equal((await ask({ message: 'Hi', history: [{ role: 'system', content: 'Hi' }] })).status, 400)
  assert.equal(provider.mock.callCount(), 0)
})

test('chat sends localized context and configured model; malformed reply gives 502', async () => {
  process.env.OPENAI_API_KEY = 'test'
  process.env.OPENAI_MODEL = 'configured-model'
  provider.mock.mockImplementationOnce(() => Response.json({ choices: [{ message: { content: '{"farming":true,"reply":"Answer"}' } }] }))
  const result = await (await ask({ lang: 'ta', message: 'Rice?' })).json()
  assert.deepEqual(result, { reply: 'Answer' })
  const options = provider.mock.calls[0].arguments[1]
  assert.equal(options.headers.Authorization, 'Bearer test')
  const { model, messages } = JSON.parse(options.body)
  assert.equal(model, 'configured-model')
  assert.match(messages[0].content, /Tamil/)
  assert.equal(messages[1].content, 'Rice?')
  provider.mock.mockImplementationOnce(() => Response.json({ choices: [] }))
  assert.equal((await ask({ message: 'Rice?' })).status, 502)
})

function geminiResponse(answer) {
  return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(answer) }] } }] })
}

test('crop checks require consent and send only a sanitized image with crop and language context', async () => {
  process.env.GEMINI_API_KEY = 'test'
  const sharp = require('sharp')
  const image = await sharp({ create: { width: 1100, height: 100, channels: 3, background: 'green' } })
    .png().withMetadata().toBuffer()
  const body = { crop: 'paddy', lang: 'ta', photo: image.toString('base64'), consent: true, name: 'Private Field' }
  const check = (changes, auth = true) => localFetch(base + '/crop-check', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: auth ? 'test' : '' },
    body: JSON.stringify({ ...body, ...changes })
  })
  assert.equal((await check({}, false)).status, 401)
  assert.equal((await check({ consent: 'true' })).status, 400)
  assert.equal((await check({ photo: null })).status, 400)
  assert.equal((await check({ crop: 'unknown' })).status, 400)
  assert.equal(provider.mock.callCount(), 0)
  provider.mock.mockImplementationOnce(() => geminiResponse({ farming: true, reply: 'Leaf discoloration' }))
  const result = await check({})
  assert.equal(result.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await result.json(), { reply: 'Leaf discoloration' })
  const payload = provider.mock.calls[0].arguments[1].body
  assert.doesNotMatch(payload, /Private Field/)
  const { systemInstruction, contents } = JSON.parse(payload)
  assert.match(systemInstruction.parts[0].text, /Tamil/)
  const [prompt, photo] = contents[0].parts
  assert.match(prompt.text, /paddy/)
  const metadata = await sharp(Buffer.from(photo.inlineData.data, 'base64')).metadata()
  assert.equal(metadata.format, 'jpeg')
  assert.equal(metadata.width, 960)
  assert.equal(metadata.exif, undefined)
  provider.mock.mockImplementationOnce(() => geminiResponse({ farming: false, reply: 'Unrelated' }))
  assert.deepEqual(await (await check({})).json(), { declined: true })
})

test('Gemini uses conversational roles, localized instructions and a server-side key', async () => {
  process.env.GEMINI_API_KEY = 'test'
  provider.mock.mockImplementationOnce(() => geminiResponse({ farming: true, reply: 'మీ నేల రకం ఏమిటి?' }))
  const response = await ask({ lang: 'te', crop: 'tomato', message: 'How often?', history: [
    { role: 'user', content: 'Growing tomatoes' }, { role: 'assistant', content: 'Check soil moisture.' }
  ] })
  assert.deepEqual(await response.json(), { reply: 'మీ నేల రకం ఏమిటి?' })
  const [url, options] = provider.mock.calls[0].arguments
  assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent')
  assert.equal(options.headers['x-goog-api-key'], 'test')
  const body = JSON.parse(options.body)
  assert.match(body.systemInstruction.parts[0].text, /Telugu/)
  assert.match(body.systemInstruction.parts[0].text, /Selected crop: tomato/)
  assert.deepEqual(body.contents.map(turn => turn.role), ['user', 'model', 'user'])
})

test('unknown crop context is rejected before contacting the provider', async () => {
  process.env.GEMINI_API_KEY = 'test'
  assert.equal((await ask({ message: 'When to water?', crop: 'unknown' })).status, 400)
  assert.equal(provider.mock.callCount(), 0)
})

test('Gemini setup stays offline unless explicitly asked to verify a complete reply', async () => {
  await assert.rejects(registerServices.checkGemini(false), /GEMINI_API_KEY is missing/)
  process.env.GEMINI_API_KEY = 'test'
  await registerServices.checkGemini(false)
  assert.equal(provider.mock.callCount(), 0)
  provider.mock.mockImplementationOnce(() => geminiResponse({ farming: true, reply: 'Mulch covers soil.' }))
  await registerServices.checkGemini(true)
  assert.equal(provider.mock.callCount(), 1)
  provider.mock.mockImplementationOnce(() => geminiResponse({ farming: false, reply: '' }))
  await assert.rejects(registerServices.checkGemini(true), /declined/)
})

test('chat suppresses out-of-scope text and rejects responses with no topic decision', async () => {
  process.env.GEMINI_API_KEY = 'test'
  provider.mock.mockImplementationOnce(() => geminiResponse({ farming: false, reply: 'unrelated content' }))
  const result = await (await ask({ message: 'Tell a movie story', lang: 'hi' })).json()
  assert.equal(result.declined, true)
  assert.match(result.reply, /खेती/)
  assert.doesNotMatch(result.reply, /unrelated/)
  provider.mock.mockImplementationOnce(() => geminiResponse({ reply: 'untagged' }))
  assert.equal((await ask({ message: 'Tell a movie story' })).status, 502)
})
