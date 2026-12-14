import { lazy, Suspense, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Bot } from 'lucide-react';
import useAuthStore from '../../auth/store';
import { isBotVisible } from '../botVisibility';

// Only the floating button is in the main bundle. The chat window (with the Markdown renderer) is a separate
// chunk that loads the first time the bot is opened (or when the pointer reaches the button).
const loadPanel = () => import('./ChatBotPanel');
const ChatBotPanel = lazy(loadPanel);

export default function ChatBot() {
  const [open, setOpen] = useState(false);
  const [everOpened, setEverOpened] = useState(false);
  const { user } = useAuthStore();
  const { pathname } = useLocation();
  if (!isBotVisible(user, pathname)) return null; // not on the chat page, and only for students and alumni

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => { setEverOpened(true); setOpen(true); }}
          onMouseEnter={loadPanel}
          onFocus={loadPanel}
          aria-label="Open AlumiBot"
          title="Ask AlumiBot"
          className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 w-12 h-12 sm:w-14 sm:h-14 bg-primary-600 hover:bg-primary-500 rounded-full shadow-lg shadow-primary-600/30 ring-1 ring-white/20 flex items-center justify-center z-40 transition-all hover:scale-105 active:scale-95 group"
        >
          <Bot className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
          <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-white dark:border-slate-900" />
        </button>
      )}
      {everOpened && (
        <Suspense fallback={null}>
          <ChatBotPanel open={open} setOpen={setOpen} />
        </Suspense>
      )}
    </>
  );
}
