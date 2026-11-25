// The host's read-only stock check: the shop sheet's lines against the hand-typed stock file, with the counted price and the totals.
import { useEffect, useRef } from 'react'
import { RETAILERS, RETAILER_NAME, type Cell, type StockRow } from '../shop/stockCheck'
import type { StockStatus } from '../shop/stock'
import { lineDetail, about, type Line } from '../shop/catalog'
import { OutArrow, X } from './icons'
import { cssVars } from './cssVars'
import { useStockView } from './stockView'
import { useStockRows } from './stockLines'
import './stock.css'

const cents = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const STOCK_LABEL: Record<StockStatus, string> = { in: 'in stock', out: 'out of stock', unknown: 'unknown' }

/** "Nov 12": a stored check date, read as a calendar day (UTC, so no time zone moves it) */
function shortDay(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

/** the stock sheet mounts only while open, so "today" and the rows are read on each opening */
export function StockDashboard() {
  const open = useStockView((s) => s.open)
  if (!open) return null
  return <StockSheet />
}

function StockSheet() {
  const setOpen = useStockView((s) => s.setOpen)
  const { rows, summary, today } = useStockRows()

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !(e.target instanceof HTMLInputElement)) setOpen(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [setOpen])

  // Check stock closes the shop sheet, so the button that opened this is gone: put the keyboard on the close button. When
  // the sheet closes and the focus fell to the page (it was inside), hand it to the Shop tile so the next Tab picks up there
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true })
    return () => {
      const f = document.activeElement
      if (!f || f === document.body) document.querySelector<HTMLElement>('[data-testid="rail-shop"]')?.focus({ preventScroll: true })
    }
  }, [])

  const over = summary.total > summary.budget
  return (
    <aside className="stock" aria-label="Stock check" data-testid="stock-dashboard">
      <div className="stock__head">
        <div>
          <h2>Stock check</h2>
          <p className="stock__caption">Typed in by hand from the stock file. Not live.</p>
        </div>
        <button ref={closeRef} className="stock__close" onClick={() => setOpen(false)} aria-label="Close the stock check" data-testid="stock-close">
          <X />
        </button>
      </div>
      <div className="stock__body">
        {rows.length === 0 ? (
          <p className="stock__empty" data-testid="stock-empty">Drop a toy in a room to start a list.</p>
        ) : (
          <table className="stock__table">
            <colgroup>
              <col className="stock__col-product" />
              {RETAILERS.map((r) => (
                <col className="stock__col-retailer" key={r} />
              ))}
              <col className="stock__col-counted" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Product</th>
                {RETAILERS.map((r) => (
                  <th scope="col" key={r}>{RETAILER_NAME[r]}</th>
                ))}
                <th scope="col">Counted</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <StockLineRow key={row.line.key} row={row} i={i} />
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="stock__foot" data-testid="stock-foot">
        <div className="stock__totals">
          <div className="stock__total">
            <span>Stock total</span>
            <b data-testid="stock-total" className={over ? 'over' : undefined}>{cents(summary.total)}</b>
            <small>from {summary.pricedCount} priced {summary.pricedCount === 1 ? 'product' : 'products'}</small>
          </div>
          <div className="stock__against" data-testid="stock-against">
            {over ? (
              <span className="over">{cents(summary.total - summary.budget)} over the {cents(summary.budget)} budget</span>
            ) : summary.pricedCount === 0 ? (
              // nothing counted yet: "$400.00 under" would claim a saving the sheet cannot back
              <span>Nothing priced yet to set against the {cents(summary.budget)} budget</span>
            ) : (
              <span>{cents(summary.budget - summary.total)} under the {cents(summary.budget)} budget</span>
            )}
            <span>Shop sheet {about(summary.shopTotal)}</span>
          </div>
        </div>
        {summary.unpricedCount > 0 && (
          <p className="stock__unpriced" data-testid="stock-unpriced">
            {summary.unpricedCount} {summary.unpricedCount === 1 ? 'product has' : 'products have'} no in-stock price on a current check, so {summary.unpricedCount === 1 ? 'it is' : 'they are'} left out of the total.
          </p>
        )}
        <p className="stock__fine">
          Prices were hand-entered on their check dates and may have changed since. Viewed {viewedLabel(today)}.
        </p>
      </div>
    </aside>
  )
}

/** the day the dashboard was viewed, in its own label; the check dates are shown beside each price */
function viewedLabel(today: string): string {
  return shortDay(today) + ', ' + today.slice(0, 4)
}

function StockLineRow({ row, i }: { row: StockRow<Line>; i: number }) {
  const key = row.line.key
  return (
    <tr className="stock__row" style={cssVars({ '--i': i })} data-testid={`stock-row-${key}`}>
      <th scope="row" className="stock__product">
        <span className="stock__name">{row.line.item.name}</span>
        <span className="stock__pack">{lineDetail(row.line)}</span>
      </th>
      {RETAILERS.map((r) => (
        <CellView key={r} cell={row.cells[r]} rowKey={key} />
      ))}
      <td className="stock__counted" data-testid={`stock-counted-${key}`}>
        {row.counted && row.countedCost !== null ? (
          <>
            <b>{cents(row.countedCost)}</b>
            <span>
              {row.line.packs > 1 ? `${row.line.packs} × ` : ''}from {RETAILER_NAME[row.counted.retailer]}
            </span>
          </>
        ) : (
          <span className="stock__none">unpriced</span>
        )}
      </td>
    </tr>
  )
}

function CellView({ cell, rowKey }: { cell: Cell; rowKey: string }) {
  const id = `${rowKey}-${cell.retailer}`
  const entry = cell.entry
  if (!entry) {
    return (
      <td className="stock__cell" data-testid={`stock-cell-${id}`}>
        <span className="stock__none">no check yet</span>
      </td>
    )
  }
  return (
    <td className="stock__cell" data-testid={`stock-cell-${id}`}>
      <div className="stock__price">{cell.priced ? cents(entry.price) : 'no price'}</div>
      <div className={`stock__status stock__status--${entry.stock}`}>
        <i aria-hidden="true" />
        {STOCK_LABEL[entry.stock]}
      </div>
      <div className="stock__date">
        checked {shortDay(entry.checkedOn)}
        {entry.store ? ` · ${entry.store}` : ''}
      </div>
      {cell.stale && (
        <div className="stock__stale" data-testid={`stock-stale-${id}`}>
          <i aria-hidden="true" />
          stale · {cell.ageDays} days old
        </div>
      )}
      <a
        className="stock__link"
        href={entry.url}
        target="_blank"
        rel="noopener noreferrer"
        data-testid={`stock-link-${id}`}
      >
        {RETAILER_NAME[cell.retailer]}
        <OutArrow />
      </a>
    </td>
  )
}
