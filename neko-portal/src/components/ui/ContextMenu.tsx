/**
 * ContextMenu Component
 *
 * Right-click context menu for user actions.
 * Used in MembersList and ChatPanel for user management.
 */

import { type Component, Show, onMount, onCleanup } from 'solid-js'
import { Avatar } from './Avatar'
import { cssVar } from '../../theme'
import type { Member } from '../../core/protocol/types'

/**
 * Context menu item data
 */
export interface ContextMenuData {
  member: Member
  x: number
  y: number
}

/**
 * Context menu action callbacks
 */
export interface ContextMenuActions {
  onIgnore?: (member: Member) => void
  onUnignore?: (member: Member) => void
  onMute?: (member: Member) => void
  onUnmute?: (member: Member) => void
  onAdminRelease?: () => void
  onAdminControl?: () => void
  onAdminGive?: (member: Member) => void
  onGive?: (member: Member) => void
  onKick?: (member: Member) => void
  onBan?: (member: Member) => void
}

/**
 * Context menu props
 */
export interface ContextMenuProps {
  /**
   * Whether current user is admin
   */
  isAdmin: boolean

  /**
   * Whether current user is hosting (has control)
   */
  isHosting: boolean

  /**
   * ID of current host (who has control)
   */
  hostId?: string

  /**
   * Whether implicit hosting is enabled
   */
  implicitHosting: boolean

  /**
   * Action callbacks
   */
  actions: ContextMenuActions

  /**
   * Optional CSS class
   */
  class?: string
}

/**
 * Context menu component
 *
 * Displays a right-click context menu with user actions.
 * Automatically handles positioning and click-away.
 *
 * @example
 * const [menuData, setMenuData] = createSignal<ContextMenuData | null>(null)
 *
 * <div onContextMenu={(e) => {
 *   e.preventDefault()
 *   setMenuData({ member, x: e.clientX, y: e.clientY })
 * }}>
 *   ...
 * </div>
 *
 * <ContextMenu
 *   data={menuData()}
 *   onClose={() => setMenuData(null)}
 *   isAdmin={true}
 *   isHosting={false}
 *   hostId="..."
 *   implicitHosting={false}
 *   actions={{
 *     onIgnore: (member) => ...,
 *     onMute: (member) => ...,
 *     ...
 *   }}
 * />
 */
export const ContextMenu: Component<{
  data: ContextMenuData | null
  onClose: () => void
} & ContextMenuProps> = (props) => {
  let menuRef: HTMLUListElement | undefined

  /**
   * Handle click outside menu
   */
  const handleClickOutside = (e: MouseEvent) => {
    if (menuRef && !menuRef.contains(e.target as Node)) {
      props.onClose()
    }
  }

  /**
   * Handle escape key
   */
  const handleEscape = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      props.onClose()
    }
  }

  onMount(() => {
    document.addEventListener('click', handleClickOutside)
    document.addEventListener('contextmenu', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
  })

  onCleanup(() => {
    document.removeEventListener('click', handleClickOutside)
    document.removeEventListener('contextmenu', handleClickOutside)
    document.removeEventListener('keydown', handleEscape)
  })

  /**
   * Execute action and close menu
   */
  const execute = (action: () => void) => {
    action()
    props.onClose()
  }

  return (
    <Show when={props.data}>
      {(data) => (
        <ul
          ref={menuRef}
          class={props.class}
          style={{
            position: 'fixed',
            left: `${data().x}px`,
            top: `${data().y}px`,
            'background-color': cssVar('background-secondary'),
            'border-radius': cssVar('border-radius-base'),
            display: 'block',
            margin: '0',
            padding: '5px',
            'min-width': '150px',
            'z-index': cssVar('z-index-popover'),
            'list-style': 'none',
            'box-sizing': 'border-box',
            'max-height': 'calc(100% - 50px)',
            'overflow-y': 'auto',
            color: cssVar('text-normal'),
            'user-select': 'none',
            'box-shadow': cssVar('shadows-lg'),
          }}
        >
          {/* Header with avatar and name */}
          <li
            style={{
              margin: '0',
              position: 'relative',
            }}
          >
            <div
              style={{
                display: 'flex',
                'flex-direction': 'row',
                'align-content': 'center',
                padding: '5px 0',
              }}
            >
              <Avatar seed={data().member.displayname} size={25} style={{ 'margin-right': '5px' }} />
              <strong
                style={{
                  'line-height': '25px',
                  'font-weight': '700',
                  'max-width': '200px',
                  'text-overflow': 'ellipsis',
                  overflow: 'hidden',
                  'white-space': 'nowrap',
                }}
              >
                {data().member.displayname}
              </strong>
            </div>
          </li>

          {/* Separator */}
          <li
            style={{
              height: '1px',
              'background-color': cssVar('border-normal'),
              margin: '3px 0',
            }}
          />

          {/* Ignore/Unignore */}
          <li style={{ margin: '0', position: 'relative' }}>
            <Show
              when={!data().member.ignored}
              fallback={
                <span
                  onClick={() => execute(() => props.actions.onUnignore?.(data().member))}
                  style={menuItemStyle()}
                >
                  Unignore
                </span>
              }
            >
              <span
                onClick={() => execute(() => props.actions.onIgnore?.(data().member))}
                style={menuItemStyle()}
              >
                Ignore
              </span>
            </Show>
          </li>

          {/* Admin Actions */}
          <Show when={props.isAdmin}>
            {/* Mute/Unmute */}
            <li style={{ margin: '0', position: 'relative' }}>
              <Show
                when={!data().member.muted}
                fallback={
                  <span
                    onClick={() => execute(() => props.actions.onUnmute?.(data().member))}
                    style={menuItemStyle()}
                  >
                    Unmute
                  </span>
                }
              >
                <span
                  onClick={() => execute(() => props.actions.onMute?.(data().member))}
                  style={menuItemStyle()}
                >
                  Mute
                </span>
              </Show>
            </li>

            {/* Release Control */}
            <Show when={data().member.id === props.hostId && !props.implicitHosting}>
              <li style={{ margin: '0', position: 'relative' }}>
                <span onClick={() => execute(() => props.actions.onAdminRelease?.())} style={menuItemStyle()}>
                  Release Control
                </span>
              </li>
            </Show>

            {/* Take Control */}
            <Show when={data().member.id === props.hostId && !props.implicitHosting}>
              <li style={{ margin: '0', position: 'relative' }}>
                <span onClick={() => execute(() => props.actions.onAdminControl?.())} style={menuItemStyle()}>
                  Take Control
                </span>
              </li>
            </Show>

            {/* Give Control */}
            <Show when={data().member.id !== props.hostId && !props.implicitHosting}>
              <li style={{ margin: '0', position: 'relative' }}>
                <span
                  onClick={() => execute(() => props.actions.onAdminGive?.(data().member))}
                  style={menuItemStyle()}
                >
                  Give Control
                </span>
              </li>
            </Show>
          </Show>

          {/* Non-Admin Give Control */}
          <Show when={!props.isAdmin && props.isHosting && !props.implicitHosting}>
            <li style={{ margin: '0', position: 'relative' }}>
              <span onClick={() => execute(() => props.actions.onGive?.(data().member))} style={menuItemStyle()}>
                Give Control
              </span>
            </li>
          </Show>

          {/* Destructive Actions (admin only, not for other admins) */}
          <Show when={props.isAdmin && !data().member.admin}>
            {/* Separator */}
            <li
              style={{
                height: '1px',
                'background-color': cssVar('border-normal'),
                margin: '3px 0',
              }}
            />

            {/* Kick */}
            <li style={{ margin: '0', position: 'relative' }}>
              <span
                onClick={() => execute(() => props.actions.onKick?.(data().member))}
                style={{
                  ...menuItemStyle(),
                  color: cssVar('accent-error'),
                }}
              >
                Kick
              </span>
            </li>

            {/* Ban */}
            <li style={{ margin: '0', position: 'relative' }}>
              <span
                onClick={() => execute(() => props.actions.onBan?.(data().member))}
                style={{
                  ...menuItemStyle(),
                  color: cssVar('accent-error'),
                }}
              >
                Ban
              </span>
            </li>
          </Show>
        </ul>
      )}
    </Show>
  )
}

/**
 * Menu item style factory
 */
function menuItemStyle(): Record<string, string> {
  return {
    cursor: 'pointer',
    display: 'block',
    padding: '5px',
    'font-weight': '400',
    'text-decoration': 'none',
    'white-space': 'nowrap',
    'background-color': 'transparent',
    'border-radius': '3px',
    transition: cssVar('transitions-fast'),
  }
}
