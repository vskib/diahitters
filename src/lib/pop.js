let show = null
let count = 0

/**
 * Shows the pop-up that confirms an action, for example pop('trash', 'Award removed', 'Best Setter').
 * Call it only once the action has worked. The icons are in components/ActionPop.jsx.
 */
export const pop = (icon, title, detail) => show?.({ id: ++count, icon, title, detail })

/** For ActionPop, which is on the page once. */
export const onPop = listener => {
  show = listener
  return () => {
    show = null
  }
}
