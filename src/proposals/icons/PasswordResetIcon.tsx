import React from 'react';

/**
 * Promotion-ready SVG paths for `ORCIA_ICON_SVG_PATHS.passwordReset` (`@orcia/ui`).
 * Depicts a counter-clockwise reset arc framing a centered padlock, stroked on a
 * 24×24 grid with `strokeWidth={1.75}` to match `OrciaIcon`.
 */
export const PASSWORD_RESET_ICON_PATHS: readonly string[] = [
  'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8',
  'M3 3v5h5',
  'M9 12h6a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z',
  'M10 12v-2a2 2 0 1 1 4 0v2',
];

export interface PasswordResetIconProps
  extends React.HTMLAttributes<HTMLSpanElement> {
  readonly ariaLabel?: string;
  readonly testId?: string;
  readonly size?: number;
}

/**
 * Proposal icon (`src/proposals/icons/PasswordResetIcon.tsx`)
 * Monochrome wireframe SVG icon representing "Reset password" (reset arrow + lock).
 * Follows the exact geometry and accessibility contract of `<OrciaIcon />`.
 */
export function PasswordResetIcon({
  ariaLabel,
  testId,
  size = 16,
  className,
  style,
  ...rest
}: PasswordResetIconProps): React.ReactElement {
  const isDecorative = !ariaLabel || ariaLabel.trim().length === 0;

  return (
    <span
      {...rest}
      data-testid={testId}
      data-orcia-icon="passwordReset"
      role={isDecorative ? undefined : 'img'}
      aria-label={isDecorative ? undefined : ariaLabel}
      aria-hidden={isDecorative ? 'true' : undefined}
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        lineHeight: 1,
        ...style,
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        {PASSWORD_RESET_ICON_PATHS.map((d, idx) => (
          <path key={idx} d={d} />
        ))}
      </svg>
    </span>
  );
}
