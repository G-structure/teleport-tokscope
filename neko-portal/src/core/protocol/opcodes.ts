/**
 * Binary protocol opcodes for user input data channel (client to server)
 *
 * All messages use a 3-byte header:
 * - Byte 0: Opcode (uint8)
 * - Bytes 1-2: Payload length (uint16, BigEndian)
 *
 * Reference: neko/server/internal/webrtc/payload/receive.go
 */
export const OPCODE = {
  // Mouse and keyboard input
  MOVE: 0x01,        // Mouse move - Payload: X (uint16), Y (uint16)
  SCROLL: 0x02,      // Mouse scroll - Payload: DeltaX (int16), DeltaY (int16), ControlKey (bool)
  KEY_DOWN: 0x03,    // Keyboard key down - Payload: Key (uint32)
  KEY_UP: 0x04,      // Keyboard key up - Payload: Key (uint32)
  BTN_DOWN: 0x05,    // Mouse button down - Payload: Key (uint32)
  BTN_UP: 0x06,      // Mouse button up - Payload: Key (uint32)

  // Latency measurement
  PING: 0x07,        // Ping - Payload: ClientTs1 (uint32), ClientTs2 (uint32)

  // Touch events
  TOUCH_BEGIN: 0x08,  // Touch start - Payload: TouchId (uint32), X (int32), Y (int32), Pressure (uint8)
  TOUCH_UPDATE: 0x09, // Touch move - Payload: TouchId (uint32), X (int32), Y (int32), Pressure (uint8)
  TOUCH_END: 0x0a,    // Touch end - Payload: TouchId (uint32), X (int32), Y (int32), Pressure (uint8)
} as const

/**
 * Binary protocol opcodes for server responses (server to client)
 *
 * Reference: neko/server/internal/webrtc/payload/send.go
 */
export const OPCODE_SERVER = {
  CURSOR_POSITION: 0x01, // Server cursor position - Payload: X (uint16), Y (uint16)
  CURSOR_IMAGE: 0x02,    // Server cursor image - Payload: Width, Height, Xhot, Yhot (uint16 each) + PNG data
  PONG: 0x03,            // Pong response - Payload: ClientTs1, ClientTs2, ServerTs1, ServerTs2 (uint32 each)
} as const

export type OpcodeType = typeof OPCODE[keyof typeof OPCODE]
export type OpcodeServerType = typeof OPCODE_SERVER[keyof typeof OPCODE_SERVER]
