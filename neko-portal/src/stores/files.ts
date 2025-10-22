/**
 * Files Store - File transfer state
 */
import { createStore } from 'solid-js/store'
import { FileListItem, FileTransfer } from '../core/protocol/types'

export interface FilesState {
  cwd: string
  list: FileListItem[]
  transfers: FileTransfer[]
}

const initialState: FilesState = {
  cwd: '',
  list: [],
  transfers: [],
}

export function createFilesStore() {
  const [state, setState] = createStore<FilesState>({ ...initialState })

  // Actions
  const actions = {
    setCwd(cwd: string) {
      setState('cwd', cwd)
    },

    setFileList(files: FileListItem[]) {
      setState('list', files)
    },

    addTransfer(transfer: FileTransfer) {
      setState('transfers', [...state.transfers, transfer])
    },

    updateTransfer(id: number, updates: Partial<FileTransfer>) {
      setState(
        'transfers',
        (t) => t.id === id,
        updates as any
      )
    },

    removeTransfer(id: number) {
      setState('transfers', state.transfers.filter((t) => t.id !== id))
    },

    reset() {
      setState({ ...initialState })
    },
  }

  return {
    state,
    ...actions,
  }
}

export type FilesStore = ReturnType<typeof createFilesStore>
