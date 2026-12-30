import assert from 'node:assert/strict'
import test from 'node:test'
import { noteVisit, signInHost, stillHost } from '../src/app/api/hostAccount.ts'

process.env.SUPABASE_URL = 'https://exemple.supabase.co'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'service'

const ID = '00000000-0000-4000-8000-000000000001'
const user = { id: ID, email: 'hote@example.test', app_metadata: { sites_prives: ['voyages', 'quiz'] } }
const reply = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** Faux Supabase : répond selon le chemin, sans réseau. */
async function withSupabase(routes, run) {
  const real = globalThis.fetch
  const calls = []
  globalThis.fetch = async (input, init) => {
    const { pathname } = new URL(String(input?.url ?? input))
    calls.push({ pathname, body: init?.body ? JSON.parse(init.body) : null })
    const route = Object.entries(routes).find(([path]) => pathname.startsWith(path))
    if (!route) throw new Error('chemin inattendu : ' + pathname)
    return route[1]()
  }
  try {
    await run(calls)
  } finally {
    globalThis.fetch = real
  }
}
const session = (account) => () =>
  reply({ access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, user: account })

test('Compte hôte (D162) · il faut le bon mot de passe et le droit quiz', async () => {
  await withSupabase({ '/auth/v1/token': session(user) }, async () => {
    assert.deepEqual(await signInHost(' hote@example.test ', 'bon', 'ip-1'), { userId: ID })
  })
  for (const app_metadata of [{}, { sites_prives: ['voyages'] }, { sites_prives: 'quiz' }])
    await withSupabase({ '/auth/v1/token': session({ ...user, app_metadata }) }, async () => {
      assert.equal((await signInHost('hote@example.test', 'bon', 'ip-1')).status, 403)
    })
  await withSupabase({ '/auth/v1/token': () => reply({ error_code: 'invalid_credentials' }, 400) }, async (calls) => {
    for (let i = 0; i < 10; i++) assert.equal((await signInHost('hote@example.test', 'faux', 'ip-2')).status, 401)
    assert.equal((await signInHost('hote@example.test', 'faux', 'ip-2')).status, 429)
    assert.equal(calls.length, 10, 'au-delà, Supabase n’est plus interrogé')
  })
})

test('Compte hôte (D162) · un droit retiré ferme, une panne ne ferme pas', async () => {
  const path = '/auth/v1/admin/users/'
  const check = async (answer) => {
    let result
    await withSupabase({ [path]: answer }, async () => { result = await stillHost(ID) })
    return result
  }
  assert.equal(await check(() => reply(user)), true)
  assert.equal(await check(() => reply({ ...user, app_metadata: { sites_prives: [] } })), false)
  assert.equal(await check(() => reply({ ...user, banned_until: '2999-01-01T00:00:00Z' })), false)
  assert.equal(await check(() => reply({ error_code: 'user_not_found' }, 404)), false)
  assert.equal(await check(() => reply({ msg: 'panne' }, 500)), true)
})

test('Compte hôte (D162) · la visite notée ne contient que compte, site et heure', async () => {
  await withSupabase({ '/rest/v1/site_visits': () => new Response(null, { status: 201 }) }, async (calls) => {
    await noteVisit(ID)
    assert.deepEqual(Object.keys(calls[0].body).sort(), ['day', 'last_at', 'site', 'user_id'])
    assert.equal(calls[0].body.site, 'quiz')
  })
})
