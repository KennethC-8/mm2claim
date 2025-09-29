// pages/api/validate-order.ts
import type { NextApiRequest, NextApiResponse } from 'next'

type ValidationResponse = {
  valid: boolean
  message?: string
}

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

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ValidationResponse>
) {
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', ['POST'])
      return res.status(405).json({ valid: false, message: 'Method Not Allowed' })
    }

    const { orderNumber, email, confirmation } = (req.body ?? {}) as {
      orderNumber?: string
      email?: string
      confirmation?: string
    }
    console.log('🔍 validate-order body:', { orderNumber, email, confirmation })

    if (!orderNumber) return res.status(400).json({ valid: false, message: 'Missing order number.' })

    // Ask Shopify Orders API for key fields available without read_customers
    const nameParam = encodeURIComponent(`#${orderNumber}`)
    const fields = [
      'id',
      'name',
      'financial_status',
      'fulfillment_status',
      'email',
      'contact_email',
      'confirmation_number',
    ].join(',')
    const path = `/orders.json?name=${nameParam}&status=any&fields=${fields}`
    console.log('➡️ Fetching Shopify URL:', `https://${SHOP_DOMAIN}/admin/api/${API_VERSION}${path}`)

    const orderResp = await shopifyGet<{ orders: any[] }>(path)
    const orders = orderResp?.orders ?? []
    if (orders.length === 0) {
      return res.status(200).json({ valid: false, message: 'Order does not exist.' })
    }

    const order = orders[0]
    console.log(
      '✅ Found order:',
      order.id,
      'financial_status:',
      order.financial_status,
      'fulfillment_status:',
      order.fulfillment_status,
      'email:',
      order.email,
      'contact_email:',
      order.contact_email,
      'confirmation_number:',
      order.confirmation_number
    )

    // Basic checks
    // Allow claims if order is paid/captured OR (authorized and ALLOW_AUTHORIZED_CLAIMS=true)
    const allowAuthorized = (process.env.ALLOW_AUTHORIZED_CLAIMS || 'false').toLowerCase() === 'true'
    const fin = (order.financial_status || '').toLowerCase()
    if (!(fin === 'paid' || fin === 'captured' || (allowAuthorized && fin === 'authorized'))) {
      return res
        .status(200)
        .json({ valid: false, message: `Order not paid yet (status: ${order.financial_status}).` })}

    if (order.fulfillment_status === 'fulfilled') {
      return res.status(200).json({ valid: false, message: 'Order already fulfilled.' })
    }

    // Use order.email or contact_email if present
    const orderEmail: string | null =
      (typeof order.email === 'string' && order.email) ||
      (typeof order.contact_email === 'string' && order.contact_email) ||
      null

    // 1) If email is available, require email to match
    if (orderEmail) {
      if (!email) {
        return res.status(400).json({ valid: false, message: 'Missing email.' })
      }
      if (orderEmail.toLowerCase() !== email.toLowerCase()) {
        return res.status(200).json({ valid: false, message: 'Email does not match this order.' })
      }
      return res.status(200).json({ valid: true })
    }

    // 2) If email not available (likely protected/redacted), allow confirmation code fallback
    if (typeof order.confirmation_number === 'string') {
      if (!confirmation) {
        return res.status(200).json({
          valid: false,
          message: 'Order email not available for this order. Provide confirmation code to verify.',
        })
      }
      if (order.confirmation_number !== confirmation) {
        return res.status(200).json({ valid: false, message: 'Confirmation code does not match this order.' })
      }
      return res.status(200).json({ valid: true })
    }

    // 3) No usable identifier; fail gracefully
    return res.status(200).json({
      valid: false,
      message: 'Unable to verify this order with the available data.',
    })
  } catch (err: any) {
    console.error('❌ validate-order error:', err)
    return res.status(500).json({ valid: false, message: 'Internal server error.' })
  }
}
