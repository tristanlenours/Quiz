import { openStudio } from './studio'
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

test('Dernier Buzz · quatre manches, équipes, rebond et reprise', async ({ browser, page: tv, baseURL }) => {
  await tv.setViewportSize({width:1368,height:912})
  await openStudio(tv.context(), baseURL)
  await tv.goto('/host/dashboard')
  await tv.getByRole('button',{name:'Composer le plateau'}).click({timeout:45000})
  await expect(tv.getByText('Ouvrir le salon · 40 questions')).toBeEnabled()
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
