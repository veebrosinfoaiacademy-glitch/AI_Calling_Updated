import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const dbPath = process.env.DATABASE_PATH
  ? path.resolve(process.cwd(), process.env.DATABASE_PATH)
  : path.resolve(process.cwd(), 'data', 'hospital_voice_ai.db');

const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'gemini',
      status TEXT NOT NULL DEFAULT 'active',
      booking_department TEXT,
      booking_date TEXT,
      booking_time TEXT,
      patient_name TEXT,
      booking_confirmed INTEGER NOT NULL DEFAULT 0,
      current_step INTEGER NOT NULL DEFAULT 1,
      failure_count INTEGER NOT NULL DEFAULT 0,
      human_assistance_triggered INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS conversation_messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      sender TEXT NOT NULL CHECK (sender IN ('user', 'assistant', 'system')),
      content TEXT NOT NULL,
      input_type TEXT NOT NULL DEFAULT 'text' CHECK (input_type IN ('voice', 'text', 'system')),
      source TEXT NOT NULL DEFAULT 'gemini' CHECK (source IN ('gemini', 'demo', 'system', 'user')),
      metadata_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS test_scenarios (
      id TEXT PRIMARY KEY,
      requirement_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Functional',
      is_multi_turn INTEGER NOT NULL DEFAULT 0,
      expected_flow TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS test_cases (
      id TEXT PRIMARY KEY,
      scenario_id TEXT NOT NULL,
      requirement_id TEXT NOT NULL,
      title TEXT NOT NULL,
      objective TEXT NOT NULL,
      preconditions TEXT NOT NULL,
      test_steps TEXT NOT NULL,
      test_input TEXT NOT NULL,
      expected_result TEXT NOT NULL,
      actual_result TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Not Executed' CHECK (status IN ('Not Executed', 'Passed', 'Failed', 'Blocked')),
      execution_date TEXT,
      defect_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (scenario_id) REFERENCES test_scenarios(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS test_executions (
      id TEXT PRIMARY KEY,
      test_case_id TEXT NOT NULL,
      scenario_id TEXT NOT NULL,
      executed_by TEXT NOT NULL DEFAULT 'Learner',
      status TEXT NOT NULL CHECK (status IN ('Passed', 'Failed', 'Blocked')),
      actual_result TEXT NOT NULL,
      context_maintained INTEGER,
      notes TEXT DEFAULT '',
      executed_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (test_case_id) REFERENCES test_cases(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS test_results (
      id TEXT PRIMARY KEY,
      evaluation_type TEXT NOT NULL DEFAULT 'ai_evaluation',
      conversation_id TEXT,
      prompt_input TEXT NOT NULL,
      ai_response TEXT NOT NULL,
      expected_reference TEXT NOT NULL,
      response_source TEXT NOT NULL DEFAULT 'gemini',
      correctness INTEGER NOT NULL DEFAULT 3,
      relevance INTEGER NOT NULL DEFAULT 3,
      intent_understanding INTEGER NOT NULL DEFAULT 3,
      context_retention INTEGER NOT NULL DEFAULT 3,
      consistency INTEGER NOT NULL DEFAULT 3,
      goal_completion INTEGER NOT NULL DEFAULT 3,
      hallucination_detected INTEGER NOT NULL DEFAULT 0,
      overall_verdict TEXT NOT NULL DEFAULT 'Pass' CHECK (overall_verdict IN ('Pass', 'Fail', 'Needs Review')),
      evaluator_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS defects (
      id TEXT PRIMARY KEY,
      requirement_id TEXT NOT NULL,
      scenario_id TEXT NOT NULL,
      test_case_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      steps_to_reproduce TEXT NOT NULL,
      expected_result TEXT NOT NULL,
      actual_result TEXT NOT NULL,
      severity TEXT NOT NULL CHECK (severity IN ('Critical', 'High', 'Medium', 'Low')),
      priority TEXT NOT NULL CHECK (priority IN ('P1', 'P2', 'P3', 'P4')),
      status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In Progress', 'Fixed', 'Retest', 'Closed')),
      retest_result TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audio_test_records (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      file_name TEXT,
      file_url TEXT,
      expected_transcript TEXT NOT NULL,
      recognized_transcript TEXT DEFAULT '',
      manual_actual_transcript TEXT DEFAULT '',
      browser_info TEXT DEFAULT '',
      word_match_score REAL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Passed', 'Failed')),
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ivr_test_logs (
      id TEXT PRIMARY KEY,
      test_type TEXT NOT NULL,
      keypad_sequence TEXT NOT NULL,
      current_menu TEXT NOT NULL,
      expected_outcome TEXT NOT NULL,
      actual_outcome TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Passed', 'Failed')),
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}
