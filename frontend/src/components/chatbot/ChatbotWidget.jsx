import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageSquare, X, Send, Loader2, Bot, User } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { aiAPI } from '@/services/api'

const QUICK_ACTION_KEYS = ['chatbot.quick1', 'chatbot.quick2', 'chatbot.quick3', 'chatbot.quick4']

function MessageBubble({ msg }) {
  const isBot = msg.role === 'assistant'
  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      className={`flex gap-2 ${isBot ? '' : 'flex-row-reverse'}`}
    >
      <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${isBot ? 'bg-orange-100' : 'bg-gray-100'}`}>
        {isBot ? <Bot size={14} className="text-orange-600" /> : <User size={14} className="text-gray-600" />}
      </div>
      <div className={`max-w-[78%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
        isBot
          ? 'bg-white border border-gray-100 text-gray-700 rounded-tl-sm shadow-sm'
          : 'bg-orange-500 text-white rounded-tr-sm'
      }`}>
        {msg.content}
      </div>
    </motion.div>
  )
}

export default function ChatbotWidget() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState([
    { role: 'assistant', content: t('chatbot.greeting') }
  ])
  const [sessionId, setSessionId] = useState(null)
  const bottomRef = useRef(null)

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, open])

  const chatMutation = useMutation({
    mutationFn: (msg) => aiAPI.chat({ message: msg, session_id: sessionId }),
    onSuccess: (res) => {
      const data = res.data.data
      if (data.session_id) setSessionId(data.session_id)
      setMessages((m) => [...m, { role: 'assistant', content: data.reply || data.message }])
    },
    onError: () => {
      setMessages((m) => [...m, { role: 'assistant', content: t('chatbot.error') }])
    },
  })

  const send = (text) => {
    const msg = (text || input).trim()
    if (!msg) return
    setMessages((m) => [...m, { role: 'user', content: msg }])
    setInput('')
    chatMutation.mutate(msg)
  }

  return (
    <>
      {/* Floating button */}
      <motion.button
        onClick={() => setOpen((v) => !v)}
        animate={open ? { rotate: 0 } : { rotate: 0 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-orange-500 text-white rounded-full shadow-lg shadow-orange-500/40 flex items-center justify-center"
        aria-label={t('chatbot.openAria')}
      >
        <AnimatePresence mode="wait">
          {open
            ? <motion.div key="x" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }}><X size={22} /></motion.div>
            : <motion.div key="chat" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }}><MessageSquare size={22} /></motion.div>
          }
        </AnimatePresence>
      </motion.button>

      {/* Chat window */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
            className="fixed bottom-24 right-6 z-50 w-80 sm:w-96 h-[28rem] bg-white rounded-2xl shadow-2xl border border-gray-100 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center gap-3 px-4 py-3.5 bg-gradient-to-r from-orange-500 to-orange-600">
              <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
                <Bot size={16} className="text-white" />
              </div>
              <div>
                <p className="font-semibold text-white text-sm">{t('chatbot.assistant')}</p>
                <div className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 bg-green-300 rounded-full" />
                  <p className="text-orange-100 text-xs">{t('chatbot.online')}</p>
                </div>
              </div>
              <button onClick={() => setOpen(false)} className="ml-auto p-1 rounded-lg hover:bg-white/20 text-white/70 hover:text-white">
                <X size={16} />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-gray-50/50">
              {messages.map((msg, i) => <MessageBubble key={i} msg={msg} />)}
              {chatMutation.isPending && (
                <div className="flex gap-2">
                  <div className="w-7 h-7 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
                    <Bot size={14} className="text-orange-600" />
                  </div>
                  <div className="bg-white border border-gray-100 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
                    <div className="flex gap-1 items-center">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <motion.div key={i} animate={{ y: [0, -4, 0] }}
                          transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
                          className="w-1.5 h-1.5 bg-gray-400 rounded-full" />
                      ))}
                    </div>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Quick actions (shown when only 1 message) */}
            {messages.length === 1 && (
              <div className="px-3 py-2 flex flex-wrap gap-1.5 border-t border-gray-100">
                {QUICK_ACTION_KEYS.map((key) => (
                  <button key={key} onClick={() => send(t(key))}
                    className="text-xs px-3 py-1.5 rounded-full border border-orange-200 text-orange-600 bg-orange-50 hover:bg-orange-100 transition-colors">
                    {t(key)}
                  </button>
                ))}
              </div>
            )}

            {/* Input */}
            <div className="px-3 py-3 border-t border-gray-100 bg-white">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), send())}
                  placeholder={t('chatbot.placeholder')}
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                />
                <button onClick={() => send()}
                  disabled={!input.trim() || chatMutation.isPending}
                  className="w-10 h-10 bg-orange-500 text-white rounded-xl flex items-center justify-center disabled:opacity-40 hover:bg-orange-600 transition-colors">
                  {chatMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
