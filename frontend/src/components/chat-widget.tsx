import { useEffect, useRef, useState, type FormEvent } from "react"
import { Bot, Clock3, History, LoaderCircle, MessageCircle, Plus, Send, Sparkles, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { apiErrorMessage, chatApi, type ChatConversation } from "@/lib/api"
import { cn } from "@/lib/utils"
import { useAuthStore } from "@/store/auth"
import { usePrefsStore } from "@/store/prefs"

type ChatMessage = { role: "user" | "assistant"; content: string }

const welcomeMessage: ChatMessage = {
  role: "assistant",
  content: "Hi! I can help you understand your spending, budgets, upcoming payments, and savings goals using your saved records.",
}

const suggestedQuestions = [
  "How much did I spend this month?",
  "Show my upcoming payments",
  "How can I save more?",
]

interface ChatWidgetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ChatWidget({ open: isOpen, onOpenChange }: ChatWidgetProps) {
  const month = usePrefsStore((state) => state.month)
  const userId = useAuthStore((state) => state.user?.id)
  const [message, setMessage] = useState("")
  const [messages, setMessages] = useState<ChatMessage[]>([welcomeMessage])
  const [conversations, setConversations] = useState<ChatConversation[]>([])
  const [conversationId, setConversationId] = useState<number | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [isLoadingConversation, setIsLoadingConversation] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<ChatConversation | "all" | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState("")
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isOpen && !showHistory) inputRef.current?.focus()
  }, [isOpen, showHistory])

  useEffect(() => {
    if (isOpen && !showHistory) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })
    }
  }, [messages, isSending, isOpen, showHistory])

  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    setIsLoadingHistory(true)
    chatApi.conversations()
      .then((items) => { if (!cancelled) setConversations(items) })
      .catch((requestError) => {
        if (!cancelled) setError(apiErrorMessage(requestError, "Could not load chat history."))
      })
      .finally(() => { if (!cancelled) setIsLoadingHistory(false) })
    return () => { cancelled = true }
  }, [isOpen, userId])

  function startNewChat() {
    if (isSending || isLoadingConversation) return
    setConversationId(null)
    setMessages([welcomeMessage])
    setMessage("")
    setError("")
    setShowHistory(false)
  }

  async function openConversation(conversation: ChatConversation) {
    setIsLoadingConversation(true)
    setError("")
    try {
      const stored = await chatApi.conversation(conversation.id)
      setConversationId(stored.id)
      setMessages(stored.messages.length
        ? stored.messages.map(({ role, content }) => ({ role, content }))
        : [welcomeMessage])
      setShowHistory(false)
    } catch (requestError) {
      setError(apiErrorMessage(requestError, "Could not open this conversation."))
    } finally {
      setIsLoadingConversation(false)
    }
  }

  function resetConversation() {
    setConversationId(null)
    setMessages([welcomeMessage])
    setMessage("")
  }

  async function confirmDelete() {
    if (!deleteTarget || isDeleting) return
    setIsDeleting(true)
    setError("")
    try {
      if (deleteTarget === "all") {
        await chatApi.clearConversations()
        setConversations([])
        resetConversation()
        toast.success("Chat history cleared")
      } else {
        await chatApi.deleteConversation(deleteTarget.id)
        setConversations((current) => current.filter((item) => item.id !== deleteTarget.id))
        if (conversationId === deleteTarget.id) resetConversation()
        toast.success("Conversation deleted")
      }
      setDeleteTarget(null)
    } catch (requestError) {
      setError(apiErrorMessage(requestError, "Could not delete chat history."))
    } finally {
      setIsDeleting(false)
    }
  }

  async function sendText(rawText: string) {
    const text = rawText.trim()
    if (!text || isSending) return

    setMessage("")
    setError("")
    setMessages((current) => [...current, { role: "user", content: text }])
    setIsSending(true)

    try {
      const response = await chatApi.ask(text, conversationId, month)
      setConversationId(response.conversation_id)
      setMessages((current) => [...current, { role: "assistant", content: response.reply }])
      try {
        setConversations(await chatApi.conversations())
      } catch {
        // The answer is saved; keep it visible even if the history refresh fails.
      }
    } catch (requestError) {
      setMessages((current) => current.slice(0, -1))
      setMessage(text)
      setError(apiErrorMessage(requestError, "Could not send your message."))
    } finally {
      setIsSending(false)
    }
  }

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void sendText(message)
  }

  return (
    <>
      {isOpen && (
        <section
          className="chat-panel-enter fixed inset-0 z-50 flex min-h-0 flex-col overflow-hidden border-0 bg-card shadow-[0_28px_90px_-25px_color-mix(in_oklab,var(--foreground)_38%,transparent)] md:inset-auto md:top-auto md:bottom-24 md:right-6 md:h-[min(780px,calc(100svh-8rem))] md:w-[min(680px,calc(100vw-3rem))] md:rounded-[24px] md:border md:border-border/80"
          aria-label="MoneyFlow AI chat assistant"
          role="dialog"
          aria-modal="false"
        >
          <header className="chat-header-depth relative overflow-hidden bg-gradient-to-br from-primary via-primary to-[color-mix(in_oklab,var(--primary)_72%,var(--mint))] px-4 pb-4 pt-[calc(1rem+env(safe-area-inset-top))] text-primary-foreground sm:px-5 md:pt-4">
            <span className="chat-header-orbit chat-header-orbit-a pointer-events-none absolute -right-8 -top-12 size-36 rounded-full border border-white/10 bg-white/5" />
            <span className="chat-header-orbit chat-header-orbit-b pointer-events-none absolute -right-1 -top-5 size-20 rounded-full border border-white/10" />
            <div className="relative">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="absolute right-0 top-0 grid size-8 place-items-center rounded-xl text-primary-foreground/80 transition-colors hover:bg-white/15 hover:text-white"
                aria-label="Close chat"
              >
                <X className="size-4" />
              </button>

              <div className="flex min-w-0 items-center gap-3 pr-10">
                <span className="chat-assistant-orb grid size-10 shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/15 shadow-inner backdrop-blur-sm">
                  <Bot className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-heading text-sm font-bold">MoneyFlow AI</p>
                  <p className="mt-0.5 text-[11.5px] text-primary-foreground/80">
                    Your Personal finance assistant
                  </p>
                </div>
              </div>

              <div className="mt-4 mb-1 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => { setShowHistory((current) => !current); setError("") }}
                  className={cn("flex h-8 items-center gap-1.5 rounded-xl border border-white/15 px-3 text-[11.5px] font-medium transition-colors hover:bg-white/15", showHistory && "bg-white/15")}
                  aria-label={showHistory ? "Close chat history" : "Open chat history"}
                  aria-pressed={showHistory}
                >
                  <History className="size-3.5" />
                  History
                </button>
                <button
                  type="button"
                  onClick={startNewChat}
                  disabled={isSending || isLoadingConversation}
                  className="flex h-8 items-center gap-1.5 rounded-xl border border-white/15 bg-white/15 px-3 text-[11.5px] font-medium transition-colors hover:bg-white/25 disabled:opacity-50"
                  aria-label="Start a new chat"
                >
                  <Plus className="size-3.5" />
                  New chat
                </button>
              </div>
            </div>
          </header>

          {showHistory ? (
            <div className="scroll-slim flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-background/70 p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-heading text-sm font-semibold">Recent conversations</h2>
                  <p className="mt-1 text-xs text-muted-foreground">Your chats are saved to your account.</p>
                </div>
                {conversations.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 shrink-0 gap-1.5 px-2 text-[11.5px] text-muted-foreground hover:text-destructive"
                    onClick={() => setDeleteTarget("all")}
                  >
                    <Trash2 className="size-3.5" />
                    Clear all
                  </Button>
                )}
              </div>
              {isLoadingHistory ? (
                <div className="flex flex-1 items-center justify-center gap-2 text-sm text-muted-foreground">
                  <LoaderCircle className="size-4 animate-spin text-primary" /> Loading your history…
                </div>
              ) : conversations.length ? (
                <div className="flex flex-col gap-2">
                  {conversations.map((conversation) => (
                    <div key={conversation.id} className="group relative">
                      <button
                        type="button"
                        onClick={() => void openConversation(conversation)}
                        disabled={isLoadingConversation}
                        className="flex w-full items-start gap-3 rounded-2xl border border-border/70 bg-card p-3.5 pr-11 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md disabled:opacity-60"
                      >
                        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                          <MessageCircle className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-foreground">{conversation.title}</span>
                          <span className="mt-1 block truncate text-xs text-muted-foreground">{conversation.preview}</span>
                          <span className="mt-2 flex items-center gap-1 text-[10px] text-muted-foreground/80">
                            <Clock3 className="size-3" />
                            {new Date(conversation.updated_at).toLocaleDateString()}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(conversation)}
                        className="absolute right-2 top-2 grid size-7 place-items-center rounded-lg text-muted-foreground/70 transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:bg-destructive/10 focus-visible:text-destructive"
                        aria-label={`Delete ${conversation.title}`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center text-muted-foreground">
                  <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"><History className="size-5" /></span>
                  <p className="text-sm font-medium text-foreground">No conversations yet</p>
                  <p className="max-w-64 text-xs">Start chatting and your conversations will appear here.</p>
                </div>
              )}
              {isLoadingConversation && <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground"><LoaderCircle className="size-4 animate-spin" /> Opening conversation…</p>}
              {error && <p role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive">{error}</p>}
            </div>
          ) : (
            <>
              <div className="scroll-slim flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-[radial-gradient(ellipse_at_top,color-mix(in_oklab,var(--primary)_4%,var(--card)),var(--card)_58%)] p-4 sm:p-5">
                {isLoadingConversation ? (
                  <div className="flex flex-1 items-center justify-center gap-2 text-sm text-muted-foreground">
                    <LoaderCircle className="size-4 animate-spin text-primary" /> Loading conversation…
                  </div>
                ) : messages.map((item, index) => (
                  <div
                    key={`${index}-${item.role}`}
                    className={cn("chat-message-in flex", item.role === "user" ? "justify-end" : "justify-start")}
                    style={{ animationDelay: `${Math.min(index, 5) * 45}ms` }}
                  >
                    <p
                      className={cn(
                        "chat-message-bubble max-w-[92%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-[14px] leading-[1.65] shadow-sm sm:max-w-[86%]",
                        item.role === "user"
                          ? "chat-message-user rounded-br-md bg-primary text-primary-foreground"
                          : "chat-message-assistant rounded-bl-md border border-border/70 bg-card text-card-foreground",
                      )}
                    >
                      {item.content}
                    </p>
                  </div>
                ))}

                {!isLoadingConversation && messages.length === 1 && (
                  <div className="chat-message-in mt-1 flex flex-col gap-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">Try asking</p>
                    {suggestedQuestions.map((question) => (
                      <button
                        key={question}
                        type="button"
                        onClick={() => void sendText(question)}
                        disabled={isSending}
                        className="group flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3 text-left text-[13px] font-medium text-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/35 hover:bg-primary/[0.03] hover:shadow-md disabled:opacity-50"
                      >
                        {question}<span className="text-primary transition-transform group-hover:translate-x-0.5">→</span>
                      </button>
                    ))}
                  </div>
                )}

                {isSending && (
                  <div className="flex justify-start">
                    <div className="flex items-center gap-2.5 rounded-2xl rounded-bl-md border border-border/70 bg-card px-3.5 py-2.5 shadow-sm" aria-label="MoneyFlow AI is typing" aria-live="polite">
                      <span className="chat-thinking-orb grid size-7 place-items-center rounded-xl bg-primary/10 text-primary">
                        <Sparkles className="size-3.5" />
                      </span>
                      <span className="text-xs font-medium text-muted-foreground">MoneyFlow AI is thinking</span>
                      <span className="flex items-center gap-1">
                        {[0, 1, 2].map((dot) => <span key={dot} className="chat-typing-dot size-1.5 rounded-full bg-primary" style={{ animationDelay: `${dot * 140}ms` }} />)}
                      </span>
                    </div>
                  </div>
                )}
                {error && <p role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive">{error}</p>}
                <div ref={messagesEndRef} />
              </div>

              <form onSubmit={sendMessage} className="border-t border-border/70 bg-card p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-4 sm:pb-[max(1rem,env(safe-area-inset-bottom))]">
                <div className="flex items-end gap-2 rounded-2xl border border-border bg-background p-1.5 transition-colors focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10">
                  <textarea
                    ref={inputRef}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault()
                        event.currentTarget.form?.requestSubmit()
                      }
                    }}
                    placeholder="Ask about your finances…"
                    rows={1}
                    maxLength={2000}
                    className="max-h-28 min-h-10 flex-1 resize-none bg-transparent px-2.5 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-foreground"
                    aria-label="Your message"
                    disabled={isSending}
                  />
                  <button
                    type="submit"
                    disabled={!message.trim() || isSending}
                    className="ui-button-motion grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-[0_5px_14px_-8px_color-mix(in_oklab,var(--primary)_90%,transparent)] transition-all hover:-translate-y-0.5 hover:shadow-[0_8px_18px_-9px_color-mix(in_oklab,var(--primary)_90%,transparent)] disabled:translate-y-0 disabled:opacity-45"
                    aria-label="Send message"
                  >
                    <Send className="size-4" />
                  </button>
                </div>
                <p className="mt-2 text-center text-[10px] text-muted-foreground">Answers use financial records from your signed-in account.</p>
              </form>
            </>
          )}
        </section>
      )}

      <Dialog open={deleteTarget !== null} onOpenChange={(next) => !next && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="text-[15px]">
              {deleteTarget === "all" ? "Clear chat history" : "Delete conversation"}
            </DialogTitle>
            <DialogDescription className="text-[12.5px]">
              {deleteTarget === "all"
                ? `All ${conversations.length} conversations and their messages will be removed. This cannot be undone.`
                : `“${deleteTarget?.title ?? "This conversation"}” and its messages will be removed. This cannot be undone.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void confirmDelete()} disabled={isDeleting}>
              {isDeleting ? "Deleting…" : deleteTarget === "all" ? "Clear history" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </>
  )
}
