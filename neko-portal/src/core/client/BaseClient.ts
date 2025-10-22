/**
 * BaseClient - Framework-agnostic WebRTC/WebSocket foundation
 *
 * Handles the core WebRTC peer connection, WebSocket signaling,
 * and binary data channel for user input.
 */
import EventEmitter from 'eventemitter3'
import { OPCODE } from '../protocol/opcodes'
import { EVENT, WebSocketEvents } from '../protocol/events'
import {
  WebSocketMessages,
  WebSocketPayloads,
  SignalProvidePayload,
  SignalCandidatePayload,
  SignalOfferPayload,
  SignalAnswerMessage,
} from '../protocol/messages'

export interface BaseClientEvents {
  info: (...message: any[]) => void
  warn: (...message: any[]) => void
  debug: (...message: any[]) => void
  error: (error: Error) => void
}

export abstract class BaseClient extends EventEmitter<BaseClientEvents> {
  protected _ws?: WebSocket
  protected _ws_heartbeat?: number
  protected _peer?: RTCPeerConnection
  protected _channel?: RTCDataChannel
  protected _timeout?: number
  protected _displayname?: string
  protected _state: RTCIceConnectionState = 'disconnected'
  protected _id = ''
  protected _candidates: RTCIceCandidate[] = []

  get id(): string {
    return this._id
  }

  get supported(): boolean {
    return (
      typeof RTCPeerConnection !== 'undefined' &&
      typeof RTCPeerConnection.prototype.addTransceiver !== 'undefined'
    )
  }

  get socketOpen(): boolean {
    return typeof this._ws !== 'undefined' && this._ws.readyState === WebSocket.OPEN
  }

  get peerConnected(): boolean {
    return (
      typeof this._peer !== 'undefined' &&
      ['connected', 'checking', 'completed'].includes(this._state)
    )
  }

  get connected(): boolean {
    return this.peerConnected && this.socketOpen
  }

  /**
   * Connect to the Neko server
   */
  public connect(url: string, password: string, displayname: string): void {
    if (this.socketOpen) {
      this.emit('warn', 'attempting to create websocket while connection open')
      return
    }

    if (!this.supported) {
      this.onDisconnected(new Error('browser does not support webrtc (RTCPeerConnection missing)'))
      return
    }

    this._displayname = displayname
    this[EVENT.CONNECTING]()

    try {
      this._ws = new WebSocket(
        `${url}?password=${encodeURIComponent(password)}&username=${encodeURIComponent(displayname)}`
      )
      this.emit('debug', `connecting to ${this._ws.url}`)
      this._ws.onmessage = this.onMessage.bind(this)
      this._ws.onerror = () => this.onError.bind(this)
      this._ws.onclose = () => this.onDisconnected.bind(this, new Error('websocket closed'))
      this._timeout = window.setTimeout(this.onTimeout.bind(this), 15000)
    } catch (err: any) {
      this.onDisconnected(err)
    }
  }

  /**
   * Disconnect and clean up all resources
   */
  protected disconnect(): void {
    // Clear timers
    if (this._timeout) {
      clearTimeout(this._timeout)
      this._timeout = undefined
    }

    if (this._ws_heartbeat) {
      clearInterval(this._ws_heartbeat)
      this._ws_heartbeat = undefined
    }

    // Close WebSocket
    if (this._ws) {
      this._ws.onmessage = () => {}
      this._ws.onerror = () => {}
      this._ws.onclose = () => {}

      try {
        this._ws.close()
      } catch (err) {
        // Ignore errors during cleanup
      }

      this._ws = undefined
    }

    // Close data channel
    if (this._channel) {
      this._channel.onmessage = () => {}
      this._channel.onerror = () => {}
      this._channel.onclose = () => {}

      try {
        this._channel.close()
      } catch (err) {
        // Ignore errors during cleanup
      }

      this._channel = undefined
    }

    // Close peer connection
    if (this._peer) {
      this._peer.onconnectionstatechange = () => {}
      this._peer.onsignalingstatechange = () => {}
      this._peer.oniceconnectionstatechange = () => {}
      this._peer.ontrack = () => {}

      try {
        this._peer.close()
      } catch (err) {
        // Ignore errors during cleanup
      }

      this._peer = undefined
    }

    this._state = 'disconnected'
    this._displayname = undefined
    this._id = ''
  }

  /**
   * Send binary input data over the data channel
   */
  public sendData(event: 'wheel' | 'mousemove', data: { x: number; y: number }): void
  public sendData(event: 'mousedown' | 'mouseup', data: { key: number }): void
  public sendData(event: 'keydown' | 'keyup', data: { key: number }): void
  public sendData(event: 'ping', data: { ts1: number; ts2: number }): void
  public sendData(
    event: 'touchbegin' | 'touchupdate' | 'touchend',
    data: { id: number; x: number; y: number; pressure: number }
  ): void
  public sendData(event: string, data: any): void {
    console.log('[BaseClient] sendData called:', event, data, 'connected:', this.connected)

    if (!this.connected) {
      this.emit('warn', 'attempting to send data while disconnected')
      console.error('[BaseClient] Not connected! socketOpen:', this.socketOpen, 'peerConnected:', this.peerConnected)
      return
    }

    let buffer: ArrayBuffer
    let payload: DataView

    switch (event) {
      case 'mousemove':
        buffer = new ArrayBuffer(7)
        payload = new DataView(buffer)
        payload.setUint8(0, OPCODE.MOVE)
        payload.setUint16(1, 4, true)
        payload.setUint16(3, data.x, true)
        payload.setUint16(5, data.y, true)
        break
      case 'wheel':
        buffer = new ArrayBuffer(7)
        payload = new DataView(buffer)
        payload.setUint8(0, OPCODE.SCROLL)
        payload.setUint16(1, 4, true)
        payload.setInt16(3, data.x, true)
        payload.setInt16(5, data.y, true)
        break
      case 'keydown':
        buffer = new ArrayBuffer(11)
        payload = new DataView(buffer)
        payload.setUint8(0, OPCODE.KEY_DOWN)
        payload.setUint16(1, 8, true)
        payload.setBigUint64(3, BigInt(data.key), true)
        break
      case 'keyup':
        buffer = new ArrayBuffer(11)
        payload = new DataView(buffer)
        payload.setUint8(0, OPCODE.KEY_UP)
        payload.setUint16(1, 8, true)
        payload.setBigUint64(3, BigInt(data.key), true)
        break
      case 'mousedown':
        buffer = new ArrayBuffer(11)
        payload = new DataView(buffer)
        payload.setUint8(0, OPCODE.BTN_DOWN)
        payload.setUint16(1, 8, true)
        payload.setBigUint64(3, BigInt(data.key), true)
        break
      case 'mouseup':
        buffer = new ArrayBuffer(11)
        payload = new DataView(buffer)
        payload.setUint8(0, OPCODE.BTN_UP)
        payload.setUint16(1, 8, true)
        payload.setBigUint64(3, BigInt(data.key), true)
        break
      case 'ping':
        buffer = new ArrayBuffer(11)
        payload = new DataView(buffer)
        payload.setUint8(0, OPCODE.PING)
        payload.setUint16(1, 8, true)
        payload.setUint32(3, data.ts1, true)
        payload.setUint32(7, data.ts2, true)
        break
      case 'touchbegin':
        buffer = new ArrayBuffer(16)
        payload = new DataView(buffer)
        payload.setUint8(0, OPCODE.TOUCH_BEGIN)
        payload.setUint16(1, 13, true)
        payload.setUint32(3, data.id, true)
        payload.setInt32(7, data.x, true)
        payload.setInt32(11, data.y, true)
        payload.setUint8(15, data.pressure)
        break
      case 'touchupdate':
        buffer = new ArrayBuffer(16)
        payload = new DataView(buffer)
        payload.setUint8(0, OPCODE.TOUCH_UPDATE)
        payload.setUint16(1, 13, true)
        payload.setUint32(3, data.id, true)
        payload.setInt32(7, data.x, true)
        payload.setInt32(11, data.y, true)
        payload.setUint8(15, data.pressure)
        break
      case 'touchend':
        buffer = new ArrayBuffer(16)
        payload = new DataView(buffer)
        payload.setUint8(0, OPCODE.TOUCH_END)
        payload.setUint16(1, 13, true)
        payload.setUint32(3, data.id, true)
        payload.setInt32(7, data.x, true)
        payload.setInt32(11, data.y, true)
        payload.setUint8(15, data.pressure)
        break
      default:
        this.emit('warn', `unknown data event: ${event}`)
        return
    }

    // @ts-ignore - buffer is always defined if we reach here
    console.log('[BaseClient] Sending buffer via data channel, size:', buffer.byteLength)
    this._channel!.send(buffer)
    console.log('[BaseClient] Buffer sent successfully')
  }

  /**
   * Send a WebSocket message
   */
  public sendMessage(event: WebSocketEvents, payload?: WebSocketPayloads): void {
    if (!this.connected) {
      this.emit('warn', 'attempting to send message while disconnected')
      return
    }
    this.emit('debug', `sending event '${event}' ${payload ? 'with payload: ' : ''}`, payload)
    this._ws!.send(JSON.stringify({ event, ...payload }))
  }

  /**
   * Create RTCPeerConnection
   */
  public async createPeer(lite: boolean, servers: RTCIceServer[]): Promise<void> {
    this.emit('debug', 'creating peer')
    if (!this.socketOpen) {
      this.emit(
        'warn',
        'attempting to create peer with no websocket: ',
        this._ws ? `state: ${this._ws.readyState}` : 'no socket'
      )
      return
    }

    if (this.peerConnected) {
      this.emit('warn', 'attempting to create peer while connected')
      return
    }

    // Create peer with or without ICE servers (ICE lite mode)
    if (lite !== true) {
      this._peer = new RTCPeerConnection({ iceServers: servers })
    } else {
      this._peer = new RTCPeerConnection()
    }

    // Connection state logging
    this._peer.onconnectionstatechange = () => {
      this.emit('debug', 'peer connection state changed', this._peer?.connectionState)
    }

    this._peer.onsignalingstatechange = () => {
      this.emit('debug', 'peer signaling state changed', this._peer?.signalingState)
    }

    // ICE connection state handling
    this._peer.oniceconnectionstatechange = () => {
      this._state = this._peer!.iceConnectionState
      this.emit('debug', `peer ice connection state changed: ${this._peer!.iceConnectionState}`)

      switch (this._state) {
        case 'checking':
          // Clear connection timeout once ICE checking starts
          if (this._timeout) {
            clearTimeout(this._timeout)
            this._timeout = undefined
          }
          break
        case 'connected':
          this.onConnected()
          break
        case 'disconnected':
          // Temporary disconnection - trigger reconnecting
          this[EVENT.RECONNECTING]()
          break
        case 'failed':
        case 'closed':
          // Permanent failure - disconnect completely
          this.onDisconnected(new Error(`peer ${this._state}`))
          break
      }
    }

    // Media track reception
    this._peer.ontrack = this.onTrack.bind(this)

    // ICE candidate handling
    this._peer.onicecandidate = (event: RTCPeerConnectionIceEvent) => {
      if (!event.candidate) {
        this.emit('debug', 'sent all local ICE candidates')
        return
      }

      const init = event.candidate.toJSON()
      this.emit('debug', 'sending local ICE candidate', init)

      this._ws!.send(
        JSON.stringify({
          event: EVENT.SIGNAL.CANDIDATE,
          data: JSON.stringify(init),
        })
      )
    }

    // Renegotiation handling
    this._peer.onnegotiationneeded = async () => {
      this.emit('warn', 'negotiation is needed')

      const d = await this._peer!.createOffer()
      await this._peer!.setLocalDescription(d)

      this._ws!.send(
        JSON.stringify({
          event: EVENT.SIGNAL.OFFER,
          sdp: d.sdp,
        })
      )
    }

    // Create data channel for binary input
    this._channel = this._peer.createDataChannel('data')
    this._channel.onerror = this.onError.bind(this)
    this._channel.onmessage = this.onData.bind(this)
    this._channel.onclose = this.onDisconnected.bind(this, new Error('peer data channel closed'))
  }

  /**
   * Set remote SDP offer and create answer
   */
  public async setRemoteOffer(sdp: string): Promise<void> {
    if (!this._peer) {
      this.emit('warn', 'attempting to set remote offer while disconnected')
      return
    }

    await this._peer.setRemoteDescription({ type: 'offer', sdp })

    // Add buffered ICE candidates
    for (const candidate of this._candidates) {
      await this._peer.addIceCandidate(candidate)
    }
    this._candidates = []

    try {
      const d = await this._peer.createAnswer()

      // Enable stereo audio for Chromium
      d.sdp = d.sdp?.replace(/(stereo=1;)?useinbandfec=1/, 'useinbandfec=1;stereo=1')

      this._peer!.setLocalDescription(d)

      this._ws!.send(
        JSON.stringify({
          event: EVENT.SIGNAL.ANSWER,
          sdp: d.sdp,
          displayname: this._displayname,
        })
      )
    } catch (err: any) {
      this.emit('error', err)
    }
  }

  /**
   * Set remote SDP answer
   */
  public async setRemoteAnswer(sdp: string): Promise<void> {
    if (!this._peer) {
      this.emit('warn', 'attempting to set remote answer while disconnected')
      return
    }

    await this._peer.setRemoteDescription({ type: 'answer', sdp })
  }

  /**
   * Handle incoming WebSocket messages
   */
  private async onMessage(e: MessageEvent): Promise<void> {
    const { event, ...payload } = JSON.parse(e.data) as WebSocketMessages

    this.emit('debug', `received websocket event ${event} ${payload ? 'with payload: ' : ''}`, payload)

    // Handle signaling events directly
    if (event === EVENT.SIGNAL.PROVIDE) {
      const { sdp, lite, ice, id } = payload as SignalProvidePayload
      this._id = id
      await this.createPeer(lite, ice)
      await this.setRemoteOffer(sdp)
      return
    }

    if (event === EVENT.SIGNAL.OFFER) {
      const { sdp } = payload as SignalOfferPayload
      await this.setRemoteOffer(sdp)
      return
    }

    if (event === EVENT.SIGNAL.ANSWER) {
      const { sdp } = payload as SignalAnswerMessage
      await this.setRemoteAnswer(sdp)
      return
    }

    if (event === EVENT.SIGNAL.CANDIDATE) {
      const { data } = payload as SignalCandidatePayload
      const candidate: RTCIceCandidate = JSON.parse(data)
      if (this._peer) {
        this._peer.addIceCandidate(candidate)
      } else {
        // Buffer candidates until peer is ready
        this._candidates.push(candidate)
      }
      return
    }

    // Dynamic event dispatch - call method matching event name
    // @ts-ignore
    if (typeof this[event] === 'function') {
      // @ts-ignore
      this[event](payload)
    } else {
      this[EVENT.MESSAGE](event, payload)
    }
  }

  /**
   * Handle incoming data channel messages
   * Server sends binary messages with opcodes: CURSOR_POSITION, CURSOR_IMAGE, PONG
   */
  private onData(e: MessageEvent): void {
    // Pass raw data to subclass for processing
    // Subclass should parse based on OPCODE_SERVER constants
    this[EVENT.DATA](e.data)
  }

  /**
   * Handle media track reception
   */
  private onTrack(event: RTCTrackEvent): void {
    this.emit('debug', `received ${event.track.kind} track from peer: ${event.track.id}`, event)
    const stream = event.streams[0]
    if (!stream) {
      this.emit('warn', `no stream provided for track ${event.track.id}(${event.track.label})`)
      return
    }
    this[EVENT.TRACK](event)
  }

  /**
   * Handle errors
   */
  private onError(event: Event): void {
    this.emit('error', (event as ErrorEvent).error)
  }

  /**
   * Handle successful connection
   */
  private onConnected(): void {
    if (this._timeout) {
      clearTimeout(this._timeout)
      this._timeout = undefined
    }

    if (!this.connected) {
      this.emit('warn', 'onConnected called while being disconnected')
      return
    }

    this.emit('debug', 'connected')
    this[EVENT.CONNECTED]()
  }

  /**
   * Handle connection timeout
   */
  private onTimeout(): void {
    this.emit('debug', 'connection timeout')
    if (this._timeout) {
      clearTimeout(this._timeout)
      this._timeout = undefined
    }
    this.onDisconnected(new Error('connection timeout'))
  }

  /**
   * Handle disconnection
   */
  protected onDisconnected(reason?: Error): void {
    this.disconnect()
    this.emit('debug', 'disconnected:', reason)
    this[EVENT.DISCONNECTED](reason)
  }

  /**
   * Handle unhandled WebSocket events
   */
  protected [EVENT.MESSAGE](event: string, payload: any): void {
    this.emit('warn', `unhandled websocket event '${event}':`, payload)
  }

  // Abstract methods that must be implemented by subclasses
  protected abstract [EVENT.RECONNECTING](): void
  protected abstract [EVENT.CONNECTING](): void
  protected abstract [EVENT.CONNECTED](): void
  protected abstract [EVENT.DISCONNECTED](reason?: Error): void
  protected abstract [EVENT.TRACK](event: RTCTrackEvent): void
  protected abstract [EVENT.DATA](data: any): void
}
