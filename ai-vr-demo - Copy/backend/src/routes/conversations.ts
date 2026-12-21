import { Router } from 'express';
import { randomUUID } from 'crypto';
import { db } from '../db/database.js';
import { generateAssistantResponse, BookingState } from '../services/aiService.js';

const router = Router();

interface ConversationRow {
  id: string;
  title: string;
  mode: string;
  status: string;
  booking_department: string | null;
  booking_date: string | null;
  booking_time: string | null;
  patient_name: string | null;
  booking_confirmed: number;
  current_step: number;
  failure_count: number;
  human_assistance_triggered: number;
  created_at: string;
  updated_at: string;
}

// List all conversations
router.get('/', (_req, res) => {
  try {
    const rows = db.prepare(`
      SELECT c.*, (SELECT COUNT(*) FROM conversation_messages m WHERE m.conversation_id = c.id) as message_count
      FROM conversations c
      ORDER BY c.updated_at DESC
    `).all();
    res.json(rows);
  } catch (error) {
    console.error('Error listing conversations:', error);
    res.status(500).json({ error: 'Failed to load conversations.' });
  }
});

// Get single conversation with messages
router.get('/:id', (req, res) => {
  try {
    const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(req.params.id) as ConversationRow | undefined;
    if (!conv) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }
    const messages = db.prepare('SELECT * FROM conversation_messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC').all(req.params.id);
    res.json({ conversation: conv, messages });
  } catch (error) {
    console.error('Error fetching conversation:', error);
    res.status(500).json({ error: 'Failed to load conversation.' });
  }
});

// Start a new conversation
router.post('/', (req, res) => {
  try {
    const { title, mode } = req.body || {};
    const id = `CONV-${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`;
    const convTitle = typeof title === 'string' && title.trim() ? title.trim() : `Session ${new Date().toLocaleTimeString()}`;
    const convMode = mode === 'demo' ? 'demo' : 'gemini';

    db.prepare(`
      INSERT INTO conversations (id, title, mode, status, current_step)
      VALUES (?, ?, ?, 'active', 1)
    `).run(id, convTitle, convMode);

    const welcomeId = `MSG-${randomUUID().slice(0, 8)}`;
    const welcomeText =
      'Welcome to CityCare Training Hospital (Training Simulation). How may I assist you today? You can ask to book an appointment in Cardiology, Neurology, Orthopaedics, Dermatology, General Medicine, or Paediatrics.';

    db.prepare(`
      INSERT INTO conversation_messages (id, conversation_id, sender, content, input_type, source)
      VALUES (?, ?, 'assistant', ?, 'system', ?)
    `).run(welcomeId, id, welcomeText, convMode === 'demo' ? 'demo' : 'system');

    const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(id);
    const messages = db.prepare('SELECT * FROM conversation_messages WHERE conversation_id = ? ORDER BY created_at ASC').all(id);
    res.status(201).json({ conversation: conv, messages });
  } catch (error) {
    console.error('Error creating conversation:', error);
    res.status(500).json({ error: 'Failed to create conversation.' });
  }
});

// Send a message in a conversation
router.post('/:id/messages', async (req, res) => {
  try {
    const { content, inputType, forceDemo } = req.body || {};
    if (typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ error: 'Message content cannot be empty.' });
    }

    const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(req.params.id) as ConversationRow | undefined;
    if (!conv) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const cleanContent = content.trim();
    const userMsgId = `MSG-${randomUUID().slice(0, 8)}`;
    const validInputType = inputType === 'voice' ? 'voice' : 'text';

    db.prepare(`
      INSERT INTO conversation_messages (id, conversation_id, sender, content, input_type, source)
      VALUES (?, ?, 'user', ?, ?, 'user')
    `).run(userMsgId, conv.id, cleanContent, validInputType);

    const history = db
      .prepare('SELECT sender, content FROM conversation_messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC')
      .all(conv.id) as Array<{ sender: string; content: string }>;

    const currentState: BookingState = {
      department: conv.booking_department,
      date: conv.booking_date,
      time: conv.booking_time,
      patientName: conv.patient_name,
      confirmed: Boolean(conv.booking_confirmed),
      currentStep: conv.current_step,
      failureCount: conv.failure_count,
      humanAssistanceTriggered: Boolean(conv.human_assistance_triggered),
    };

    const result = await generateAssistantResponse({
      userMessage: cleanContent,
      history: history.slice(0, -1),
      currentState,
      forceDemo: Boolean(forceDemo) || conv.mode === 'demo',
    });

    const aiMsgId = `MSG-${randomUUID().slice(0, 8)}`;
    db.prepare(`
      INSERT INTO conversation_messages (id, conversation_id, sender, content, input_type, source, metadata_json)
      VALUES (?, ?, 'assistant', ?, 'system', ?, ?)
    `).run(aiMsgId, conv.id, result.reply, result.source, JSON.stringify({ state: result.state, geminiError: result.geminiError || null }));

    const nextStatus = result.state.confirmed ? 'completed' : 'active';
    db.prepare(`
      UPDATE conversations
      SET booking_department = ?,
          booking_date = ?,
          booking_time = ?,
          patient_name = ?,
          booking_confirmed = ?,
          current_step = ?,
          failure_count = ?,
          human_assistance_triggered = ?,
          status = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(
      result.state.department,
      result.state.date,
      result.state.time,
      result.state.patientName,
      result.state.confirmed ? 1 : 0,
      result.state.currentStep,
      result.state.failureCount,
      result.state.humanAssistanceTriggered ? 1 : 0,
      nextStatus,
      conv.id
    );

    const updatedConv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(conv.id);
    const messages = db.prepare('SELECT * FROM conversation_messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC').all(conv.id);

    res.json({
      conversation: updatedConv,
      messages,
      assistantSource: result.source,
      geminiError: result.geminiError || null,
    });
  } catch (error) {
    console.error('Error processing message:', error);
    res.status(500).json({ error: 'Failed to process message.' });
  }
});

// Trigger simulated human assistance
router.post('/:id/human-assistance', (req, res) => {
  try {
    const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(req.params.id) as ConversationRow | undefined;
    if (!conv) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const msgId = `MSG-${randomUUID().slice(0, 8)}`;
    const text =
      '[SIMULATED HUMAN ASSISTANCE] You have been connected to a simulated training desk agent. Note: This is a classroom simulation — no real hospital agent has been contacted.';

    db.prepare(`
      INSERT INTO conversation_messages (id, conversation_id, sender, content, input_type, source)
      VALUES (?, ?, 'system', ?, 'system', 'system')
    `).run(msgId, conv.id, text);

    db.prepare(`
      UPDATE conversations SET human_assistance_triggered = 1, updated_at = datetime('now') WHERE id = ?
    `).run(conv.id);

    const updatedConv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(conv.id);
    const messages = db.prepare('SELECT * FROM conversation_messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC').all(conv.id);
    res.json({ conversation: updatedConv, messages });
  } catch (error) {
    console.error('Error triggering simulated human assistance:', error);
    res.status(500).json({ error: 'Failed to trigger simulated human assistance.' });
  }
});

// Delete a conversation
router.delete('/:id', (req, res) => {
  try {
    const info = db.prepare('DELETE FROM conversations WHERE id = ?').run(req.params.id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }
    res.json({ deleted: true });
  } catch (error) {
    console.error('Error deleting conversation:', error);
    res.status(500).json({ error: 'Failed to delete conversation.' });
  }
});

export default router;
