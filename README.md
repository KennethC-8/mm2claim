# MM2MARTS — Order Verification & Claim Portal

A full-stack order verification and fulfillment portal built for **MM2MARTS** (Shopify e-commerce storefront), deployed live on Vercel at **[mm2claim-green.vercel.app](https://mm2claim-green.vercel.app)**.

## Impact
- **3,300+ authentication requests** processed across **3,500+ completed orders**
- **70% reduction in fraudulent claims** through automated Shopify order validation
- Supports a **99.9% customer satisfaction rate** by streamlining post-purchase fulfillment

## What It Does
- **Order Verification:** Validates customer order numbers and details directly against the Shopify Admin API (`read_orders` scope) before allowing a claim to proceed.
- **Claim Submission & Fulfillment Routing:** Captures customer delivery details, prevents duplicate or unauthorized claims, and routes verified orders to the fulfillment workflow.
- **Production Deployment:** Hosted on Vercel with environment-scoped API credentials and responsive Tailwind CSS UI.

## Tech Stack
- **Frontend:** Next.js, React, TypeScript, Tailwind CSS
- **Backend & APIs:** Next.js API Routes, Shopify Admin API, Node.js
- **Deployment:** Vercel

## Local Setup

1. Clone the repository and install dependencies:
   ```bash
   npm install

2. Create a `.env.local` file in the project root with your Shopify Admin API credentials:
   ```env
   SHOPIFY_SHOP_DOMAIN=your-store.myshopify.com
   SHOPIFY_ACCESS_TOKEN=your_read_orders_access_token

3. Run the development server:
   ```bash
   npm run dev
   ```
