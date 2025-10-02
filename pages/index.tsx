// pages/index.tsx
import { useEffect, useState } from 'react'

// ---- API response types ----
type VerifyOk = { ok: true; financialStatus: string; isAuthorized: boolean }
type VerifyErr = { message: string }
type VerifyResponse = VerifyOk | VerifyErr

type RobloxUserOk = { avatarUrl: string; id: number }
type RobloxUserErr = { message: string }
type RobloxUserResponse = RobloxUserOk | RobloxUserErr

type BotStatusOk = {
  online: boolean
  presenceType: 'Offline' | 'Online' | 'InGame' | 'InStudio'
  profileUrl: string
}
type BotStatusErr = { message: string }
type BotStatusResponse = BotStatusOk | BotStatusErr

type ConfirmOk = { success: true }
type ConfirmErr = { message: string }
type ConfirmResponse = ConfirmOk | ConfirmErr

export default function ClaimWizard() {
  // wizard step
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1)

  // shared inputs
  const [orderNumber, setOrderNumber] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [username, setUsername] = useState('')

  // status / flags
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [authorized, setAuthorized] = useState(false) // NEW: true when financial_status === 'authorized'

  // roblox user
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [robloxId, setRobloxId] = useState<number | null>(null)

  // bot
  const [botOnline, setBotOnline] = useState<boolean | null>(null)
  const [botPresence, setBotPresence] = useState<'Offline'|'Online'|'InGame'|'InStudio'|null>(null)
  const [botProfileUrl, setBotProfileUrl] = useState<string | null>(null)

  function resetForm({ reloadPage = false } = { reloadPage: false }) {
    setOrderNumber('')
    setConfirmation('')
    setUsername('')
    setAvatarUrl(null)
    setRobloxId(null)
    setBotOnline(null)
    setBotPresence(null)
    setBotProfileUrl(null)
    setAuthorized(false)
    setError(null)
    setLoading(false)
    setStep(1)
    if (reloadPage) window.location.reload()
  }

  // ---- Step 1: verify order ----
  async function onVerifyOrder(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!orderNumber.trim() || !confirmation.trim() || !username.trim()) {
      setError('Please fill in Order #, Confirmation code, and Roblox username.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/verify-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: orderNumber.trim(),
          confirmation: confirmation.trim().toUpperCase(),
        }),
      })
      const json: VerifyResponse = await res.json()

      if ('message' in json) {
        // json is VerifyErr here
        setError(json.message || 'Unable to verify order.')
      } else {
        // json is VerifyOk here
        setAuthorized(!!json.isAuthorized)
        setStep(2)
      }

    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // ---- Step 2: load Roblox user on entry ----
  async function loadRobloxUser() {
    setError(null)
    setLoading(true)
    try {
      const res = await fetch(`/api/roblox-user?username=${encodeURIComponent(username.trim())}`)
      const json: RobloxUserResponse = await res.json()
      if ('avatarUrl' in json) {
        setAvatarUrl(json.avatarUrl)
        setRobloxId(json.id)
      } else {
        setError(json.message || 'Could not find that Roblox user.')
      }
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // ---- Step 3: load bot status on entry ----
  async function loadBotStatus() {
    setError(null)
    setLoading(true)
    try {
      const res = await fetch('/api/bot-status')
      const json: BotStatusResponse = await res.json()
      if ('online' in json) {
        setBotOnline(json.online)
        setBotPresence(json.presenceType)
        setBotProfileUrl(json.profileUrl)
      } else {
        setError(json.message || 'Could not load bot status.')
      }
    } catch {
      setError('Network error loading bot status.')
    } finally {
      setLoading(false)
    }
  }

  // ---- Step 4: submit claim ----
  async function submitClaim() {
    setError(null)
    if (!orderNumber.trim() || !confirmation.trim() || !username.trim()) {
      setError('Missing required fields.')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/confirm-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: orderNumber.trim(),
          confirmation: confirmation.trim().toUpperCase(),
          username: username.trim(),
        }),
      })
      const json: ConfirmResponse = await res.json()
      if ('success' in json) {
        setStep(5)
      } else {
        setError(json.message || 'Failed to submit claim.')
      }
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // when entering 2 -> fetch Roblox user; when entering 3 -> load bot status
  useEffect(() => {
    if (step === 2) loadRobloxUser()
    if (step === 3) loadBotStatus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-gray-50">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow p-6">
        <h1 className="text-2xl font-semibold mb-2">Claim Your Items</h1>
        <p className="text-sm text-gray-600 mb-6">Verify your order, confirm your Roblox account, and see the bot status.</p>

        {/* Step indicator */}
        <div className="flex items-center gap-2 text-xs mb-6">
          <StepDot active={step >= 1} label="Verify Order" />
          <div className="h-px bg-gray-200 flex-1" />
          <StepDot active={step >= 2} label="Confirm Roblox" />
          <div className="h-px bg-gray-200 flex-1" />
          <StepDot active={step >= 3} label="Bot Status" />
          <div className="h-px bg-gray-200 flex-1" />
          <StepDot active={step >= 4} label="Confirm & Submit" />
          <div className="h-px bg-gray-200 flex-1" />
          <StepDot active={step >= 5} label="Done" />
        </div>

        {/* ---- STEP 1 ---- */}
        {step === 1 && (
          <form onSubmit={onVerifyOrder} className="space-y-4">
            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Order #</label>
                <input
                  inputMode="numeric"
                  pattern="[0-9]*"
                  className="w-full rounded-lg border px-3 py-2 outline-none focus:ring-2 focus:ring-black/10"
                  placeholder="e.g., 1003"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Confirmation Code</label>
                <input
                  className="w-full rounded-lg border px-3 py-2 uppercase tracking-wider outline-none focus:ring-2 focus:ring-black/10"
                  placeholder="e.g., EKEDA4DIH"
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value.toUpperCase())}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Roblox Username</label>
                <input
                  className="w-full rounded-lg border px-3 py-2 outline-none focus:ring-2 focus:ring-black/10"
                  placeholder="Your Roblox account name"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
            </div>
            {error && <Alert type="error" text={error} />}
            <div className="flex gap-2">
              <button
                type="submit"
                className={'rounded-lg bg-black text-white px-4 py-2 font-medium ' + (loading ? 'opacity-60' : 'hover:bg-black/90')}
                disabled={loading}
              >
                {loading ? 'Checking…' : 'Continue'}
              </button>
            </div>
          </form>
        )}

        {/* ---- STEP 2 ---- */}
        {step === 2 && (
          <div className="space-y-5">
            {/* Pending-review banner if authorized */}
            {authorized && (
              <div className="rounded-xl border border-yellow-300 bg-yellow-50 p-3 text-sm">
                <div className="font-medium">Payment pending review</div>
                We’ve received your authorization and recorded your claim. We’ll finalize fulfillment once payment is approved.
              </div>
            )}

            <div className="flex items-center gap-4">
              <img
                src={avatarUrl || ''}
                alt={username}
                className="w-20 h-20 rounded-full border object-cover"
              />
              <div>
                <div className="font-medium">{username}</div>
                <div className="text-xs text-gray-500">User ID: {robloxId ?? '—'}</div>
              </div>
            </div>

            {error && <Alert type="error" text={error} />}

            <div className="flex gap-2">
              <button className="rounded-lg border px-4 py-2" onClick={() => setStep(1)}>
                Back
              </button>
              <button
                className={'rounded-lg bg-black text-white px-4 py-2 font-medium ' + (loading ? 'opacity-60' : 'hover:bg-black/90')}
                disabled={loading}
                onClick={() => setStep(3)}
              >
                Yes, that’s me
              </button>
            </div>
          </div>
        )}

        {/* ---- STEP 3 ---- */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="rounded-lg border p-4">
              <div className="text-sm text-gray-700 mb-2">Delivery Bot</div>
              <div className="flex items-center gap-2">
                <span
                  className={
                    'inline-flex items-center gap-2 text-sm font-medium ' +
                    (botOnline ? 'text-green-600' : 'text-gray-600')
                  }
                >
                  <span className={'inline-block w-2.5 h-2.5 rounded-full ' + (botOnline ? 'bg-green-500' : 'bg-gray-400')} />
                  {botPresence ?? 'Loading…'}
                </span>
                {botProfileUrl && (
                  <a href={botProfileUrl} target="_blank" rel="noreferrer" className="ml-auto underline">
                    View Bot Profile
                  </a>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Send a friend request to the bot and join its game session to receive your items.
              </p>
            </div>

            {error && <Alert type="error" text={error} />}

            <div className="flex gap-2">
              <button className="rounded-lg border px-4 py-2" onClick={() => setStep(2)}>
                Back
              </button>
              <button
                className={'rounded-lg bg-black text-white px-4 py-2 font-medium ' + (loading ? 'opacity-60' : 'hover:bg-black/90')}
                onClick={() => setStep(4)}
              >
                Next
              </button>
            </div>
          </div>
        )}

        {/* ---- STEP 4 ---- */}
        {step === 4 && (
          <div className="space-y-5">
            {/* Repeat pending-review banner for clarity */}
            {authorized && (
              <div className="rounded-xl border border-yellow-300 bg-yellow-50 p-3 text-sm">
                <div className="font-medium">Payment pending review</div>
                Your claim will be processed after payment approval. No action needed from you.
              </div>
            )}

            <div className="flex items-center gap-4">
              <img
                src={avatarUrl || ''}
                alt={username}
                className="w-28 h-28 rounded-full border object-cover"
              />
              <div>
                <div className="text-xl font-medium">{username}</div>
                <div className="text-xs text-gray-500">User ID: {robloxId ?? '—'}</div>
                {botProfileUrl && (
                  <div className="mt-2">
                    <a href={botProfileUrl} target="_blank" rel="noreferrer" className="underline text-sm">
                      Open Bot Profile
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className="text-sm text-gray-600">
              Confirm the Roblox account above and press <strong>Confirm & Submit Claim</strong> to complete your request.
            </div>

            {error && <Alert type="error" text={error} />}

            <div className="flex gap-2">
              <button className="rounded-lg border px-4 py-2" onClick={() => setStep(3)}>
                Back
              </button>
              <button
                className={'rounded-lg bg-green-600 text-white px-4 py-2 font-medium ' + (loading ? 'opacity-60' : 'hover:bg-green-700')}
                disabled={loading}
                onClick={submitClaim}
              >
                {loading ? 'Submitting…' : 'Confirm & Submit Claim'}
              </button>
            </div>
          </div>
        )}

        {/* ---- STEP 5 ---- */}
        {step === 5 && (
          <div className="space-y-4">
            <div className="text-green-700 bg-green-50 rounded-lg px-3 py-2 text-sm">
              Claim submitted! We’ll deliver your items shortly.
            </div>
            <div className="text-sm text-gray-600">
              If you haven’t already, send a friend request to the bot so we can trade you the items.
            </div>
            <div className="flex gap-2">
              <button className="rounded-lg border px-4 py-2" onClick={() => setStep(4)}>
                Back to Bot Profile
              </button>
              <button className="rounded-lg border px-4 py-2" onClick={() => resetForm()}>
                Create new claim
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}

// ---- small UI helpers ----
function StepDot({ active, label }: { active: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className={'w-2.5 h-2.5 rounded-full ' + (active ? 'bg-black' : 'bg-gray-300')} />
      <span className={'text-gray-600 ' + (active ? 'font-medium' : '')}>{label}</span>
    </div>
  )
}

function Alert({ type, text }: { type: 'ok' | 'error'; text: string }) {
  return (
    <div
      className={
        'rounded-lg px-3 py-2 text-sm ' +
        (type === 'ok' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700')
      }
    >
      {text}
    </div>
  )
}
