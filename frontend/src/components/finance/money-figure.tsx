/**
 * A small dimensional figure that sits beside the net balance: three rising
 * bars on a tilted plate, drawn with CSS only (no image, no canvas).
 * Purely decorative, and hidden by the panel's container query when the
 * section is too narrow to keep the amount intact.
 */
export function MoneyFigure() {
  return (
    <div className="money-figure" aria-hidden="true">
      <div className="money-figure-scene">
        <div className="money-figure-bars">
          <span className="money-bar money-bar-1" />
          <span className="money-bar money-bar-2" />
          <span className="money-bar money-bar-3" />
        </div>
        <span className="money-figure-plate" />
      </div>
    </div>
  )
}
