/**
 * VideoOverlay - Transparent input capture layer
 *
 * Handles all user input and sends it to the remote via NekoClient:
 * - Keyboard input (via Guacamole Keyboard with X11 keysym translation)
 * - Mouse movement, clicks, and scroll
 * - Touch events (converted to mouse events)
 * - Clipboard sync (bidirectional)
 * - Keyboard modifier state sync
 * - Implicit hosting (auto-request control on interaction)
 */
import { Component, createEffect, onCleanup, onMount, createSignal } from 'solid-js'
import { useVideoStore, useRemoteStore, useNekoClient } from '../../stores'
import GuacamoleKeyboard from '../../core/utils/guacamole-keyboard'
import type { GuacamoleKeyboard as IGuacamoleKeyboard } from '../../core/utils/guacamole-keyboard'

export interface VideoOverlayProps {
  class?: string
}

// X11 KeySym constants for macOS keyboard mapping
const KeyTable = {
  XK_ISO_Level3_Shift: 0xfe03, // AltGr
  XK_Mode_switch: 0xff7e, // Character set switch
  XK_Control_L: 0xffe3, // Left control
  XK_Control_R: 0xffe4, // Right control
  XK_Meta_L: 0xffe7, // Left meta
  XK_Meta_R: 0xffe8, // Right meta
  XK_Alt_L: 0xffe9, // Left alt
  XK_Alt_R: 0xffea, // Right alt
  XK_Super_L: 0xffeb, // Left super
  XK_Super_R: 0xffec, // Right super
}

const WHEEL_LINE_HEIGHT = 19 // Scroll line height in pixels
const SCROLL_THROTTLE_MS = 100 // Throttle scroll events to 10 per second

export const VideoOverlay: Component<VideoOverlayProps> = (props) => {
  let overlayRef: HTMLTextAreaElement | undefined
  let keyboard: IGuacamoleKeyboard | undefined

  const client = useNekoClient()
  const video = useVideoStore()
  const remote = useRemoteStore()

  // Local state
  const [wheelThrottle, setWheelThrottle] = createSignal(false)
  const [isMouseDown, setIsMouseDown] = createSignal(false)
  const [lastTextAreaValue, setLastTextAreaValue] = createSignal('')
  const [focused, setFocused] = createSignal(false)

  // Buffered mouse events for implicit hosting
  const [reqMouseDown, setReqMouseDown] = createSignal<MouseEvent | null>(null)
  const [reqMouseUp, setReqMouseUp] = createSignal<MouseEvent | null>(null)

  // Platform detection
  const hasMacOSKbd = /(Mac|iPhone|iPod|iPad)/i.test(navigator.platform)

  // Clipboard API availability detection
  const clipboardReadAvailable =
    'clipboard' in navigator &&
    typeof navigator.clipboard.readText === 'function' &&
    // Firefox 122+ incorrectly reports clipboard read capability but hangs
    navigator.userAgent.indexOf('Firefox') === -1

  const clipboardWriteAvailable =
    'clipboard' in navigator && typeof navigator.clipboard.writeText === 'function'

  /**
   * Map X11 keysyms for macOS keyboard compatibility
   * On macOS, remap modifier keys to work correctly with remote desktop
   */
  const keyMap = (key: number): number => {
    if (!hasMacOSKbd) return key

    switch (key) {
      case KeyTable.XK_Meta_L:
        return KeyTable.XK_Control_L // Cmd → Ctrl
      case KeyTable.XK_Super_L:
        return KeyTable.XK_Alt_L // Win → Alt
      case KeyTable.XK_Super_R:
        return KeyTable.XK_Super_L // Right Win → Left Win
      case KeyTable.XK_Alt_L:
        return KeyTable.XK_Mode_switch // Alt → Mode switch
      case KeyTable.XK_Alt_R:
        return KeyTable.XK_ISO_Level3_Shift // Right Alt → AltGr
      default:
        return key
    }
  }

  /**
   * Calculate scaled mouse position from overlay to remote resolution
   */
  const getScaledMousePos = (e: MouseEvent): { x: number; y: number } => {
    if (!overlayRef) return { x: 0, y: 0 }

    const { w, h } = video.resolution()
    const rect = overlayRef.getBoundingClientRect()

    return {
      x: Math.round((w / rect.width) * (e.clientX - rect.left)),
      y: Math.round((h / rect.height) * (e.clientY - rect.top)),
    }
  }

  /**
   * Send mouse position to remote
   */
  const sendMousePos = (e: MouseEvent) => {
    const pos = getScaledMousePos(e)
    client.sendData('mousemove', pos)
  }

  /**
   * Mouse move handler
   */
  const onMouseMove = (e: MouseEvent) => {
    if (!remote.hosting() || remote.state.locked) return
    sendMousePos(e)
  }

  /**
   * Mouse down handler
   */
  const onMouseDown = (e: MouseEvent) => {
    console.log('[VideoOverlay] Mouse down:', {
      locked: remote.state.locked,
      controlling: remote.controlling(),
      hosting: remote.hosting(),
      button: e.button,
    })

    setIsMouseDown(true)

    if (remote.state.locked) return

    if (!remote.controlling()) {
      implicitHostingRequest(e)
      return
    }

    sendMousePos(e)
    // Mouse button codes: 0 (left) → 1, 1 (middle) → 2, 2 (right) → 3
    client.sendData('mousedown', { key: e.button + 1 })
  }

  /**
   * Mouse up handler
   */
  const onMouseUp = (e: MouseEvent) => {
    if (!isMouseDown()) return
    setIsMouseDown(false)

    if (remote.state.locked) return

    if (!remote.controlling()) {
      implicitHostingRequest(e)
      return
    }

    sendMousePos(e)
    client.sendData('mouseup', { key: e.button + 1 })
  }

  /**
   * Mouse enter handler - sync keyboard modifiers and clipboard
   */
  const onMouseEnter = (e: MouseEvent) => {
    if (remote.hosting()) {
      remote.setKeyboardModifierState({
        capsLock: e.getModifierState('CapsLock'),
        numLock: e.getModifierState('NumLock'),
        scrollLock: e.getModifierState('ScrollLock'),
      })

      syncClipboard()
    }

    setFocused(true)
  }

  /**
   * Mouse leave handler - update keyboard modifier state
   */
  const onMouseLeave = (e: MouseEvent) => {
    if (remote.hosting()) {
      remote.setKeyboardModifierState({
        capsLock: e.getModifierState('CapsLock'),
        numLock: e.getModifierState('NumLock'),
        scrollLock: e.getModifierState('ScrollLock'),
      })
    }

    if (keyboard) {
      keyboard.reset()
    }
    setFocused(false)
  }

  /**
   * Scroll wheel handler with throttling
   */
  const onWheel = (e: WheelEvent) => {
    if (!remote.hosting() || remote.state.locked) return

    let x = e.deltaX
    let y = e.deltaY

    // Convert line/page units to pixels
    if (e.deltaMode !== 0) {
      x *= WHEEL_LINE_HEIGHT
      y *= WHEEL_LINE_HEIGHT
    }

    // Apply scroll inversion if enabled (from settings)
    // For now, we'll skip this and add it when settings are integrated

    // Apply scroll sensitivity clamping (from settings)
    // For now, use reasonable defaults
    const maxScroll = 100
    x = Math.min(Math.max(x, -maxScroll), maxScroll)
    y = Math.min(Math.max(y, -maxScroll), maxScroll)

    sendMousePos(e)

    // Throttle scroll events
    if (!wheelThrottle()) {
      setWheelThrottle(true)
      client.sendData('wheel', { x, y })

      setTimeout(() => {
        setWheelThrottle(false)
      }, SCROLL_THROTTLE_MS)
    }
  }

  /**
   * Touch event handler - convert to mouse events
   */
  const onTouchHandler = (e: TouchEvent) => {
    const first = e.changedTouches[0]
    if (!first) return

    let type = ''
    switch (e.type) {
      case 'touchstart':
        type = 'mousedown'
        break
      case 'touchmove':
        type = 'mousemove'
        break
      case 'touchend':
        type = 'mouseup'
        break
      default:
        return
    }

    // Create synthetic MouseEvent
    const simulatedEvent = new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      view: window,
      screenX: first.screenX,
      screenY: first.screenY,
      clientX: first.clientX,
      clientY: first.clientY,
    })

    first.target?.dispatchEvent(simulatedEvent)
  }

  /**
   * Composition start handler (IME)
   */
  const onCompositionStart = () => {
    if (overlayRef) {
      setLastTextAreaValue(overlayRef.value)
    }
  }

  /**
   * Composition end handler (IME) - restore textarea value
   */
  const onCompositionEnd = () => {
    if (overlayRef) {
      overlayRef.value = lastTextAreaValue()
    }
  }

  /**
   * Implicit hosting - auto-request control on interaction
   */
  const implicitHostingRequest = (e: MouseEvent) => {
    if (remote.state.implicitHosting) {
      if (e.type === 'mousedown') {
        setReqMouseDown(e)
        setReqMouseUp(null)
        // Request control from server
        client.sendMessage('control/request')
      } else if (e.type === 'mouseup') {
        setReqMouseUp(e)
      }
    }
  }

  /**
   * Watch for control changes - replay buffered events
   */
  createEffect(() => {
    const controlling = remote.controlling()

    if (controlling) {
      const mouseDown = reqMouseDown()
      const mouseUp = reqMouseUp()

      if (mouseDown) {
        onMouseDown(mouseDown)
      }
      if (mouseUp) {
        onMouseUp(mouseUp)
      }

      setReqMouseDown(null)
      setReqMouseUp(null)
    }
  })

  /**
   * Focus management - critical for capturing keyboard/mouse events
   * When hosting and focused, the overlay must have browser focus
   */
  createEffect(() => {
    // Detect touch devices
    const isTouchDevice =
      ('ontouchstart' in window || navigator.maxTouchPoints > 0) &&
      window.matchMedia('(pointer: coarse)').matches

    // Focus opens the keyboard on mobile, so skip auto-focus on touch devices
    if (isTouchDevice) {
      return
    }

    console.log('[VideoOverlay] Focus effect:', {
      focused: focused(),
      hosting: remote.hosting(),
      locked: remote.state.locked,
      overlayRef: !!overlayRef,
    })

    // In order to capture key events, overlay must be focused
    if (focused() && remote.hosting() && !remote.state.locked && overlayRef) {
      console.log('[VideoOverlay] Focusing overlay')
      overlayRef.focus()
    }
  })

  /**
   * Sync clipboard from browser to remote
   */
  const syncClipboard = async () => {
    if (!clipboardReadAvailable || !document.hasFocus()) return

    try {
      const text = await navigator.clipboard.readText()
      if (remote.state.clipboard !== text) {
        remote.setClipboard(text)
        client.sendMessage('control/clipboard', { text })
      }
    } catch (err) {
      // Clipboard access denied - this is normal if user hasn't granted permission
      console.debug('Clipboard read access denied:', err)
    }
  }

  /**
   * Watch for clipboard changes from remote - write to browser clipboard
   */
  createEffect(async () => {
    const clipboard = remote.state.clipboard
    if (!clipboardWriteAvailable || !clipboard) return

    try {
      await navigator.clipboard.writeText(clipboard)
    } catch (err) {
      console.error('Failed to write to clipboard:', err)
    }
  })

  /**
   * Setup Guacamole keyboard
   */
  onMount(() => {
    if (!overlayRef) return

    // Create keyboard
    keyboard = GuacamoleKeyboard()

    // Key down handler
    keyboard.onkeydown = (key: number) => {
      if (!remote.hosting() || remote.state.locked) {
        return true // Don't capture, allow browser to handle
      }

      client.sendData('keydown', { key: keyMap(key) })
      return false // Captured, prevent default
    }

    // Key up handler
    keyboard.onkeyup = (key: number) => {
      if (!remote.hosting() || remote.state.locked) {
        return
      }

      client.sendData('keyup', { key: keyMap(key) })
    }

    // Attach to overlay
    keyboard.listenTo(overlayRef)

    // Cleanup
    onCleanup(() => {
      if (keyboard) {
        keyboard.onkeydown = null
        keyboard.onkeyup = null
        keyboard.reset()
      }
    })
  })

  // Helper to stop and prevent event propagation
  const stopPrevent = (handler: (e: any) => void) => (e: any) => {
    e.stopPropagation()
    e.preventDefault()
    handler(e)
  }

  return (
    <textarea
      ref={overlayRef}
      class={`neko-overlay ${props.class || ''}`}
      spellcheck={false}
      tabIndex={0}
      data-gramm="false"
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        width: '100%',
        height: '100%',
        cursor: 'default',
        outline: 0,
        border: 0,
        color: 'transparent',
        background: 'transparent',
        resize: 'none',
        'pointer-events': remote.hosting() ? 'auto' : 'none',
        'z-index': 10,
      }}
      onClick={stopPrevent(() => {})}
      onContextMenu={stopPrevent(() => {})}
      onWheel={stopPrevent(onWheel)}
      onMouseMove={stopPrevent(onMouseMove)}
      onMouseDown={stopPrevent(onMouseDown)}
      onMouseUp={stopPrevent(onMouseUp)}
      onMouseEnter={stopPrevent(onMouseEnter)}
      onMouseLeave={stopPrevent(onMouseLeave)}
      onTouchMove={stopPrevent(onTouchHandler)}
      onTouchStart={stopPrevent(onTouchHandler)}
      onTouchEnd={stopPrevent(onTouchHandler)}
      onCompositionStart={onCompositionStart}
      onCompositionEnd={onCompositionEnd}
    />
  )
}
