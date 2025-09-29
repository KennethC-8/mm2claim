# MM2MARTS Patch (Env + Title)
This patch wires your provided credentials and sets a brand title.

Updated files:
- `.env.local`
- `pages/index.tsx` (adds `<title>MM2MARTS | Claim Portal</title>` if not present)

**Important:**
- Admin API host should be `mm2marts.myshopify.com` (not your custom `mm2marts.com`) for the Shopify Admin API verification calls.
- `SHOPIFY_ACCESS_TOKEN` must have `read_orders` scope.
- Add your `.ROBLOSECURITY` to `ROBLOX_COOKIE` privately on your server/PC for `accept-friends.js`.

Apply the patch by copying these files into your project root.
