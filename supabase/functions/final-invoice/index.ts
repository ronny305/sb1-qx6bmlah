import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const FL_SALES_TAX_RATE = 0.07
const FROM_ADDRESS = 'One Stop Production Rentals <noreply@onestopproductionrentals.com>'
const DEFAULT_ADMIN_EMAILS = 'ONESTOPSUPPLIESMIAMI@gmail.com,caymana@gmail.com,fodaleinc@mac.com'

interface InvoiceLine {
  quantity: number | string
  description: string
  days: number | string
  rate: number | null
  total: number
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

const escapeHtml = (value: unknown) =>
  String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

const money = (value: number) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD' })

const formatDate = (dateString: string) => {
  const [year, month, day] = dateString.split('T')[0].split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' })
}

const getItemDays = (days: unknown, rentalDays: number) => {
  const value = Math.floor(Number(days))
  return value >= 1 ? Math.min(value, rentalDays) : rentalDays
}

const toBase64 = (buffer: ArrayBuffer) => {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i += 16384) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 16384)))
  }
  return btoa(binary)
}

const renderSection = (title: string, totalLabel: string, lines: InvoiceLine[], emptyRows = 0) => {
  const total = lines.reduce((sum, l) => sum + l.total, 0)
  const rows = lines.map(l => `
    <tr>
      <td class="c">${escapeHtml(l.quantity)}</td>
      <td>${l.description}</td>
      <td class="c">${escapeHtml(l.days)}</td>
      <td class="r">${l.rate === null ? '' : money(l.rate)}</td>
      <td class="r">${money(l.total)}</td>
    </tr>`).join('')
  const blanks = Array.from({ length: emptyRows }, () => '<tr class="blank"><td></td><td></td><td></td><td></td><td></td></tr>').join('')
  return `
    <tr class="section"><td colspan="5">${title}</td></tr>
    ${rows}${blanks}
    <tr class="subtotal"><td colspan="4">${totalLabel}</td><td class="r">${money(total)}</td></tr>`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const docRaptorApiKey = Deno.env.get('DOCRAPTOR_API_KEY')
    const resendApiKey = Deno.env.get('RESEND_API_KEY')
    if (!supabaseUrl || !serviceKey || !docRaptorApiKey || !resendApiKey) {
      throw new Error('Missing required environment variables')
    }
    const supabase = createClient(supabaseUrl, serviceKey)

    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
    const { data: userData } = await supabase.auth.getUser(token)
    const user = userData?.user
    const { data: profile } = user
      ? await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
      : { data: null }
    if (!user || profile?.role !== 'admin') {
      return json({ error: 'Not authorized' }, 403)
    }

    const payload = await req.json().catch(() => ({}))
    const quoteId = payload?.quoteRequestId
    const action = payload?.action
    if (typeof quoteId !== 'string' || !/^[0-9a-f-]{36}$/i.test(quoteId) || (action !== 'download' && action !== 'send')) {
      return json({ error: 'Invalid request' }, 400)
    }

    const { data: record, error: recordError } = await supabase.from('quote_requests').select('*').eq('id', quoteId).maybeSingle()
    if (recordError || !record) {
      return json({ error: 'Quote request not found' }, 404)
    }
    if (record.is_deleted) {
      return json({ error: 'This quote has been deleted' }, 400)
    }
    if (record.status !== 'returned' && record.status !== 'completed') {
      return json({ error: 'Invoices are only available for Returned or Completed orders' }, 400)
    }

    const { data: invoiceNumber, error: numberError } = await supabase.rpc('assign_invoice_number', { quote_id: quoteId })
    if (numberError || !invoiceNumber) {
      throw new Error('Could not assign an invoice number')
    }

    const start = new Date(record.start_date)
    const end = new Date(record.end_date)
    const rentalDays = Math.max(1, Math.floor((end.getTime() - start.getTime()) / 86400000) - 1)

    const items: { quantity: number; days?: number; equipment: { id: number } }[] = Array.isArray(record.items) ? record.items : []
    const equipmentIds = items.map(i => i.equipment?.id).filter(Boolean)
    const { data: equipmentData, error: equipmentError } = equipmentIds.length
      ? await supabase.from('equipment').select('id, name, price_per_unit, units_per_item').in('id', equipmentIds)
      : { data: [], error: null }
    if (equipmentError) throw new Error('Failed to load equipment')
    const equipmentMap = new Map((equipmentData || []).map(e => [e.id, e]))

    const productionLines: InvoiceLine[] = []
    for (const item of items) {
      const equipment = equipmentMap.get(item.equipment?.id)
      if (!equipment) continue
      const unitsPerItem = equipment.units_per_item || 1
      const rate = unitsPerItem * (equipment.price_per_unit || 0)
      const days = getItemDays(item.days, rentalDays)
      productionLines.push({
        quantity: item.quantity,
        description: escapeHtml(equipment.name) + (unitsPerItem > 1 ? ` <span class="muted">(${unitsPerItem} units each)</span>` : ''),
        days,
        rate,
        total: item.quantity * rate * days,
      })
    }

    const additionalItems: Record<string, unknown>[] = Array.isArray(record.additional_items) ? record.additional_items : []
    for (const item of additionalItems) {
      const unitsPerItem = Number(item.unitsPerItem) || 1
      const quantity = Number(item.quantity) || 0
      const rate = unitsPerItem * (Number(item.pricePerUnit) || 0)
      const days = getItemDays(item.days, rentalDays)
      const description = item.description ? ` <span class="muted">- ${escapeHtml(item.description)}</span>` : ''
      productionLines.push({
        quantity,
        description: escapeHtml(item.name) + (unitsPerItem > 1 ? ` <span class="muted">(${unitsPerItem} units each)</span>` : '') + description,
        days,
        rate,
        total: quantity * rate * days,
      })
    }

    const [{ data: returnRecord, error: returnError }, { data: returnItems, error: returnItemsError }] = await Promise.all([
      supabase.from('quote_returns').select('charges_taxable').eq('quote_request_id', quoteId).maybeSingle(),
      supabase.from('quote_return_items').select('equipment_name, quantity_damaged, quantity_missing, issue_description, charge_amount').eq('quote_request_id', quoteId),
    ])
    if (returnError || returnItemsError) throw new Error('Failed to load loss and damage charges')

    const ldLines: InvoiceLine[] = (returnItems || [])
      .filter(i => (i.quantity_damaged > 0 || i.quantity_missing > 0) && Number(i.charge_amount) > 0)
      .map(i => {
        const parts = [i.quantity_damaged > 0 ? `${i.quantity_damaged} damaged` : '', i.quantity_missing > 0 ? `${i.quantity_missing} missing` : ''].filter(Boolean).join(', ')
        const note = i.issue_description ? ` - ${escapeHtml(i.issue_description)}` : ''
        return {
          quantity: i.quantity_damaged + i.quantity_missing,
          description: `${escapeHtml(i.equipment_name)} <span class="muted">(${parts})${note}</span>`,
          days: '',
          rate: null,
          total: Number(i.charge_amount),
        }
      })

    const rentalTotal = productionLines.reduce((s, l) => s + l.total, 0)
    const ldCharges = ldLines.reduce((s, l) => s + l.total, 0)
    const isTaxExempt = record.is_tax_exempt === true
    const discount = Math.min(Number(record.discount_amount) || 0, rentalTotal)
    const rentalTax = isTaxExempt ? 0 : (rentalTotal - discount) * FL_SALES_TAX_RATE
    const ldTax = (returnRecord?.charges_taxable ?? true) && !isTaxExempt ? ldCharges * FL_SALES_TAX_RATE : 0
    const salesTax = rentalTax + ldTax
    const total = rentalTotal + ldCharges
    const amountDue = total - discount + salesTax

    const invoiceDate = new Date().toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'numeric', day: 'numeric', year: 'numeric' })
    const detailRow = (label: string, value: unknown) =>
      `<tr><td class="label">${label}</td><td>${escapeHtml(value) || '&nbsp;'}</td></tr>`

    const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>Invoice ${escapeHtml(invoiceNumber)}</title>
<style>
  @page { size: letter; margin: 0.5in; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 10.5px; color: #1f2937; line-height: 1.4; margin: 0; }
  .banner { background: #111827; color: #fff; padding: 14px 18px; display: table; width: 100%; box-sizing: border-box; }
  .banner .brand, .banner .title { display: table-cell; vertical-align: middle; }
  .brand-main { font-size: 22px; font-weight: bold; letter-spacing: 2px; }
  .brand-sub { font-size: 12px; color: #d1d5db; }
  .banner .title { text-align: right; font-size: 30px; font-weight: bold; letter-spacing: 4px; }
  .top { display: table; width: 100%; margin-top: 14px; }
  .top > div { display: table-cell; vertical-align: top; width: 50%; }
  .top .left { padding-right: 16px; }
  h4 { margin: 10px 0 4px; font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #6b7280; }
  .block p { margin: 1px 0; }
  table.details { border-collapse: collapse; width: 100%; margin-bottom: 8px; }
  table.details td { border: 1px solid #d1d5db; padding: 4px 6px; }
  table.details td.label { background: #f3f4f6; font-weight: bold; width: 38%; }
  .taxrate { margin: 12px 0 6px; font-weight: bold; }
  table.lines { border-collapse: collapse; width: 100%; }
  table.lines th { background: #111827; color: #fff; padding: 6px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; }
  table.lines td { border: 1px solid #d1d5db; padding: 5px 6px; vertical-align: top; }
  table.lines tr.section td { background: #e5e7eb; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; }
  table.lines tr.subtotal td { background: #f3f4f6; font-weight: bold; text-align: right; }
  table.lines tr.blank td { height: 16px; }
  .c { text-align: center; } .r { text-align: right; white-space: nowrap; }
  .muted { color: #6b7280; }
  table.totals { border-collapse: collapse; width: 45%; margin: 12px 0 0 auto; }
  table.totals td { padding: 5px 8px; border: 1px solid #d1d5db; }
  table.totals td.r { font-weight: bold; }
  table.totals tr.due td { background: #1d4ed8; color: #fff; font-size: 14px; font-weight: bold; border-color: #1d4ed8; }
  .coi { margin-top: 16px; font-size: 9.5px; color: #374151; }
  .payable { margin-top: 10px; background: #fef08a; border: 1px solid #eab308; padding: 8px 10px; font-weight: bold; }
  .thanks { text-align: center; margin-top: 16px; font-size: 14px; font-weight: bold; }
</style></head>
<body>
  <div class="banner">
    <div class="brand"><div class="brand-main">ONE STOP</div><div class="brand-sub">Production &amp; Home Ec Supplies</div></div>
    <div class="title">INVOICE</div>
  </div>

  <div class="top">
    <div class="left">
      <div class="block">
        <h4>Pickup Address</h4>
        <p>6120 NW 6th Ave, Miami, FL 33127</p>
        <p>(305) 610-4655</p>
        <p>ONESTOPSUPPLIESMIAMI@gmail.com</p>
        <p>caymana@gmail.com</p>
        <p>fodaleinc@mac.com</p>
      </div>
      <div class="block">
        <h4>Rented To</h4>
        <p><strong>${escapeHtml(record.customer_name)}</strong></p>
        ${record.company ? `<p>${escapeHtml(record.company)}</p>` : ''}
        <p>${escapeHtml(record.customer_email)}</p>
        ${record.customer_phone ? `<p>${escapeHtml(record.customer_phone)}</p>` : ''}
      </div>
    </div>
    <div>
      <table class="details">
        ${detailRow('Invoice #', invoiceNumber)}
        ${detailRow('Invoice Date', invoiceDate)}
        ${detailRow('Terms', 'Upon Completion')}
        ${detailRow('Type', 'Credit Card, ACH, Zelle')}
        ${detailRow('FEIN', '81-2851329')}
      </table>
      <table class="details">
        ${detailRow('Job Name', record.job_name)}
        ${detailRow('Job #', record.job_number)}
        ${detailRow('PO #', record.purchase_order_number)}
        ${detailRow('Checkout Date', formatDate(record.start_date))}
        ${detailRow('Return Date', formatDate(record.end_date))}
        ${detailRow('POC', record.customer_name)}
      </table>
    </div>
  </div>

  <div class="taxrate">Sales Tax Rate: ${isTaxExempt ? 'Exempt' : '7% Unless Exempt'}</div>

  <table class="lines">
    <thead><tr><th style="width:10%">Quantity</th><th>Description</th><th style="width:8%">Days</th><th style="width:13%">Rate</th><th style="width:15%">Total Amount</th></tr></thead>
    <tbody>
      ${renderSection('Production Supplies', 'Total PS', productionLines)}
      ${renderSection('Trucking', 'Total TRUCKING', [], 2)}
      ${ldLines.length ? renderSection('L&amp;D', 'Total L&amp;D', ldLines) : ''}
    </tbody>
  </table>

  <table class="totals">
    <tr><td>Total</td><td class="r">${money(total)}</td></tr>
    <tr><td>${isTaxExempt ? 'Sales Tax (Exempt)' : 'FL Sales Tax (7%)'}</td><td class="r">${money(salesTax)}</td></tr>
    <tr><td>Discount</td><td class="r">${discount > 0 ? `-${money(discount)}` : money(0)}</td></tr>
    <tr class="due"><td>PAY THIS AMOUNT</td><td class="r">${money(amountDue)}</td></tr>
  </table>

  <div class="coi">A Certificate of Insurance (COI) naming One Stop Production &amp; Home Ec Supplies, LLC as additional insured is required for all rentals.</div>
  <div class="payable">Make all checks payable to: One Stop Production &amp; Home Ec Supplies, LLC</div>
  <div class="thanks">Thank you for your business!</div>
</body></html>`

    const docRaptorResponse = await fetch('https://api.docraptor.com/docs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_credentials: docRaptorApiKey,
        doc: {
          document_content: html,
          document_type: 'pdf',
          name: `${invoiceNumber}.pdf`,
          test: false,
          javascript: false,
          prince_options: { media: 'print', baseurl: 'https://onestopproductionrentals.com/' },
        },
      }),
    })
    if (!docRaptorResponse.ok) {
      console.error('DocRaptor error:', await docRaptorResponse.text())
      throw new Error('Could not create the invoice PDF')
    }
    const pdf = toBase64(await docRaptorResponse.arrayBuffer())
    const filename = `${invoiceNumber}-${String(record.job_name || 'Invoice').replace(/[^a-zA-Z0-9]/g, '_')}.pdf`

    if (action === 'download') {
      return json({ success: true, pdf, filename, invoiceNumber })
    }

    const adminEmails = (Deno.env.get('ADMIN_EMAIL') || DEFAULT_ADMIN_EMAILS).split(',').map(e => e.trim()).filter(Boolean)
    const emailHtml = `<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;color:#1f2937;line-height:1.5;max-width:600px;margin:0 auto;padding:20px;">
  <div style="background:#111827;color:#fff;padding:18px 20px;border-radius:8px 8px 0 0;">
    <div style="font-size:20px;font-weight:bold;letter-spacing:2px;">ONE STOP</div>
    <div style="font-size:12px;color:#d1d5db;">Production &amp; Home Ec Supplies</div>
  </div>
  <div style="border:1px solid #e5e7eb;border-top:none;padding:20px;border-radius:0 0 8px 8px;">
    <p>Hi ${escapeHtml(record.customer_name)},</p>
    <p>Thank you for renting with One Stop. Your final invoice for <strong>${escapeHtml(record.job_name)}</strong> is attached.</p>
    <table style="width:100%;border-collapse:collapse;margin:16px 0;">
      <tr><td style="padding:6px 0;color:#6b7280;">Invoice #</td><td style="padding:6px 0;text-align:right;font-weight:bold;">${escapeHtml(invoiceNumber)}</td></tr>
      <tr><td style="padding:6px 0;color:#6b7280;">Invoice Date</td><td style="padding:6px 0;text-align:right;">${invoiceDate}</td></tr>
      <tr><td style="padding:6px 0;color:#6b7280;">Rental</td><td style="padding:6px 0;text-align:right;">${formatDate(record.start_date)} - ${formatDate(record.end_date)}</td></tr>
      <tr><td style="padding:10px 0;font-weight:bold;border-top:1px solid #e5e7eb;">Amount Due</td><td style="padding:10px 0;text-align:right;font-weight:bold;font-size:18px;color:#1d4ed8;border-top:1px solid #e5e7eb;">${money(amountDue)}</td></tr>
    </table>
    <p><strong>Terms:</strong> Upon Completion<br><strong>Payment options:</strong> Credit Card, ACH, Zelle, or check payable to One Stop Production &amp; Home Ec Supplies, LLC.</p>
    <p>Questions? Call (305) 610-4655 or reply to ONESTOPSUPPLIESMIAMI@gmail.com.</p>
    <p style="margin-top:20px;">Thank you for your business!<br>One Stop Production &amp; Home Ec Supplies</p>
  </div>
</body></html>`

    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${resendApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: FROM_ADDRESS,
        to: [record.customer_email],
        cc: adminEmails,
        subject: `Final Invoice ${invoiceNumber} - ${record.job_name} - ${money(amountDue)}`,
        html: emailHtml,
        attachments: [{ filename, content: pdf, content_type: 'application/pdf' }],
      }),
    })
    if (!emailResponse.ok) {
      console.error('Resend error:', await emailResponse.text())
      throw new Error('The invoice email could not be sent')
    }

    const sentAt = new Date().toISOString()
    const { error: updateError } = await supabase.from('quote_requests').update({ invoice_sent_at: sentAt }).eq('id', quoteId)
    if (updateError) console.error('Failed to record invoice_sent_at:', updateError)

    const { error: auditError } = await supabase.from('quote_request_audit_log').insert({
      quote_request_id: quoteId,
      action_type: 'invoice_sent',
      performed_by: user.id,
      details: { invoice_number: invoiceNumber, amount_due: Number(amountDue.toFixed(2)), sent_to: record.customer_email, cc: adminEmails },
      customer_snapshot: { customer_name: record.customer_name, customer_email: record.customer_email, job_name: record.job_name },
    })
    if (auditError) console.error('Failed to log invoice send:', auditError)

    return json({ success: true, invoiceNumber, sentAt })
  } catch (error) {
    console.error('final-invoice error:', error)
    return json({ success: false, error: error instanceof Error ? error.message : 'Unknown error' }, 500)
  }
})
