/**
 * Binary protocol opcodes for user input data channel
 */
export const OPCODE = {
  MOVE: 0x01,     // Mouse move (7 bytes: opcode + length + x + y)
  SCROLL: 0x02,   // Mouse scroll (7 bytes: opcode + length + dx + dy)
  KEY_DOWN: 0x03, // Key/button down (11 bytes: opcode + length + keycode)
  KEY_UP: 0x04,   // Key/button up (11 bytes: opcode + length + keycode)
} as const
