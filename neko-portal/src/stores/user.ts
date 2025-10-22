/**
 * User Store - Manages current user and member list
 */
import { createStore } from 'solid-js/store'
import { createMemo } from 'solid-js'
import { Member } from '../core/protocol/types'

export interface UserState {
  id: string
  members: Record<string, Member>
}

const initialState: UserState = {
  id: '',
  members: {},
}

/**
 * Sanitize display name (basic HTML entity escaping)
 */
function sanitizeText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

export function createUserStore() {
  const [state, setState] = createStore<UserState>({ ...initialState })

  // Computed values
  const member = createMemo(() => state.members[state.id] || null)
  const admin = createMemo(() => (state.members[state.id] ? state.members[state.id]!.admin : false))
  const muted = createMemo(() => (state.members[state.id] ? state.members[state.id]!.muted : false))

  // Actions
  const actions = {
    setIgnored(id: string, ignored: boolean) {
      setState('members', id, 'ignored', ignored)
    },

    setMuted(id: string, muted: boolean) {
      setState('members', id, 'muted', muted)
    },

    setMembers(members: Member[]) {
      const data: Record<string, Member> = {}
      for (const member of members) {
        data[member.id] = {
          connected: true,
          ...member,
          displayname: sanitizeText(member.displayname),
        }
      }
      setState('members', data)
    },

    setMember(id: string) {
      setState('id', id)
    },

    addMember(member: Member) {
      setState('members', member.id, {
        connected: true,
        ...member,
        displayname: sanitizeText(member.displayname),
      })
    },

    delMember(id: string) {
      setState('members', id, 'connected', false)
    },

    getMember(id: string): Member | undefined {
      return state.members[id]
    },

    reset() {
      setState('members', {})
    },
  }

  return {
    state,
    member,
    admin,
    muted,
    ...actions,
  }
}

export type UserStore = ReturnType<typeof createUserStore>
