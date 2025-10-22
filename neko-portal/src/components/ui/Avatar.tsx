/**
 * Avatar Component
 *
 * Displays a user avatar with deterministic color generation based on username.
 * Matches the official Neko Vue client implementation.
 */

import { type Component } from 'solid-js'

/**
 * Avatar component props
 */
export interface AvatarProps {
  /**
   * Username or seed for avatar generation
   */
  seed: string

  /**
   * Avatar size in pixels (defaults to 50)
   */
  size?: number

  /**
   * Optional CSS class name
   */
  class?: string

  /**
   * Optional inline styles
   */
  style?: Record<string, string | number>
}

/**
 * Generate deterministic background color from seed string
 *
 * Algorithm from official Neko client:
 * - Multiply each char code by 3, 5, 7 for R, G, B
 * - Sum all values per channel
 * - Modulo 128 to get 0-127 range
 * - Add 128 to get 128-255 range (ensures light colors)
 */
function generateBackgroundColor(seed: string): string {
  let a = 0,
    b = 0,
    c = 0

  for (let i = 0; i < seed.length; i++) {
    a += seed.charCodeAt(i) * 3
    b += seed.charCodeAt(i) * 5
    c += seed.charCodeAt(i) * 7
  }

  const x = Math.floor(128 + (a % 128))
  const y = Math.floor(128 + (b % 128))
  const z = Math.floor(128 + (c % 128))

  return `rgb(${x}, ${y}, ${z})`
}

/**
 * Avatar component
 *
 * Displays a circular avatar with the first 2 characters of the seed
 * and a deterministic background color based on the seed.
 *
 * @example
 * <Avatar seed="JohnDoe" size={50} />
 */
export const Avatar: Component<AvatarProps> = (props) => {
  const size = () => props.size || 50
  const backgroundColor = () => generateBackgroundColor(props.seed)
  const initials = () => props.seed.substring(0, 2).toUpperCase()

  return (
    <div
      class={props.class}
      style={{
        width: `${size()}px`,
        height: `${size()}px`,
        'line-height': `${size()}px`,
        'font-size': `${size() / 2}px`,
        'background-color': backgroundColor(),
        color: '#000000',
        'user-select': 'none',
        'text-align': 'center',
        display: 'inline-block',
        overflow: 'hidden',
        'border-radius': '50%',
        ...props.style,
      }}
    >
      {initials()}
    </div>
  )
}
