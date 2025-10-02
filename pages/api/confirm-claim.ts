// pages/api/confirm-claim.ts
import type { NextApiRequest, NextApiResponse } from 'next'

type ResponseData = { success: true } | { message: string }

const SHOP_DOMAIN = process.env.SHOPIFY_STORE_DOMAIN!
const ADMIN_TOKEN = process.env.SHOPIFY_ACCESS_TOKEN!
const API_VERSION = process.env.SHOPIFY_API_VERSION || '2025-07'
const DISCORD_WEBHOOK = process.env.DISCORD_WEBHOOK!

async function shopifyGet<T = any>(path: string) {
  const url = `https://${SHOP_DOMAIN}/admin/api/${API_VERSION}${path}`
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'X-Shopify-Access-Token': ADMIN_TOKEN,
      'Content-Type': 'application/json',
    },
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Shopify GET ${url} failed: ${res.status} ${text}`)
  }
  return (await res.json()) as T
}

export default async function handler(req: NextApiRequest, res: NextApiResponse<ResponseData>) {
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', ['POST'])
      return res.status(405).json({ message: `Method ${req.method} Not Allowed` })
    }

    const { orderNumber, confirmation, username } = req.body as {
      orderNumber?: string
      confirmation?: string
      username?: string
    }

    if (!orderNumber) return res.status(400).json({ message: 'Missing order number.' })
    if (!confirmation) return res.status(400).json({ message: 'Missing confirmation code.' })
    if (!username) return res.status(400).json({ message: 'Missing Roblox username.' })

    // Verify order again (defense-in-depth)
    const nameParam = encodeURIComponent(`#${orderNumber}`)
    const fields = ['id','name','financial_status','fulfillment_status','confirmation_number'].join(',')
    const path = `/orders.json?name=${nameParam}&status=any&fields=${fields}`

    const orderResp = await shopifyGet<{ orders: any[] }>(path)
    const orders = orderResp?.orders ?? []
    if (orders.length === 0) return res.status(200).json({ message: 'Order does not exist.' })

    const order = orders[0]

    // NEW: allow authorized if flag is enabled
    // After you've found `order`:
const fin = String(order.financial_status || '').toLowerCase()

// Allow "authorized" if the flag is on
const allowAuthorized =
  (process.env.ALLOW_AUTHORIZED_CLAIMS || 'false').toLowerCase() === 'true'

const isPaidEnough =
  fin === 'paid' ||
  fin === 'captured' ||
  (allowAuthorized && fin === 'authorized')

if (!isPaidEnough) return res.status(200).json({ message: 'Order not paid yet.' })
if (order.fulfillment_status === 'fulfilled') {
  return res.status(200).json({ message: 'Order already fulfilled.' })
}

// Confirm code check
const provided = String(confirmation).trim().toUpperCase()
const actual =
  typeof order.confirmation_number === 'string'
    ? order.confirmation_number.trim().toUpperCase()
    : ''

if (!actual) return res.status(200).json({ message: 'This order has no confirmation code available.' })
if (provided !== actual) return res.status(200).json({ message: 'Confirmation code does not match this order.' })

// --- Discord embed (reuse the same `fin`) ---
const statusTag = fin === 'authorized' ? ' (Pending Review)' : ''
const embed = {
  embeds: [
    {
      title: 'New Claim Request',
      color: fin === 'authorized' ? 0xf1c40f : 0x58d68d, // yellow if pending review, green otherwise
      fields: [
        { name: 'Order #', value: `#${orderNumber}`, inline: true },
        { name: 'Roblox Username', value: username, inline: true },
        { name: 'Financial Status', value: fin + statusTag, inline: true },
        { name: 'Fulfillment Status', value: String(order.fulfillment_status || 'none'), inline: true },
      ],
      timestamp: new Date().toISOString(),
    },
  ],
}


    const discordRes = await fetch(DISCORD_WEBHOOK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(embed),
    })

    if (!discordRes.ok) {
      const text = await discordRes.text()
      console.error('Discord webhook failed:', discordRes.status, text)
      return res.status(500).json({ message: 'Discord webhook failed' })
    }

    return res.status(200).json({ success: true })
  } catch (err: any) {
    console.error('confirm-claim error:', err)
    return res.status(500).json({ message: 'Internal server error' })
  }
}
