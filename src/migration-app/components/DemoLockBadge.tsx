/** Always-on DEMO marker for Migration App chrome. */
export function DemoLockBadge() {
  return (
    <span
      className="mig-demo-lock"
      title="Migration App is demo-only until live cutover. All records save as sample / DEMO."
    >
      DEMO
    </span>
  )
}
