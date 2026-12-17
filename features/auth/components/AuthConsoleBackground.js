/**
 * Platform console backdrop for central-domain auth screens: plum gradient,
 * a faint grid and two slow glows. CSS only (see `.login-console-*` in login.css),
 * so it costs nothing at runtime and stops under reduced motion.
 *
 * @param {{ className?: string }} props
 */
export default function AuthConsoleBackground({ className = "" }) {
  return (
    <div className={`login-console-bg ${className}`} aria-hidden>
      <div className="login-console-grid" />
      <div className="login-console-glow login-console-glow--a" />
      <div className="login-console-glow login-console-glow--b" />
    </div>
  );
}
