// pages/api/verify-order.ts
import type { NextApiRequest, NextApiResponse } from 'next'

type VerifyOk = { ok: true; financialStatus: string; isAuthorized: boolean }
type VerifyErr = { message: string }
type VerifyResponse = VerifyOk | VerifyErr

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
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Shopify GET ${url} failed: ${res.status} ${text}`)
  }
  return (await res.json()) as T
}

export default async function handler(req: NextApiRequest, res: NextApiResponse<VerifyResponse>) {
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', ['POST'])
      return res.status(405).json({ message: `Method ${req.method} Not Allowed` })
    }

    const { orderNumber, confirmation } = req.body as {
      orderNumber?: string
      confirmation?: string
    }

    if (!orderNumber) return res.status(400).json({ message: 'Missing order number.' })
    if (!confirmation) return res.status(400).json({ message: 'Missing confirmation code.' })

    const nameParam = encodeURIComponent(`#${orderNumber}`)
    const fields = ['id','name','financial_status','fulfillment_status','confirmation_number'].join(',')
    const path = `/orders.json?name=${nameParam}&status=any&fields=${fields}`

    const orderResp = await shopifyGet<{ orders: any[] }>(path)
    const orders = orderResp?.orders ?? []
    if (orders.length === 0) return res.status(200).json({ message: 'Order does not exist.' })

    const order = orders[0]

    // NEW: allow authorized if flag is enabled
    const allowAuthorized = (process.env.ALLOW_AUTHORIZED_CLAIMS || 'false').toLowerCase() === 'true'
    const fin = String(order.financial_status || '').toLowerCase()
    const isPaidEnough =
      fin === 'paid' ||
      fin === 'captured' ||           // harmless extra; Shopify usually uses 'paid'
      (allowAuthorized && fin === 'authorized')

    if (!isPaidEnough) {
      return res.status(200).json({ message: 'Order not paid yet.' })
    }

    if (order.fulfillment_status === 'fulfilled') {
      return res.status(200).json({ message: 'Order already fulfilled.' })
    }

    const provided = String(confirmation).trim().toUpperCase()
    const actual =
      typeof order.confirmation_number === 'string'
        ? order.confirmation_number.trim().toUpperCase()
        : ''

    if (!actual) return res.status(200).json({ message: 'Confirmation code unavailable for this order.' })
    if (provided !== actual) return res.status(200).json({ message: 'Confirmation code does not match this order.' })

    return res.status(200).json({
      ok: true,
      financialStatus: fin,
      isAuthorized: fin === 'authorized',
    })
  } catch (err: any) {
    console.error('verify-order error:', err)
    return res.status(500).json({ message: 'Internal server error' })
  }
}