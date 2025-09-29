// pages/api/bot-status.ts
import type { NextApiRequest, NextApiResponse } from 'next'

type BotStatusResponse =
  | { online: boolean; presenceType: 'Offline'|'Online'|'InGame'|'InStudio'; profileUrl: string }
  | { message: string }

const ROBLOX_COOKIE = process.env.ROBLOX_COOKIE // .ROBLOSECURITY=...
const BOT_USER_ID = process.env.ROBLOX_BOT_USER_ID || process.env.ROBLOX_USERID // supports either env name

async function getCsrf(): Promise<string> {
  if (!ROBLOX_COOKIE) throw new Error('ROBLOX_COOKIE not set')
  const res = await fetch('https://auth.roblox.com/v2/logout', {
    method: 'POST',
    headers: { 'Cookie': `.ROBLOSECURITY=${ROBLOX_COOKIE}` },
  })
  const token = res.headers.get('x-csrf-token')
  if (!token) throw new Error('Failed to obtain X-CSRF-Token')
  return token
}

async function getPresence(userId: string) {
  const token = await getCsrf()
  const res = await fetch('https://presence.roblox.com/v1/presence/users', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-csrf-token': token,
      'Cookie': `.ROBLOSECURITY=${ROBLOX_COOKIE}`,
    },
    body: JSON.stringify({ userIds: [Number(userId)] }),
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Presence failed: ${res.status} ${text}`)
  }
  return res.json() as Promise<{ userPresences: Array<{ userPresenceType: number }> }>
}

export default async function handler(req: NextApiRequest, res: NextApiResponse<BotStatusResponse>) {
  try {
    if (!BOT_USER_ID) {
      return res.status(200).json({ message: 'ROBLOX_BOT_USER_ID (or ROBLOX_USERID) not configured.' })
    }
    if (!ROBLOX_COOKIE) {
      return res.status(200).json({ message: 'ROBLOX_COOKIE not configured.' })
    }

    const presence = await getPresence(BOT_USER_ID)
    const t = presence?.userPresences?.[0]?.userPresenceType ?? 0
    let label: 'Offline'|'Online'|'InGame'|'InStudio' = 'Offline'
    if (t === 1) label = 'Online'
    else if (t === 2) label = 'InGame'
    else if (t === 3) label = 'InStudio'

    return res.status(200).json({
      online: t !== 0,
      presenceType: label,
      profileUrl: `https://www.roblox.com/users/${BOT_USER_ID}/profile`,
    })
  } catch (err: any) {
    console.error('bot-status error:', err)
    return res.status(500).json({ message: 'Failed to load bot status.' })
  }
}
