/**
 * NekoClient - Business logic and event handlers for Neko protocol
 *
 * Framework-agnostic implementation using callbacks for all UI/state updates.
 * Consumers provide callback handlers to integrate with their framework of choice.
 */
import { BaseClient, BaseClientEvents } from './BaseClient'
import { Member } from '../protocol/types'
import { EVENT } from '../protocol/events'
import { OPCODE_SERVER } from '../protocol/opcodes'
import {
  SystemMessagePayload,
  MemberListPayload,
  MemberDisconnectPayload,
  MemberPayload,
  ControlPayload,
  ControlTargetPayload,
  ChatPayload,
  EmotePayload,
  ControlClipboardPayload,
  ScreenConfigurationsPayload,
  ScreenResolutionPayload,
  BroadcastStatusPayload,
  AdminTargetPayload,
  AdminLockMessage,
  SystemInitPayload,
  AdminLockResource,
  FileTransferListPayload,
} from '../protocol/messages'

/**
 * Callback interface for NekoClient events
 * Consumers must implement these to handle state updates
 */
export interface NekoClientCallbacks {
  // Connection events
  onConnecting?(): void
  onConnected?(sessionId: string): void
  onDisconnected?(reason?: Error): void
  onReconnecting?(): void

  // Media events
  onTrack?(track: MediaStreamTrack, stream: MediaStream): void

  // System events
  onSystemInit?(payload: {
    implicitHosting: boolean
    locks: Record<string, string>
    fileTransfer: boolean
  }): void
  onSystemDisconnect?(message: string): void
  onSystemError?(title: string, message: string): void

  // Member events
  onMembersList?(members: Member[]): void
  onMemberConnected?(member: Member): void
  onMemberDisconnected?(memberId: string): void

  // Control events
  onControlLocked?(memberId: string): void
  onControlReleased?(memberId: string): void
  onControlRequest?(memberId: string): void
  onControlRequesting?(memberId: string): void
  onControlGive?(fromId: string, toId: string): void
  onControlClipboard?(text: string): void

  // Chat events
  onChatMessage?(memberId: string, message: string): void
  onChatEmote?(memberId: string, emote: string): void

  // Screen events
  onScreenConfigurations?(configurations: any): void
  onScreenResolution?(width: number, height: number, rate: number, memberId?: string): void

  // File transfer events
  onFileList?(cwd: string, files: any[]): void

  // Broadcast events
  onBroadcastStatus?(payload: BroadcastStatusPayload): void

  // Data channel events (server opcodes)
  onCursorPosition?(x: number, y: number): void
  onCursorImage?(width: number, height: number, xhot: number, yhot: number, data: ArrayBuffer): void
  onPong?(clientTs1: number, clientTs2: number, serverTs1: number, serverTs2: number): void

  // Admin events
  onAdminBan?(adminId: string, targetId: string): void
  onAdminKick?(adminId: string, targetId: string): void
  onAdminMute?(adminId: string, targetId: string): void
  onAdminUnmute?(adminId: string, targetId: string): void
  onAdminLock?(adminId: string, resource: AdminLockResource): void
  onAdminUnlock?(adminId: string, resource: AdminLockResource): void
  onAdminControl?(adminId: string, targetId?: string): void
  onAdminRelease?(adminId: string, targetId?: string): void
  onAdminGive?(adminId: string, targetId: string): void

  // Member lookup (for event handlers to get member info)
  getMember?(memberId: string): Member | undefined
}

export interface NekoClientEvents extends BaseClientEvents {}

/**
 * NekoClient - Main client implementation
 */
export class NekoClient extends BaseClient {
  private callbacks: NekoClientCallbacks

  constructor(callbacks: NekoClientCallbacks = {}) {
    super()
    this.callbacks = callbacks
  }

  /**
   * Update callbacks after construction
   */
  public setCallbacks(callbacks: NekoClientCallbacks): void {
    this.callbacks = { ...this.callbacks, ...callbacks }
  }

  /**
   * Helper to get member info
   */
  protected member(id: string): Member | undefined {
    return this.callbacks.getMember?.(id)
  }

  /////////////////////////////
  // Internal Events
  /////////////////////////////
  protected [EVENT.RECONNECTING](): void {
    this.callbacks.onReconnecting?.()
  }

  protected [EVENT.CONNECTING](): void {
    this.callbacks.onConnecting?.()
  }

  protected [EVENT.CONNECTED](): void {
    this.callbacks.onConnected?.(this.id)
  }

  protected [EVENT.DISCONNECTED](reason?: Error): void {
    this.callbacks.onDisconnected?.(reason)
  }

  protected [EVENT.TRACK](event: RTCTrackEvent): void {
    const { track, streams } = event

    // Ignore audio tracks (handled by video element)
    if (track.kind === 'audio') {
      return
    }

    this.callbacks.onTrack?.(track, streams[0]!)
  }

  protected [EVENT.DATA](data: ArrayBuffer): void {
    // Parse server opcodes from data channel
    if (!(data instanceof ArrayBuffer) || data.byteLength < 3) {
      this.emit('warn', 'received invalid data channel message')
      return
    }

    const view = new DataView(data)
    const opcode = view.getUint8(0)
    const length = view.getUint16(1, false) // BigEndian

    // Validate length
    if (data.byteLength < 3 + length) {
      this.emit('warn', `data channel message length mismatch: expected ${3 + length}, got ${data.byteLength}`)
      return
    }

    switch (opcode) {
      case OPCODE_SERVER.CURSOR_POSITION: {
        if (length !== 4) {
          this.emit('warn', `invalid CURSOR_POSITION payload length: ${length}`)
          return
        }
        const x = view.getUint16(3, false)
        const y = view.getUint16(5, false)
        this.callbacks.onCursorPosition?.(x, y)
        break
      }

      case OPCODE_SERVER.CURSOR_IMAGE: {
        if (length < 8) {
          this.emit('warn', `invalid CURSOR_IMAGE payload length: ${length}`)
          return
        }
        const width = view.getUint16(3, false)
        const height = view.getUint16(5, false)
        const xhot = view.getUint16(7, false)
        const yhot = view.getUint16(9, false)
        const imageData = data.slice(11)
        this.callbacks.onCursorImage?.(width, height, xhot, yhot, imageData)
        break
      }

      case OPCODE_SERVER.PONG: {
        if (length !== 16) {
          this.emit('warn', `invalid PONG payload length: ${length}`)
          return
        }
        const clientTs1 = view.getUint32(3, false)
        const clientTs2 = view.getUint32(7, false)
        const serverTs1 = view.getUint32(11, false)
        const serverTs2 = view.getUint32(15, false)
        this.callbacks.onPong?.(clientTs1, clientTs2, serverTs1, serverTs2)
        break
      }

      default:
        this.emit('warn', `unknown server opcode: 0x${opcode.toString(16).padStart(2, '0')}`)
    }
  }

  /////////////////////////////
  // System Events
  /////////////////////////////
  protected [EVENT.SYSTEM.INIT]({
    implicit_hosting,
    locks,
    file_transfer,
    heartbeat_interval,
  }: SystemInitPayload): void {
    this.callbacks.onSystemInit?.({
      implicitHosting: implicit_hosting,
      locks,
      fileTransfer: file_transfer,
    })

    // Set up initial locks
    for (const resource in locks) {
      this[EVENT.ADMIN.LOCK]({
        event: EVENT.ADMIN.LOCK,
        resource: resource as AdminLockResource,
        id: locks[resource]!,
      })
    }

    // Set up heartbeat
    if (heartbeat_interval > 0) {
      if (this._ws_heartbeat) clearInterval(this._ws_heartbeat)
      this._ws_heartbeat = window.setInterval(
        () => this.sendMessage(EVENT.CLIENT.HEARTBEAT),
        heartbeat_interval * 1000
      )
    }
  }

  protected [EVENT.SYSTEM.DISCONNECT]({ message }: SystemMessagePayload): void {
    this.onDisconnected(new Error(message))
    this.callbacks.onSystemDisconnect?.(message)
  }

  protected [EVENT.SYSTEM.ERROR]({ title, message }: SystemMessagePayload): void {
    this.callbacks.onSystemError?.(title, message)
  }

  /////////////////////////////
  // Member Events
  /////////////////////////////
  protected [EVENT.MEMBER.LIST]({ members }: MemberListPayload): void {
    this.callbacks.onMembersList?.(members)
  }

  protected [EVENT.MEMBER.CONNECTED](member: MemberPayload): void {
    this.callbacks.onMemberConnected?.(member)
  }

  protected [EVENT.MEMBER.DISCONNECTED]({ id }: MemberDisconnectPayload): void {
    this.callbacks.onMemberDisconnected?.(id)
  }

  /////////////////////////////
  // Control Events
  /////////////////////////////
  protected [EVENT.CONTROL.LOCKED]({ id }: ControlPayload): void {
    this.callbacks.onControlLocked?.(id)
  }

  protected [EVENT.CONTROL.RELEASE]({ id }: ControlPayload): void {
    this.callbacks.onControlReleased?.(id)
  }

  protected [EVENT.CONTROL.REQUEST]({ id }: ControlPayload): void {
    this.callbacks.onControlRequest?.(id)
  }

  protected [EVENT.CONTROL.REQUESTING]({ id }: ControlPayload): void {
    const member = this.member(id)
    // Ignore if member not found or is ignored
    if (!member || member.ignored) {
      return
    }
    this.callbacks.onControlRequesting?.(id)
  }

  protected [EVENT.CONTROL.GIVE]({ id, target }: ControlTargetPayload): void {
    this.callbacks.onControlGive?.(id, target)
  }

  protected [EVENT.CONTROL.CLIPBOARD]({ text }: ControlClipboardPayload): void {
    this.callbacks.onControlClipboard?.(text)
  }

  /////////////////////////////
  // Chat Events
  /////////////////////////////
  protected [EVENT.CHAT.MESSAGE]({ id, content }: ChatPayload): void {
    const member = this.member(id)
    // Ignore if member not found or is ignored
    if (!member || member.ignored) {
      return
    }
    this.callbacks.onChatMessage?.(id, content)
  }

  protected [EVENT.CHAT.EMOTE]({ id, emote }: EmotePayload): void {
    const member = this.member(id)
    // Ignore if member not found or is ignored
    if (!member || member.ignored) {
      return
    }
    this.callbacks.onChatEmote?.(id, emote)
  }

  /////////////////////////////
  // File Transfer Events
  /////////////////////////////
  protected [EVENT.FILETRANSFER.LIST]({ cwd, files }: FileTransferListPayload): void {
    this.callbacks.onFileList?.(cwd, files)
  }

  /////////////////////////////
  // Screen Events
  /////////////////////////////
  protected [EVENT.SCREEN.CONFIGURATIONS]({ configurations }: ScreenConfigurationsPayload): void {
    this.callbacks.onScreenConfigurations?.(configurations)
  }

  protected [EVENT.SCREEN.RESOLUTION]({ id, width, height, rate }: ScreenResolutionPayload): void {
    this.callbacks.onScreenResolution?.(width, height, rate, id)
  }

  /////////////////////////////
  // Broadcast Events
  /////////////////////////////
  protected [EVENT.BROADCAST.STATUS](payload: BroadcastStatusPayload): void {
    this.callbacks.onBroadcastStatus?.(payload)
  }

  /////////////////////////////
  // Admin Events
  /////////////////////////////
  protected [EVENT.ADMIN.BAN]({ id, target }: AdminTargetPayload): void {
    if (!target) return
    this.callbacks.onAdminBan?.(id, target)
  }

  protected [EVENT.ADMIN.KICK]({ id, target }: AdminTargetPayload): void {
    if (!target) return
    this.callbacks.onAdminKick?.(id, target)
  }

  protected [EVENT.ADMIN.MUTE]({ id, target }: AdminTargetPayload): void {
    if (!target) return
    this.callbacks.onAdminMute?.(id, target)
  }

  protected [EVENT.ADMIN.UNMUTE]({ id, target }: AdminTargetPayload): void {
    if (!target) return
    this.callbacks.onAdminUnmute?.(id, target)
  }

  protected [EVENT.ADMIN.LOCK]({ id, resource }: AdminLockMessage): void {
    this.callbacks.onAdminLock?.(id, resource)
  }

  protected [EVENT.ADMIN.UNLOCK]({ id, resource }: AdminLockMessage): void {
    this.callbacks.onAdminUnlock?.(id, resource)
  }

  protected [EVENT.ADMIN.CONTROL]({ id, target }: AdminTargetPayload): void {
    this.callbacks.onAdminControl?.(id, target)
  }

  protected [EVENT.ADMIN.RELEASE]({ id, target }: AdminTargetPayload): void {
    this.callbacks.onAdminRelease?.(id, target)
  }

  protected [EVENT.ADMIN.GIVE]({ id, target }: AdminTargetPayload): void {
    if (!target) return
    this.callbacks.onAdminGive?.(id, target)
  }
}
