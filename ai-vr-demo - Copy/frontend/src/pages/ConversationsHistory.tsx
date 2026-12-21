import React, { useEffect, useState } from 'react';
import { MessageSquare, Trash2, ArrowRight, PlusCircle } from 'lucide-react';
import { apiFetch } from '../utils/api';
import { Conversation, ConversationMessage } from '../types';

interface ConversationsHistoryProps {
  onOpenInAssistant: (conversationId: string | null) => void;
}

export const ConversationsHistory: React.FC<ConversationsHistoryProps> = ({ onOpenInAssistant }) => {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadList() {
    setLoading(true);
    try {
      const data = await apiFetch<Conversation[]>('/api/conversations');
      setConversations(data);
      if (data.length > 0 && !selected) {
        viewDetails(data[0].id);
      }
    } finally {
      setLoading(false);
    }
  }

  async function viewDetails(id: string) {
    const data = await apiFetch<{ conversation: Conversation; messages: ConversationMessage[] }>(
      `/api/conversations/${id}`
    );
    setSelected(data.conversation);
    setMessages(data.messages);
  }

  async function deleteConversation(id: string) {
    await apiFetch(`/api/conversations/${id}`, { method: 'DELETE' });
    if (selected?.id === id) {
      setSelected(null);
      setMessages([]);
    }
    loadList();
  }

  useEffect(() => {
    loadList();
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Conversation History</h2>
          <p className="text-xs text-slate-500">Review saved Voice AI & text sessions stored in SQLite.</p>
        </div>
        <button
          onClick={() => onOpenInAssistant(null)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
        >
          <PlusCircle className="w-4 h-4" />
          Start New Conversation
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-3 border-b border-slate-100 font-semibold text-sm text-slate-700">
            Saved Sessions ({conversations.length})
          </div>
          {loading ? (
            <div className="p-4 text-sm text-slate-500">Loading...</div>
          ) : conversations.length === 0 ? (
            <div className="p-4 text-sm text-slate-500">No conversations saved yet.</div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {conversations.map((c) => (
                <div
                  key={c.id}
                  onClick={() => viewDetails(c.id)}
                  className={`p-3 cursor-pointer hover:bg-slate-50 flex items-start justify-between gap-2 ${
                    selected?.id === c.id ? 'bg-blue-50/70' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-medium text-sm text-slate-900 truncate">{c.title}</div>
                    <div className="text-[11px] font-mono text-slate-500 truncate">{c.id}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[11px]">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                        {c.booking_department || 'No Dept'}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded ${
                          c.booking_confirmed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {c.booking_confirmed ? 'Simulated Confirmed' : `Step ${c.current_step}`}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteConversation(c.id);
                    }}
                    className="p-1 text-slate-400 hover:text-red-600"
                    title="Delete conversation"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col h-[600px]">
          {selected ? (
            <>
              <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-slate-900">{selected.title}</h3>
                  <p className="text-xs text-slate-500">
                    Dept: {selected.booking_department || '—'} | Date: {selected.booking_date || '—'} | Time:{' '}
                    {selected.booking_time || '—'} | Patient: {selected.patient_name || '—'}
                  </p>
                </div>
                <button
                  onClick={() => onOpenInAssistant(selected.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                >
                  Open in Assistant
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3 rounded-lg text-sm ${
                      m.sender === 'user'
                        ? 'bg-blue-50 border border-blue-100 ml-10'
                        : m.sender === 'system'
                        ? 'bg-amber-50 border border-amber-200'
                        : 'bg-slate-50 border border-slate-200 mr-10'
                    }`}
                  >
                    <div className="text-[11px] font-semibold uppercase text-slate-500 mb-1">
                      {m.sender} ({m.input_type} / {m.source})
                    </div>
                    <div className="text-slate-800 whitespace-pre-wrap">{m.content}</div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-6">
              <MessageSquare className="w-10 h-10 mb-2" />
              <p className="text-sm">Select a conversation to view its transcript.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
