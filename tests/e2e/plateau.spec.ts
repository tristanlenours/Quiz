import { openStudio } from './studio'
import { botPlayer, createBots } from '../../src/plateau/bots'
import { encodeNicknameWithAvatar } from '../../src/avatars'
import { getUniverseTheme } from '../../src/themes'
import { test, expect, Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { loadEnvConfig } from '@next/env'
import { advance, pause, play, publicView, ranking, start, tick, PLATEAU_SEQUENCE, Program, storageKey } from '../../src/plateau/game'

loadEnvConfig(process.cwd())
test.use({actionTimeout:30000})
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY!)

test('Dernier Buzz · ordre, rebond, délai, pauses, égalités et absence de fuite', () => {
  const card = {prompt:'Test',choices:['a','b','c','d'],correct:0,audio:'secret',credit:'secret'}
  const program = {teams:false,rounds:Array.from({length:4},()=>({title:'Test',buzz:true,cards:[card]}))}
  const players = ['a','b'].map(id=>({id,name:id,score:0}))
  const game = advance(start(program,players,0),100)
  expect(JSON.stringify(publicView(game))).not.toContain('secret')
  expect(publicView(game).choices).toEqual([])
  const buzz = {id:'a',turn:game.turn,choice:'buzz' as const}
  const first = play(game,buzz,200)
  expect(first.owner).toBe('a')
  expect(play(first,{...buzz,id:'b'},200)).toBe(first)
  expect(play(first,{id:'b',turn:first.turn,choice:0},300)).toBe(first)
  const frozen = pause(first,1000)
  expect(tick(frozen,60000)).toBe(frozen)
  const resume = pause(frozen,61000)
  expect(resume.exclusiveUntil).toBe(67200)
  const rebound = play(resume,{id:'a',turn:resume.turn,choice:0},67200)
  expect(rebound.owner).toBeNull()
  expect(play(rebound,{...buzz,turn:rebound.turn},67201)).toBe(rebound)
  expect(play(rebound,{...buzz,id:'b'},67201)).toBe(rebound)
  const second=play(rebound,{...buzz,id:'b',turn:rebound.turn},67202)
  const correct={id:'b',turn:second.turn,choice:0}
  const result=play(second,correct,67203)
  expect(play(result,correct,67204)).toBe(result)
  expect(result.players.map(p=>p.score)).toEqual([0,150])
  expect(publicView(result).winners).toEqual(['b'])
  expect(ranking(players).map(p=>p.rank)).toEqual([1,1])
  let auto=game
  for(let i=0;i<20 && auto.phase!=='podium';i++) auto=tick(auto,auto.until)
  expect(auto.phase).toBe('podium')
  expect(auto.round).toBe(3)
})

test('Dernier Buzz · les bots répondent, buzzent, respectent la pause et finissent la partie', () => {
  const card = {prompt:'Test',choices:['a','b','c','d'],correct:2}
  const program = {teams:false,rounds:[false,true,false,true].map(buzz=>({title:'Test',buzz,cards:Array.from({length:10},()=>card)}))}
  const human = {id:'humain',name:'Humain',score:0}
  const bots = createBots()
  let m = start(program,[human,botPlayer('casual'),botPlayer('competitive')],0)
  let now = 0
  const seen = {simul:0,buzz:0,early:0}
  while (m.phase!=='podium' && now<4*3600000) {
    now += 100
    const before = tick(m,now)
    const move = bots(before,now)
    if (move) {
      expect(before.phase).toBe('play')
      expect(bots(pause(before,now),now)).toBeNull()
      const after = play(before,move,now)
      expect(after,'geste accepté par les règles').not.toBe(before)
      if (move.choice==='buzz') seen.buzz++
      else seen.simul++
      m = after
    } else m = before
  }
  expect(m.phase).toBe('podium')
  expect(seen.simul).toBeGreaterThan(40)
  expect(seen.buzz).toBeGreaterThan(19)
  const [h,casual,pro] = m.players
  expect(h.score).toBe(0)
  expect(pro.score).toBeGreaterThan(0)
  expect(casual.score+pro.score).toBeGreaterThan(1500)
  // Un bot absent du salon ne joue pas
  const solo = advance(advance(start(program,[human],0),1),2)
  expect(createBots()(solo,100000)).toBeNull()
})

test('Dernier Buzz · un joueur contre les deux bots, du salon au podium', async ({ browser, page: tv, baseURL }) => {
  await tv.setViewportSize({width:1368,height:912})
  await openStudio(tv.context(), baseURL)
  await tv.goto('/host/dashboard#dernier-buzz')
  await tv.getByLabel('Questions par manche').selectOption('1',{timeout:45000})
  await tv.getByText('Ouvrir le salon · 4 questions').click()
  await tv.waitForURL(/host\/plateau\//)
  const id = tv.url().split('/').pop()!
  const phone = await browser.newPage({viewport:{width:360,height:640}})
  try {
    await tv.getByRole('button',{name:/Ajouter .*Casual/}).click({timeout:40000})
    await tv.getByRole('button',{name:/Ajouter .*Compétitif/}).click()
    await tv.getByRole('button',{name:/Retirer .*Casual/}).click()
    await expect(tv.getByRole('button',{name:'Lancer le plateau (1)'})).toBeEnabled()
    await tv.getByRole('button',{name:/Ajouter .*Casual/}).click()
    await tv.reload()
    await expect(tv.getByRole('button',{name:'Lancer le plateau (2)'})).toBeEnabled({timeout:20000})
    await phone.goto('/plateau/'+id)
    await phone.getByPlaceholder('Ex: Titou').fill('Humain',{timeout:40000})
    await phone.getByRole('button',{name:/Rejoindre en tant que/}).click()
    await tv.getByRole('button',{name:'Lancer le plateau (3)'}).click({timeout:20000})
    for (let i=0;i<4;i++) {
      await tv.getByRole('button',{name:'Commencer'}).click()
      // Personne ne touche au téléphone : seuls les bots jouent, au buzzer comme en simultané
      if (i===1) await expect(tv.getByText(/(Casual|Compétitif) a la main/)).toBeVisible({timeout:20000})
      else await expect(tv.getByText('2 / 3 réponses')).toBeVisible({timeout:30000})
      if (i===2) {
        await expect(phone.locator('.db-choices button')).toHaveCount(4)
        await phone.locator('.db-choices button').first().click()
      } else await tv.getByRole('button',{name:'Révéler'}).click()
      await tv.getByRole('button',{name:'Continuer'}).click()
    }
    await expect(tv.getByText('Podium · 3 joueurs')).toBeVisible()
    await expect(phone.getByText('Classement final')).toBeVisible()
    const { count } = await db.from('quiz_participants').select('*',{count:'exact',head:true}).eq('game_id',id)
    expect(count,'les bots restent hors de la base').toBe(1)
  } finally {
    await phone.close()
    await db.from('quiz_games').delete().eq('id',id).eq('is_training',true).eq('current_question_sequence',PLATEAU_SEQUENCE)
  }
})

test('Dernier Buzz · quatre manches, équipes, rebond et reprise', async ({ browser, page: tv, baseURL }) => {
  await tv.setViewportSize({width:1368,height:912})
  await openStudio(tv.context(), baseURL)
  await tv.goto('/host/dashboard')
  await expect(tv.getByRole('button',{name:'Composer le plateau'})).toBeVisible({timeout:45000})
  await tv.getByRole('link',{name:'Dernier Buzz'}).click()
  await expect(tv.getByText('Ouvrir le salon · 20 questions')).toBeEnabled()
  await tv.getByLabel('Questions par manche').selectOption('3')
  await expect(tv.getByText('Ouvrir le salon · 12 questions')).toBeEnabled()
  await tv.getByLabel('Participants',{exact:true}).selectOption('1')
  await tv.getByLabel('Questions par manche').selectOption('1')
  await tv.getByLabel('Épreuve 4').selectOption('-1')
  await tv.getByPlaceholder('Question 1',{exact:true}).fill('Deux fois trois ?')
  await tv.getByPlaceholder('Bonne réponse').fill('Six')
  for(let i=1;i<=3;i++) await tv.getByPlaceholder('Leurre '+i).fill('Non '+i)
  await tv.getByText('Ouvrir le salon · 4 questions').click()
  await tv.waitForURL(/host\/plateau\//)
  const id = tv.url().split('/').pop()!
  const phones: Page[]=[]
  try {
    const pin = await tv.getByTestId('plateau-pin').innerText({timeout:40000})
    const program: Program = await tv.evaluate(key=>JSON.parse(sessionStorage.getItem(key)!).program,storageKey(id))
    const { data } = await db.from('quiz_games').select('current_question_sequence,is_training').eq('id',id).single()
    expect(data).toEqual({current_question_sequence:PLATEAU_SEQUENCE,is_training:true})
    for (const team of ['Orange','Citron']) {
      const p=await browser.newPage({viewport:{width:360,height:640}})
      phones.push(p)
      if (phones.length===1) {
        await p.goto('/')
        await p.getByPlaceholder(/Code PIN/i).fill(pin)
        await p.getByRole('button',{name:/Entrer dans le salon/}).click()
      } else await p.goto('/plateau/'+id)
      await p.getByPlaceholder('Ex: Les As').fill(team,{timeout:40000})
      // Personnage par défaut commun à tous : attendre la liste avant de valider
      if (phones.length===2) await expect(p.getByText('Pris par Orange')).toBeVisible()
      await p.getByRole('button',{name:/Rejoindre en tant que/}).click()
      await expect(p.getByText(/équipe est inscrite/)).toBeVisible()
      await expect(tv.getByText(team,{exact:true})).toBeVisible()
    }
    await tv.getByRole('button',{name:'Lancer le plateau (2)'}).click()
    const [a,b] = phones
    let score=0
    for (let i=0;i<4;i++) {
      const card = program.rounds[i].cards[0]
      await tv.getByRole('button',{name:'Commencer'}).click()
      if (i===0) {
        await expect(tv.locator('audio')).toHaveAttribute('src',card.audio!)
        await expect(tv.getByText(card.credit!,{exact:true})).toHaveCount(0)
      }
      if (i===2) {
        await expect(tv.locator('.db-memory div')).toHaveCount(9)
        await expect(tv.getByText(card.prompt)).toHaveCount(0)
        await expect(a.getByText('Mémorise la grille sur la TV')).toBeVisible()
        await tv.getByRole('button',{name:'Ouvrir les réponses'}).click()
        await expect(tv.locator('.db-memory')).toHaveCount(0)
      }
      if (i===1) {
        await expect(tv.getByRole('img',{name:'Indice illustré'})).toBeVisible()
        await b.getByRole('button',{name:'BUZZ !'}).click()
        await expect(a.getByText(/a la main/)).toBeVisible()
        await b.locator('.db-choices button').nth((card.correct+1)%4).click()
        await a.getByRole('button',{name:'BUZZ !'}).click()
      }
      await expect(a.locator('.db-choices button')).toHaveCount(4,{timeout:15000})
      await expect(a.locator('audio,video,iframe,svg')).toHaveCount(0)
      expect(await a.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1)).toBe(true)
      await a.locator('.db-choices button').nth(card.correct).click()
      if (i!==1) await b.locator('.db-choices button').nth((card.correct+1)%4).click()
      score += i===1?150:i===3?200:100
      await expect(a.getByText(score+' pts',{exact:true})).toBeVisible()
      if (i===2) {
        await tv.getByRole('button',{name:'Pause'}).click()
        await tv.reload()
        await tv.getByRole('button',{name:'Reprendre'}).click()
        await a.reload()
        await expect(a.getByText(score+' pts',{exact:true})).toBeVisible()
      }
      await tv.getByRole('button',{name:'Continuer'}).click()
    }
    await expect(tv.getByRole('heading',{name:/Bravo Orange/})).toBeVisible()
    await expect(a.getByText('Place n° 1')).toBeVisible()
    await expect(b.getByText('Place n° 2')).toBeVisible()
  } finally {
    await Promise.all(phones.map(p=>p.close()))
    await db.from('quiz_games').delete().eq('id',id).eq('is_training',true).eq('current_question_sequence',PLATEAU_SEQUENCE)
  }
})

test('Dernier Buzz · le salon, la question, la correction et le podium tiennent sur la TV de 4 à 15 joueurs', async ({ browser, baseURL }) => {
  const id = crypto.randomUUID()
  const avatars = getUniverseTheme('pop_culture').avatars // La photo fixe la hauteur des lignes
  const long = (n: number, tag: string) => (tag+' '+'Quel mot long mérite réflexion '.repeat(9)).slice(0,n)
  const card = {prompt:long(140,'Q'),choices:['a','b','c','d'].map(c=>long(55,c)),correct:0,audio:'https://example.com/x.m4a',credit:'Titre · Artiste'}
  const grid = {...card,choices:['Pomme','Kiwi','Raisin','Pizza'],memory:Array.from('🍎🥝🍇🍕🍒🍌🍍🍉🥕'),audio:undefined}
  const program = {teams:false,rounds:[card,grid,card,card].map(c=>({title:long(54,'M'),buzz:false,cards:[c]}))}
  const { data: set } = await db.from('quiz_sets').select('id').limit(1).single()
  await db.from('quiz_games').insert({id,quiz_set_id:set!.id,current_question_sequence:PLATEAU_SEQUENCE,
    is_training:true,play_mode:'live',pin_code:String(Math.floor(100000+Math.random()*900000))}).throwOnError()
  const context = await browser.newContext({baseURL})
  try {
    await openStudio(context,baseURL)
    const { data: rows } = await db.from('quiz_participants').insert(Array.from({length:15},(_,i)=>({
      game_id:id,nickname:encodeNicknameWithAvatar('Joueur au nom long '+(i+1),avatars[i].id),avatar_id:avatars[i].id,client_session_id:'layout:'+crypto.randomUUID(),
    }))).select().throwOnError()
    for (const n of [15,8,4]) {
      if (n<15) await db.from('quiz_participants').delete().eq('game_id',id).in('id',rows!.slice(n).map(p=>p.id)).throwOnError()
      for (const size of [{width:1368,height:912},{width:1920,height:1080},{width:1280,height:720}]) {
        const players = rows!.slice(0,n).map((p,i)=>({id:p.id,name:'Joueur au nom long '+(i+1),avatar:avatars[i].imageUrl,score:i*100}))
        const intro = pause(start(program,players,0),0)
        const at = (round: number, phase: 'play'|'reveal'|'podium') => ({...intro,round,phase,answers:{[players[0].id]:0}})
        const screens = {intro,play:at(0,'play'),reveal:at(0,'reveal'),memory:at(1,'reveal'),podium:at(3,'podium'),lobby:undefined}
        for (const [name,match] of Object.entries(screens)) {
          const tv = await context.newPage()
          await tv.setViewportSize(size)
          await tv.addInitScript(([k,v])=>sessionStorage.setItem(k,v),[storageKey(id),JSON.stringify({program,match})] as const)
          await tv.goto('/host/plateau/'+id)
          await expect(tv.locator('main.db-tv header')).toBeVisible({timeout:20000})
          if (name==='lobby') await expect(tv.getByRole('button',{name:`Lancer le plateau (${n})`})).toBeVisible()
          const over = await tv.evaluate(()=>document.documentElement.scrollHeight-innerHeight)
          if (process.env.E2E_SHOTS) await tv.screenshot({path:`${process.env.E2E_SHOTS}/${name}-${n}-${size.width}.png`})
          expect.soft(over,`${name} · ${n} joueurs · ${size.width}×${size.height}`).toBeLessThanOrEqual(1)
          await tv.close()
        }
      }
    }
  } finally {
    await context.close()
    await db.from('quiz_games').delete().eq('id',id).eq('is_training',true).eq('current_question_sequence',PLATEAU_SEQUENCE)
  }
})
