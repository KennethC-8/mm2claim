import React, { useState } from 'react'

type VerifyOk = { ok: true; financialStatus: string; isAuthorized: boolean }
type VerifyErr = { message: string }
type VerifyResponse = VerifyOk | VerifyErr

export default function ClaimForm() {
  const [orderNumber, setOrderNumber] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [username, setUsername] = useState('')

  const [verifyResult, setVerifyResult] = useState<VerifyResponse | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitMsg, setSubmitMsg] = useState<string | null>(null)

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault()
    setSubmitMsg(null)
    setVerifyResult(null)

    const res = await fetch('/api/verify-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderNumber, confirmation }),
    })
    const data: VerifyResponse = await res.json()
    setVerifyResult(data)
  }

  async function handleSubmitClaim(e: React.FormEvent) {
    e.preventDefault()
    if (!verifyResult || 'message' in verifyResult) return
    setSubmitting(true)
    setSubmitMsg(null)
    try {
      const res = await fetch('/api/confirm-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber, confirmation, username }),
      })
      const json = await res.json()
      if (res.ok && json?.success) {
        setSubmitMsg('Claim submitted. If payment is still under review, we’ll process after approval.')
      } else {
        setSubmitMsg(json?.message || 'There was an error submitting your claim.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const verifiedOk = !!verifyResult && 'ok' in verifyResult && verifyResult.ok
  const isAuthorized = verifiedOk && (verifyResult as VerifyOk).isAuthorized

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <h1 className="text-2xl font-semibold">Claim Your Order</h1>

      {/* Pending-review banner (only when financial_status === authorized) */}
      {isAuthorized && (
        <div className="rounded-xl border border-yellow-300 bg-yellow-50 p-3 text-sm">
          <div className="font-medium">Payment pending review</div>
          <div>
            We’ve received your authorization and your claim is recorded. We’ll finalize fulfillment
            once payment is approved. No action needed from you.
          </div>
        </div>
      )}

      {/* Error banner */}
      {verifyResult && 'message' in verifyResult && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm">
          <div className="font-medium">Unable to verify</div>
          <div>{verifyResult.message}</div>
        </div>
      )}

      {/* Step 1: Verify */}
      <form onSubmit={handleVerify} className="space-y-3">
        <div>
          <label className="block text-sm font-medium">Order Number</label>
          <input
            className="mt-1 w-full rounded-lg border px-3 py-2"
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="#1234"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium">Confirmation Code</label>
          <input
            className="mt-1 w-full rounded-lg border px-3 py-2"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            required
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-black px-4 py-2 text-white"
        >
          Verify
        </button>
      </form>

      {/* Step 2: Claim details (enabled only after verify ok) */}
      <form onSubmit={handleSubmitClaim} className="space-y-3">
        <fieldset disabled={!verifiedOk || submitting} className="space-y-3">
          <div>
            <label className="block text-sm font-medium">Roblox Username</label>
            <input
              className="mt-1 w-full rounded-lg border px-3 py-2"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Your Roblox username"
              required
            />
          </div>

          {/* Authorized status badge */}
          {isAuthorized && (
            <div className="text-xs text-slate-600">
              Status:{' '}
              <span className="inline-flex items-center rounded-full border px-2 py-0.5">
                Authorized • pending review
              </span>
            </div>
          )}

          <button
            type="submit"
            className="rounded-lg bg-black px-4 py-2 text-white disabled:opacity-50"
          >
            {submitting ? 'Submitting…' : 'Submit Claim'}
          </button>
        </fieldset>
      </form>

      {/* Submission message */}
      {submitMsg && (
        <div className="rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm">
          {submitMsg}
        </div>
      )}
    </div>
  )
}
