// pages/api/verify-order.ts
import type { NextApiRequest, NextApiResponse } from 'next'

type VerifyResponse = { ok: true } | { message: string }

const SHOP_DOMAIN = process.env.SHOPIFY_STORE_DOMAIN!
const ADMIN_TOKEN = process.env.SHOPIFY_ACCESS_TOKEN!
const API_VERSION = process.env.SHOPIFY_API_VERSION || '2025-07'

async function shopifyGet<T = any>(path: string) {
  const url = `https://${SHOP_DOMAIN}/admin/api/${API_VERSION}${path}`
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'X-Shopify-Access-Token': ADMIN_TOKEN,
      'Content-Type': 'application/json',
    },
  })
  const text = await res.text()
  let json: any = null
  try { json = text ? JSON.parse(text) : null } catch {}
  console.log('⬅️ Shopify raw response:', res.status, text)
  if (!res.ok) throw new Error(`Shopify GET ${path} failed: ${res.status} ${text}`)
  return (json ?? {}) as T
}

export default async function handler(req: NextApiRequest, res: NextApiResponse<VerifyResponse>) {
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', ['POST'])
      return res.status(405).json({ message: 'Method Not Allowed' })
    }
    const { orderNumber, confirmation } = (req.body ?? {}) as {
      orderNumber?: string
      confirmation?: string
    }
    if (!orderNumber || !confirmation) {
      return res.status(400).json({ message: 'orderNumber and confirmation are required.' })
    }

    const nameParam = encodeURIComponent(`#${orderNumber}`)
    const fields = ['id','name','financial_status','fulfillment_status','confirmation_number'].join(',')
    const path = `/orders.json?name=${nameParam}&status=any&fields=${fields}`
    console.log('➡️ Fetching Shopify URL:', `https://${SHOP_DOMAIN}/admin/api/${API_VERSION}${path}`)

    const orderResp = await shopifyGet<{ orders: any[] }>(path)
    const orders = orderResp?.orders ?? []
    if (orders.length === 0) return res.status(200).json({ message: 'Order does not exist.' })

    const order = orders[0]
    if (order.financial_status !== 'paid') {
      return res.status(200).json({ message: 'Order not paid yet.' })
    }
    if (order.fulfillment_status === 'fulfilled') {
      return res.status(200).json({ message: 'Order already fulfilled.' })
    }

    const provided = String(confirmation).trim().toUpperCase()
    const actual = typeof order.confirmation_number === 'string'
      ? order.confirmation_number.trim().toUpperCase()
      : ''

    if (!actual) return res.status(200).json({ message: 'Confirmation code unavailable for this order.' })
    if (provided !== actual) return res.status(200).json({ message: 'Confirmation code does not match this order.' })

    return res.status(200).json({ ok: true })
  } catch (err: any) {
    console.error('verify-order error:', err)
    return res.status(500).json({ message: 'Internal server error' })
  }
}
