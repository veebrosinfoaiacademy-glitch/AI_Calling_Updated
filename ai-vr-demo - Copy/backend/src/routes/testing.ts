import { Router } from 'express';
import { randomUUID } from 'crypto';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { db } from '../db/database.js';

const router = Router();

const uploadsDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}_${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
});

// ==================== DASHBOARD OVERVIEW ====================
router.get('/dashboard', (_req, res) => {
  try {
    const totalScenarios = (db.prepare('SELECT COUNT(*) as c FROM test_scenarios').get() as { c: number }).c;
    const totalCases = (db.prepare('SELECT COUNT(*) as c FROM test_cases').get() as { c: number }).c;
    const passedCases = (db.prepare("SELECT COUNT(*) as c FROM test_cases WHERE status = 'Passed'").get() as { c: number }).c;
    const failedCases = (db.prepare("SELECT COUNT(*) as c FROM test_cases WHERE status = 'Failed'").get() as { c: number }).c;
    const blockedCases = (db.prepare("SELECT COUNT(*) as c FROM test_cases WHERE status = 'Blocked'").get() as { c: number }).c;
    const notExecutedCases = (db.prepare("SELECT COUNT(*) as c FROM test_cases WHERE status = 'Not Executed'").get() as { c: number }).c;
    const executedCases = passedCases + failedCases + blockedCases;
    const openDefects = (db.prepare("SELECT COUNT(*) as c FROM defects WHERE status != 'Closed'").get() as { c: number }).c;
    const totalDefects = (db.prepare('SELECT COUNT(*) as c FROM defects').get() as { c: number }).c;
    const successRate = executedCases > 0 ? Math.round((passedCases / executedCases) * 1000) / 10 : 0;

    const defectsBySeverity = db.prepare('SELECT severity as name, COUNT(*) as value FROM defects GROUP BY severity').all();
    const casesByCategory = db.prepare(`
      SELECT s.category as name,
             SUM(CASE WHEN tc.status = 'Passed' THEN 1 ELSE 0 END) as passed,
             SUM(CASE WHEN tc.status = 'Failed' THEN 1 ELSE 0 END) as failed,
             SUM(CASE WHEN tc.status = 'Blocked' THEN 1 ELSE 0 END) as blocked,
             SUM(CASE WHEN tc.status = 'Not Executed' THEN 1 ELSE 0 END) as notExecuted
      FROM test_scenarios s
      LEFT JOIN test_cases tc ON tc.scenario_id = s.id
      GROUP BY s.category
    `).all();

    const recentExecutions = db.prepare(`
      SELECT e.*, tc.title as test_case_title
      FROM test_executions e
      LEFT JOIN test_cases tc ON tc.id = e.test_case_id
      ORDER BY e.executed_at DESC
      LIMIT 5
    `).all();

    res.json({
      summary: {
        totalScenarios,
        totalCases,
        executedCases,
        passedCases,
        failedCases,
        blockedCases,
        notExecutedCases,
        openDefects,
        totalDefects,
        successRate,
      },
      statusChart: [
        { name: 'Passed', value: passedCases, color: '#10b981' },
        { name: 'Failed', value: failedCases, color: '#ef4444' },
        { name: 'Blocked', value: blockedCases, color: '#f59e0b' },
        { name: 'Not Executed', value: notExecutedCases, color: '#94a3b8' },
      ],
      defectsBySeverity,
      casesByCategory,
      recentExecutions,
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Failed to load dashboard summary.' });
  }
});

// ==================== TEST SCENARIOS ====================
router.get('/scenarios', (_req, res) => {
  try {
    const rows = db.prepare(`
      SELECT s.*, (SELECT COUNT(*) FROM test_cases tc WHERE tc.scenario_id = s.id) as test_case_count
      FROM test_scenarios s
      ORDER BY s.id ASC
    `).all();
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch test scenarios.' });
  }
});

router.post('/scenarios', (req, res) => {
  try {
    const { id, requirement_id, title, description, category, is_multi_turn, expected_flow } = req.body || {};
    if (!title?.trim() || !description?.trim()) {
      return res.status(400).json({ error: 'Title and description are required.' });
    }
    const newId = id?.trim() || `SCN-${String(Date.now()).slice(-4)}`;
    db.prepare(`
      INSERT INTO test_scenarios (id, requirement_id, title, description, category, is_multi_turn, expected_flow)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId,
      requirement_id?.trim() || 'REQ-CUSTOM',
      title.trim(),
      description.trim(),
      category?.trim() || 'Functional',
      is_multi_turn ? 1 : 0,
      expected_flow?.trim() || ''
    );
    const created = db.prepare('SELECT * FROM test_scenarios WHERE id = ?').get(newId);
    res.status(201).json(created);
  } catch (error) {
    console.error('Create scenario error:', error);
    res.status(500).json({ error: 'Failed to create scenario. ID may already exist.' });
  }
});

router.put('/scenarios/:id', (req, res) => {
  try {
    const { requirement_id, title, description, category, is_multi_turn, expected_flow } = req.body || {};
    const info = db.prepare(`
      UPDATE test_scenarios
      SET requirement_id = COALESCE(?, requirement_id),
          title = COALESCE(?, title),
          description = COALESCE(?, description),
          category = COALESCE(?, category),
          is_multi_turn = COALESCE(?, is_multi_turn),
          expected_flow = COALESCE(?, expected_flow),
          updated_at = datetime('now')
      WHERE id = ?
    `).run(
      requirement_id,
      title,
      description,
      category,
      typeof is_multi_turn === 'boolean' ? (is_multi_turn ? 1 : 0) : null,
      expected_flow,
      req.params.id
    );
    if (info.changes === 0) return res.status(404).json({ error: 'Scenario not found.' });
    res.json(db.prepare('SELECT * FROM test_scenarios WHERE id = ?').get(req.params.id));
  } catch (error) {
    res.status(500).json({ error: 'Failed to update scenario.' });
  }
});

router.delete('/scenarios/:id', (req, res) => {
  try {
    const info = db.prepare('DELETE FROM test_scenarios WHERE id = ?').run(req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'Scenario not found.' });
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete scenario.' });
  }
});

// ==================== TEST CASES ====================
router.get('/cases', (_req, res) => {
  try {
    const rows = db.prepare(`
      SELECT tc.*, s.title as scenario_title
      FROM test_cases tc
      LEFT JOIN test_scenarios s ON s.id = tc.scenario_id
      ORDER BY tc.id ASC
    `).all();
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load test cases.' });
  }
});

router.post('/cases', (req, res) => {
  try {
    const {
      id, scenario_id, requirement_id, title, objective, preconditions, test_steps, test_input, expected_result, status, defect_id
    } = req.body || {};
    if (!scenario_id || !title?.trim()) {
      return res.status(400).json({ error: 'Scenario ID and Title are required.' });
    }
    const newId = id?.trim() || `TC-${String(Date.now()).slice(-4)}`;
    db.prepare(`
      INSERT INTO test_cases (id, scenario_id, requirement_id, title, objective, preconditions, test_steps, test_input, expected_result, status, defect_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId,
      scenario_id,
      requirement_id?.trim() || 'REQ-001',
      title.trim(),
      objective?.trim() || '',
      preconditions?.trim() || '',
      test_steps?.trim() || '',
      test_input?.trim() || '',
      expected_result?.trim() || '',
      status || 'Not Executed',
      defect_id || null
    );
    res.status(201).json(db.prepare('SELECT * FROM test_cases WHERE id = ?').get(newId));
  } catch (error) {
    console.error('Create test case error:', error);
    res.status(500).json({ error: 'Failed to create test case.' });
  }
});

router.put('/cases/:id', (req, res) => {
  try {
    const {
      scenario_id, requirement_id, title, objective, preconditions, test_steps, test_input, expected_result, actual_result, status, defect_id
    } = req.body || {};
    const execDate = status && status !== 'Not Executed' ? new Date().toISOString().slice(0, 19).replace('T', ' ') : null;
    const info = db.prepare(`
      UPDATE test_cases
      SET scenario_id = COALESCE(?, scenario_id),
          requirement_id = COALESCE(?, requirement_id),
          title = COALESCE(?, title),
          objective = COALESCE(?, objective),
          preconditions = COALESCE(?, preconditions),
          test_steps = COALESCE(?, test_steps),
          test_input = COALESCE(?, test_input),
          expected_result = COALESCE(?, expected_result),
          actual_result = COALESCE(?, actual_result),
          status = COALESCE(?, status),
          execution_date = COALESCE(?, execution_date),
          defect_id = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).run(
      scenario_id, requirement_id, title, objective, preconditions, test_steps, test_input, expected_result, actual_result, status, execDate, defect_id ?? null, req.params.id
    );
    if (info.changes === 0) return res.status(404).json({ error: 'Test case not found.' });
    res.json(db.prepare('SELECT * FROM test_cases WHERE id = ?').get(req.params.id));
  } catch (error) {
    res.status(500).json({ error: 'Failed to update test case.' });
  }
});

router.post('/cases/:id/execute', (req, res) => {
  try {
    const { status, actual_result, executed_by, context_maintained, notes, defect_id } = req.body || {};
    if (!['Passed', 'Failed', 'Blocked'].includes(status)) {
      return res.status(400).json({ error: 'Status must be Passed, Failed, or Blocked.' });
    }
    const tc = db.prepare('SELECT * FROM test_cases WHERE id = ?').get(req.params.id) as { id: string; scenario_id: string } | undefined;
    if (!tc) return res.status(404).json({ error: 'Test case not found.' });

    const execId = `EXEC-${randomUUID().slice(0, 8)}`;
    const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');

    db.prepare(`
      INSERT INTO test_executions (id, test_case_id, scenario_id, executed_by, status, actual_result, context_maintained, notes, executed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      execId,
      tc.id,
      tc.scenario_id,
      executed_by || 'Learner',
      status,
      actual_result || '',
      typeof context_maintained === 'boolean' ? (context_maintained ? 1 : 0) : null,
      notes || '',
      nowStr
    );

    db.prepare(`
      UPDATE test_cases
      SET status = ?, actual_result = ?, execution_date = ?, defect_id = COALESCE(?, defect_id), updated_at = datetime('now')
      WHERE id = ?
    `).run(status, actual_result || '', nowStr, defect_id || null, tc.id);

    res.json({
      testCase: db.prepare('SELECT * FROM test_cases WHERE id = ?').get(tc.id),
      executionId: execId,
    });
  } catch (error) {
    console.error('Execute test case error:', error);
    res.status(500).json({ error: 'Failed to record test execution.' });
  }
});

router.delete('/cases/:id', (req, res) => {
  try {
    const info = db.prepare('DELETE FROM test_cases WHERE id = ?').run(req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'Test case not found.' });
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete test case.' });
  }
});

// ==================== AUDIO TESTING ====================
router.get('/audio', (_req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM audio_test_records ORDER BY created_at DESC').all();
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load audio test records.' });
  }
});

router.post('/audio/upload', upload.single('audioFile'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file uploaded.' });
    }
    res.json({
      fileName: req.file.originalname,
      fileUrl: `/uploads/${req.file.filename}`,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to upload audio file.' });
  }
});

router.post('/audio', (req, res) => {
  try {
    const {
      title, category, file_name, file_url, expected_transcript, recognized_transcript,
      manual_actual_transcript, browser_info, word_match_score, status, notes
    } = req.body || {};

    if (!title?.trim() || !expected_transcript?.trim()) {
      return res.status(400).json({ error: 'Title and expected transcript are required.' });
    }

    const id = `AUD-${String(Date.now()).slice(-5)}`;
    db.prepare(`
      INSERT INTO audio_test_records (
        id, title, category, file_name, file_url, expected_transcript, recognized_transcript,
        manual_actual_transcript, browser_info, word_match_score, status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      title.trim(),
      category || 'Clear speech',
      file_name || '',
      file_url || '',
      expected_transcript.trim(),
      recognized_transcript || '',
      manual_actual_transcript || '',
      browser_info || '',
      Number(word_match_score) || 0,
      ['Pending', 'Passed', 'Failed'].includes(status) ? status : 'Pending',
      notes || ''
    );
    res.status(201).json(db.prepare('SELECT * FROM audio_test_records WHERE id = ?').get(id));
  } catch (error) {
    res.status(500).json({ error: 'Failed to save audio test record.' });
  }
});

router.delete('/audio/:id', (req, res) => {
  try {
    const info = db.prepare('DELETE FROM audio_test_records WHERE id = ?').run(req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'Record not found.' });
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete audio test record.' });
  }
});

// ==================== AI EVALUATION ====================
router.get('/evaluations', (_req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM test_results ORDER BY created_at DESC').all();
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load AI evaluations.' });
  }
});

router.post('/evaluations', (req, res) => {
  try {
    const {
      conversation_id, prompt_input, ai_response, expected_reference, response_source,
      correctness, relevance, intent_understanding, context_retention, consistency,
      goal_completion, hallucination_detected, overall_verdict, evaluator_notes
    } = req.body || {};

    if (!prompt_input?.trim() || !ai_response?.trim() || !expected_reference?.trim()) {
      return res.status(400).json({ error: 'Prompt, AI response, and expected reference are required.' });
    }

    const id = `EVAL-${String(Date.now()).slice(-5)}`;
    db.prepare(`
      INSERT INTO test_results (
        id, evaluation_type, conversation_id, prompt_input, ai_response, expected_reference, response_source,
        correctness, relevance, intent_understanding, context_retention, consistency,
        goal_completion, hallucination_detected, overall_verdict, evaluator_notes
      ) VALUES (?, 'ai_evaluation', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      conversation_id || null,
      prompt_input.trim(),
      ai_response.trim(),
      expected_reference.trim(),
      response_source || 'gemini',
      Number(correctness) || 3,
      Number(relevance) || 3,
      Number(intent_understanding) || 3,
      Number(context_retention) || 3,
      Number(consistency) || 3,
      Number(goal_completion) || 3,
      hallucination_detected ? 1 : 0,
      overall_verdict || 'Pass',
      evaluator_notes || ''
    );
    res.status(201).json(db.prepare('SELECT * FROM test_results WHERE id = ?').get(id));
  } catch (error) {
    res.status(500).json({ error: 'Failed to save AI evaluation.' });
  }
});

// ==================== IVR TEST LOGS ====================
router.get('/ivr', (_req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM ivr_test_logs ORDER BY created_at DESC').all();
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load IVR logs.' });
  }
});

router.post('/ivr', (req, res) => {
  try {
    const { test_type, keypad_sequence, current_menu, expected_outcome, actual_outcome, status, notes } = req.body || {};
    const id = `IVR-${String(Date.now()).slice(-5)}`;
    db.prepare(`
      INSERT INTO ivr_test_logs (id, test_type, keypad_sequence, current_menu, expected_outcome, actual_outcome, status, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      test_type || 'Manual Keypad Test',
      keypad_sequence || '',
      current_menu || 'Main Menu',
      expected_outcome || '',
      actual_outcome || '',
      status === 'Failed' ? 'Failed' : 'Passed',
      notes || ''
    );
    res.status(201).json(db.prepare('SELECT * FROM ivr_test_logs WHERE id = ?').get(id));
  } catch (error) {
    res.status(500).json({ error: 'Failed to log IVR test.' });
  }
});

// ==================== DEFECTS ====================
router.get('/defects', (_req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM defects ORDER BY created_at DESC').all();
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load defects.' });
  }
});

router.post('/defects', (req, res) => {
  try {
    const {
      id, requirement_id, scenario_id, test_case_id, title, description,
      steps_to_reproduce, expected_result, actual_result, severity, priority, status, retest_result
    } = req.body || {};

    if (!title?.trim() || !test_case_id?.trim()) {
      return res.status(400).json({ error: 'Defect title and related Test Case ID are required.' });
    }
    const newId = id?.trim() || `DEF-${String(Date.now()).slice(-4)}`;
    db.prepare(`
      INSERT INTO defects (
        id, requirement_id, scenario_id, test_case_id, title, description,
        steps_to_reproduce, expected_result, actual_result, severity, priority, status, retest_result
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId,
      requirement_id || 'REQ-001',
      scenario_id || 'SCN-001',
      test_case_id,
      title.trim(),
      description || '',
      steps_to_reproduce || '',
      expected_result || '',
      actual_result || '',
      severity || 'Medium',
      priority || 'P2',
      status || 'Open',
      retest_result || ''
    );

    // Link defect_id on test case if empty
    db.prepare('UPDATE test_cases SET defect_id = COALESCE(defect_id, ?) WHERE id = ?').run(newId, test_case_id);

    res.status(201).json(db.prepare('SELECT * FROM defects WHERE id = ?').get(newId));
  } catch (error) {
    console.error('Create defect error:', error);
    res.status(500).json({ error: 'Failed to log defect.' });
  }
});

router.put('/defects/:id', (req, res) => {
  try {
    const { title, description, severity, priority, status, retest_result } = req.body || {};
    const info = db.prepare(`
      UPDATE defects
      SET title = COALESCE(?, title),
          description = COALESCE(?, description),
          severity = COALESCE(?, severity),
          priority = COALESCE(?, priority),
          status = COALESCE(?, status),
          retest_result = COALESCE(?, retest_result),
          updated_at = datetime('now')
      WHERE id = ?
    `).run(title, description, severity, priority, status, retest_result, req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'Defect not found.' });
    res.json(db.prepare('SELECT * FROM defects WHERE id = ?').get(req.params.id));
  } catch (error) {
    res.status(500).json({ error: 'Failed to update defect.' });
  }
});

router.delete('/defects/:id', (req, res) => {
  try {
    const info = db.prepare('DELETE FROM defects WHERE id = ?').run(req.params.id);
    if (info.changes === 0) return res.status(404).json({ error: 'Defect not found.' });
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete defect.' });
  }
});

// ==================== REPORTS ====================
router.get('/reports', (_req, res) => {
  try {
    const testCases = db.prepare(`
      SELECT tc.*, s.title as scenario_title
      FROM test_cases tc
      LEFT JOIN test_scenarios s ON s.id = tc.scenario_id
      ORDER BY tc.id ASC
    `).all() as Array<{ status: string }>;

    const defects = db.prepare('SELECT * FROM defects ORDER BY created_at DESC').all();
    const total = testCases.length;
    const passed = testCases.filter((t) => t.status === 'Passed').length;
    const failed = testCases.filter((t) => t.status === 'Failed').length;
    const blocked = testCases.filter((t) => t.status === 'Blocked').length;
    const notExecuted = testCases.filter((t) => t.status === 'Not Executed').length;
    const executed = passed + failed + blocked;
    const passPercentage = executed > 0 ? Math.round((passed / executed) * 1000) / 10 : 0;

    res.json({
      generatedAt: new Date().toISOString(),
      summary: { total, executed, passed, failed, blocked, notExecuted, passPercentage },
      testCases,
      defects,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate report.' });
  }
});

export default router;
