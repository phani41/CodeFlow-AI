import { create } from 'zustand';
type EditorState = { draft: string; setDraft: (draft: string) => void; toast: string; notify: (toast: string) => void; clearToast: () => void };
export const useEditorStore = create<EditorState>((set) => ({ draft: 'const scores = [72, 91, 64];\nlet total = 0;\nfor (let i = 0; i < scores.length; i++) {\n  total += scores[i];\n}\nconsole.log("Average", total / scores.length);', setDraft: (draft) => set({ draft }), toast: '', notify: (toast) => { set({ toast }); window.setTimeout(() => set({ toast: '' }), 3200); }, clearToast: () => set({ toast: '' }) }));
