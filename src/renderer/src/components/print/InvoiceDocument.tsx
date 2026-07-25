/**
 * The printable A4 invoice.
 *
 * Deliberately a PURE presentational component: no hooks, no queries, no
 * `window.api`. It takes a plain data object and renders markup. That's what lets
 * the exact same component serve three jobs — the live preview on the New Invoice
 * page, the on-screen view of a saved invoice, and the source for both printing
 * and PDF export.
 *
 * All styling lives in the colocated print.css, in plain CSS. Restyle the
 * document by editing that one file; nothing here needs to change.
 */

import './print.css'
import { formatMoney } from '@shared/money'
import type { Invoice, LineItem } from '@shared/types'
import { formatDate } from '@/lib/utils'

/**
 * Everything needed to render a document, and nothing more.
 *
 * A saved `Invoice` is structurally assignable to this, and the New Invoice page
 * builds one from in-progress form values — so the preview is not an
 * approximation of the final document, it IS the final document.
 */
export type InvoiceDocumentData = Omit<Invoice, 'id' | 'seq' | 'createdAt'>

export interface InvoiceDocumentProps {
  data: InvoiceDocumentData
  /**
   * Adds the `print-root` class that print.css keys off. Exactly one element on
   * the page should have it — see the "Step 3" rule in print.css.
   */
  printable?: boolean
}

function LineItemRow({ item, index, currency }: { item: LineItem; index: number; currency: string }) {
  return (
    <tr>
      <td className="col-num">{index + 1}</td>
      <td>
        <div className="invoice-item-description">{item.description}</div>
      </td>
      <td className="col-qty">{item.qty}</td>
      <td className="col-rate">{formatMoney(item.rateCents, currency)}</td>
      <td className="col-amount">{formatMoney(item.amountCents, currency)}</td>
    </tr>
  )
}

export function InvoiceDocument({ data, printable = false }: InvoiceDocumentProps) {
  const businessMeta = [data.businessAddress, data.businessEmail].filter(Boolean).join('\n')
  const clientMeta = [data.clientAddress, data.clientEmail].filter(Boolean).join('\n')

  return (
    <div className={printable ? 'print-root' : undefined}>
      <article className="invoice-sheet" data-selectable>
        <header className="invoice-header">
          <div className="invoice-brand">
            {data.logoDataUrl && (
              <img className="invoice-logo" src={data.logoDataUrl} alt="" />
            )}
            <h1 className="invoice-business-name">{data.businessName || 'Your Business'}</h1>
            {businessMeta && <p className="invoice-business-meta">{businessMeta}</p>}
          </div>

          <div className="invoice-title-block">
            <h2 className="invoice-title">Invoice</h2>
            <dl className="invoice-meta">
              <dt>Number</dt>
              <dd>{data.invoiceNumber}</dd>
              <dt>Date</dt>
              <dd>{formatDate(data.issueDate)}</dd>
              {data.dueDate && (
                <>
                  <dt>Due</dt>
                  <dd>{formatDate(data.dueDate)}</dd>
                </>
              )}
            </dl>
          </div>
        </header>

        <section className="invoice-parties">
          <p className="invoice-section-label">Bill to</p>
          <p className="invoice-client-name">{data.clientName || '—'}</p>
          {clientMeta && <p className="invoice-client-meta">{clientMeta}</p>}
        </section>

        <table className="invoice-table">
          <thead>
            <tr>
              <th className="col-num">#</th>
              <th>Description</th>
              <th className="col-qty">Qty</th>
              <th className="col-rate">Rate</th>
              <th className="col-amount">Amount</th>
            </tr>
          </thead>
          <tbody>
            {data.lineItems.length === 0 ? (
              <tr>
                <td className="invoice-empty-note" colSpan={5}>
                  No line items yet
                </td>
              </tr>
            ) : (
              data.lineItems.map((item, i) => (
                <LineItemRow key={i} item={item} index={i} currency={data.currency} />
              ))
            )}
          </tbody>
        </table>

        <div className="invoice-totals-wrap">
          <table className="invoice-totals">
            <tbody>
              <tr>
                <th>Subtotal</th>
                <td>{formatMoney(data.subtotalCents, data.currency)}</td>
              </tr>
              <tr>
                <th>Tax ({data.taxRate}%)</th>
                <td>{formatMoney(data.taxCents, data.currency)}</td>
              </tr>
              <tr className="row-grand">
                <th>Total</th>
                <td>{formatMoney(data.totalCents, data.currency)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {data.notes.trim() && (
          <section className="invoice-notes">
            <p className="invoice-section-label">Notes</p>
            <p>{data.notes}</p>
          </section>
        )}

        <footer className="invoice-footer">Thank you for your business.</footer>
      </article>
    </div>
  )
}
