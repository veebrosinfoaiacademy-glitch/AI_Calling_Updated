export type NavPage =
  | 'dashboard'
  | 'assistant'
  | 'conversations'
  | 'scenarios'
  | 'cases'
  | 'audio'
  | 'evaluation'
  | 'ivr'
  | 'defects'
  | 'reports'
  | 'settings';

export interface Conversation {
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
  message_count?: number;
  created_at: string;
  updated_at: string;
}

export interface ConversationMessage {
  id: string;
  conversation_id: string;
  sender: 'user' | 'assistant' | 'system';
  content: string;
  input_type: 'voice' | 'text' | 'system';
  source: 'gemini' | 'demo' | 'system' | 'user';
  metadata_json?: string;
  created_at: string;
}

export interface TestScenario {
  id: string;
  requirement_id: string;
  title: string;
  description: string;
  category: string;
  is_multi_turn: number;
  expected_flow: string;
  test_case_count?: number;
  created_at: string;
}

export interface TestCase {
  id: string;
  scenario_id: string;
  scenario_title?: string;
  requirement_id: string;
  title: string;
  objective: string;
  preconditions: string;
  test_steps: string;
  test_input: string;
  expected_result: string;
  actual_result: string;
  status: 'Not Executed' | 'Passed' | 'Failed' | 'Blocked';
  execution_date: string | null;
  defect_id: string | null;
}

export interface AudioTestRecord {
  id: string;
  title: string;
  category: string;
  file_name: string;
  file_url: string;
  expected_transcript: string;
  recognized_transcript: string;
  manual_actual_transcript: string;
  browser_info: string;
  word_match_score: number;
  status: 'Pending' | 'Passed' | 'Failed';
  notes: string;
  created_at: string;
}

export interface AiEvaluation {
  id: string;
  conversation_id: string | null;
  prompt_input: string;
  ai_response: string;
  expected_reference: string;
  response_source: string;
  correctness: number;
  relevance: number;
  intent_understanding: number;
  context_retention: number;
  consistency: number;
  goal_completion: number;
  hallucination_detected: number;
  overall_verdict: 'Pass' | 'Fail' | 'Needs Review';
  evaluator_notes: string;
  created_at: string;
}

export interface IvrLog {
  id: string;
  test_type: string;
  keypad_sequence: string;
  current_menu: string;
  expected_outcome: string;
  actual_outcome: string;
  status: 'Passed' | 'Failed';
  notes: string;
  created_at: string;
}

export interface Defect {
  id: string;
  requirement_id: string;
  scenario_id: string;
  test_case_id: string;
  title: string;
  description: string;
  steps_to_reproduce: string;
  expected_result: string;
  actual_result: string;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  priority: 'P1' | 'P2' | 'P3' | 'P4';
  status: 'Open' | 'In Progress' | 'Fixed' | 'Retest' | 'Closed';
  retest_result: string;
  created_at: string;
}

export interface AppSpeechSettings {
  sttLang: string;
  ttsVoiceName: string;
  ttsRate: number;
  ttsPitch: number;
  forceDemoMode: boolean;
}
