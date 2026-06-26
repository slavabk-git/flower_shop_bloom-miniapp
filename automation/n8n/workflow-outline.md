# Workflow Outline: Bloom Order Created

## Nodes

1. **Webhook**
   - Method: `POST`
   - Path: `bloom-order-created`
   - Response: immediately return `200 OK`

2. **IF / Code check secret**
   - Read header: `X-Bloom-Webhook-Secret`
   - Compare with secret stored in n8n credentials/env.
   - If invalid: stop workflow.

3. **Set / Edit Fields**
   - Prepare fields for table:
     - order id
     - customer name
     - phone
     - delivery date
     - delivery window
     - address
     - items text
     - subtotal
     - discount
     - promo code
     - total
     - created at

4. **Telegram**
   - Send admin message:
     - New Bloom order
     - client name and phone
     - delivery date/window
     - items
     - total

5. **Google Sheets**
   - Append row to `Bloom Orders` sheet.

## Portfolio value

This shows a real automation chain:

`Telegram Mini App -> Backend -> PostgreSQL -> n8n -> Telegram + Google Sheets`
