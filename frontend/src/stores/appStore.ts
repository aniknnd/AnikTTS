import { create } from 'zustand'
export type Page = 'dashboard' | 'models' | 'clone' | 'studio' | 'transcribe' | 'profiles' | 'history' | 'settings'
type State = { page: Page; setPage: (p: Page) => void }
export const useAppStore = create<State>((set) => ({ page: 'dashboard', setPage: (page) => set({ page }) }))
