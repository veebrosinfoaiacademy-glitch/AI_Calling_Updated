import { db } from './database.js';

export function seedDatabase(force = false): void {
  const existingScenarios = db.prepare('SELECT COUNT(*) as count FROM test_scenarios').get() as { count: number };
  if (!force && existingScenarios.count > 0) {
    return;
  }

  if (force) {
    db.exec(`
      DELETE FROM test_executions;
      DELETE FROM test_results;
      DELETE FROM defects;
      DELETE FROM test_cases;
      DELETE FROM test_scenarios;
      DELETE FROM conversation_messages;
      DELETE FROM conversations;
      DELETE FROM audio_test_records;
      DELETE FROM ivr_test_logs;
    `);
  }

  const insertScenario = db.prepare(`
    INSERT INTO test_scenarios (id, requirement_id, title, description, category, is_multi_turn, expected_flow)
    VALUES (@id, @requirement_id, @title, @description, @category, @is_multi_turn, @expected_flow)
  `);

  const scenarios = [
    {
      id: 'SCN-001',
      requirement_id: 'REQ-001',
      title: 'Successful appointment booking',
      description: 'Verify end-to-end hospital appointment booking with department, date, time, patient name, confirmation, and simulated booking ID.',
      category: 'Happy Path',
      is_multi_turn: 1,
      expected_flow: 'Welcome -> Ask assistance -> Department (Cardiology) -> Date -> Time -> Patient Name -> Summary -> Confirmation -> Simulated Booking Confirmation',
    },
    {
      id: 'SCN-002',
      requirement_id: 'REQ-002',
      title: 'Incorrect department input',
      description: 'Verify the assistant politely rejects an unavailable/invalid department (e.g. "Astrology") and lists valid departments.',
      category: 'Error Handling',
      is_multi_turn: 0,
      expected_flow: 'User requests invalid department -> AI explains valid departments (Cardiology, Neurology, Orthopaedics, Dermatology, General Medicine, Paediatrics)',
    },
    {
      id: 'SCN-003',
      requirement_id: 'REQ-003',
      title: 'No speech input',
      description: 'Verify how the Voice AI Assistant handles silence or empty speech recognition results without crashing.',
      category: 'Speech / STT',
      is_multi_turn: 0,
      expected_flow: 'Mic captures silence -> UI displays "No speech detected" -> Prompts user to retry or type manually',
    },
    {
      id: 'SCN-004',
      requirement_id: 'REQ-004',
      title: 'Background noise',
      description: 'Verify STT recognition and AI fallback behavior when background noise distorts the spoken input.',
      category: 'Speech / STT',
      is_multi_turn: 0,
      expected_flow: 'Noisy audio produces garbled text -> User can edit transcript or AI asks for clarification',
    },
    {
      id: 'SCN-005',
      requirement_id: 'REQ-004',
      title: 'Incorrect pronunciation',
      description: 'Verify AI intent recognition when department names like "Orthopaedics" or "Paediatrics" are mispronounced or slightly misspelled by STT.',
      category: 'Speech / STT',
      is_multi_turn: 0,
      expected_flow: 'Phonetic match or AI infers intended department and confirms with the user',
    },
    {
      id: 'SCN-006',
      requirement_id: 'REQ-005',
      title: 'User changes appointment department',
      description: 'Multi-turn context test: User selects Cardiology, tomorrow, 10 AM, then changes department to Neurology.',
      category: 'Multi-Turn Context',
      is_multi_turn: 1,
      expected_flow: 'Cardiology -> Tomorrow -> 10 AM -> "Actually, I want Neurology" -> AI updates department to Neurology while retaining Tomorrow and 10 AM',
    },
    {
      id: 'SCN-007',
      requirement_id: 'REQ-005',
      title: 'User changes appointment date',
      description: 'Multi-turn context test: User provides department, date, and time, then requests to change only the date.',
      category: 'Multi-Turn Context',
      is_multi_turn: 1,
      expected_flow: 'AI updates date and retains existing department, time, and patient name',
    },
    {
      id: 'SCN-008',
      requirement_id: 'REQ-006',
      title: 'AI gives an irrelevant response',
      description: 'Evaluate AI response quality when user asks off-topic or ambiguous questions during booking.',
      category: 'AI Evaluation',
      is_multi_turn: 0,
      expected_flow: 'AI stays within hospital appointment scope and gently guides user back to booking',
    },
    {
      id: 'SCN-009',
      requirement_id: 'REQ-005',
      title: 'Conversation context loss',
      description: 'Verify that multi-turn history prevents the AI from forgetting previously collected fields after 4+ turns.',
      category: 'Multi-Turn Context',
      is_multi_turn: 1,
      expected_flow: 'All previously confirmed fields remain intact across turns and appear in final summary',
    },
    {
      id: 'SCN-010',
      requirement_id: 'REQ-007',
      title: 'Human assistance fallback',
      description: 'Verify that after repeated unclear inputs or failures, a simulated human assistance option is displayed.',
      category: 'Fallback',
      is_multi_turn: 1,
      expected_flow: '2+ consecutive unclear/failed turns -> Display simulated human assistance option (clearly marked as training simulation)',
    },
    {
      id: 'SCN-011',
      requirement_id: 'REQ-008',
      title: 'Invalid IVR keypad selection',
      description: 'Verify browser IVR simulation handles unmapped DTMF keys (e.g., pressing 7 or 8 on Main Menu).',
      category: 'IVR / DTMF',
      is_multi_turn: 0,
      expected_flow: 'Press invalid key -> IVR plays error prompt and repeats valid menu options',
    },
    {
      id: 'SCN-012',
      requirement_id: 'REQ-008',
      title: 'Repeated menu selection',
      description: 'Verify IVR simulation behavior when the user repeatedly presses the same key or requests to return to the main menu.',
      category: 'IVR / DTMF',
      is_multi_turn: 0,
      expected_flow: 'Repeated key press -> IVR logs repeated selection and allows returning to Main Menu cleanly',
    },
  ];

  for (const s of scenarios) {
    insertScenario.run(s);
  }

  const insertTestCase = db.prepare(`
    INSERT INTO test_cases (id, scenario_id, requirement_id, title, objective, preconditions, test_steps, test_input, expected_result, actual_result, status, execution_date, defect_id)
    VALUES (@id, @scenario_id, @requirement_id, @title, @objective, @preconditions, @test_steps, @test_input, @expected_result, @actual_result, @status, @execution_date, @defect_id)
  `);

  const testCases = [
    {
      id: 'TC-001',
      scenario_id: 'SCN-001',
      requirement_id: 'REQ-001',
      title: 'Book Cardiology appointment via text/voice',
      objective: 'Verify full 10-step booking flow completes with a simulated confirmation.',
      preconditions: 'Voice AI Assistant is open with a new session.',
      test_steps: '1. Start new conversation\n2. Request Cardiology\n3. Enter "Tomorrow"\n4. Enter "10:00 AM"\n5. Enter patient name "Aarav Sharma"\n6. Confirm summary',
      test_input: 'I want to book a Cardiology appointment tomorrow at 10 AM for Aarav Sharma',
      expected_result: 'Assistant summarizes Cardiology, Tomorrow, 10:00 AM, Aarav Sharma, asks confirmation, and outputs simulated booking confirmation.',
      actual_result: 'Simulated booking confirmation generated with reference ID SIM-1042.',
      status: 'Passed',
      execution_date: '2026-12-20 10:15:00',
      defect_id: null,
    },
    {
      id: 'TC-002',
      scenario_id: 'SCN-002',
      requirement_id: 'REQ-002',
      title: 'Reject unsupported department "Dentistry / Astrology"',
      objective: 'Ensure unsupported departments are not accepted as valid bookings.',
      preconditions: 'Active conversation at Department selection step.',
      test_steps: '1. Enter "I need an Astrology appointment"\n2. Observe assistant response',
      test_input: 'I need an Astrology appointment',
      expected_result: 'Assistant informs user Astrology is unavailable and lists valid departments.',
      actual_result: 'Assistant listed Cardiology, Neurology, Orthopaedics, Dermatology, General Medicine, Paediatrics.',
      status: 'Passed',
      execution_date: '2026-12-20 10:30:00',
      defect_id: null,
    },
    {
      id: 'TC-003',
      scenario_id: 'SCN-003',
      requirement_id: 'REQ-003',
      title: 'Handle empty / silent microphone input',
      objective: 'Verify graceful handling when no speech is captured.',
      preconditions: 'Microphone permission granted; silent environment.',
      test_steps: '1. Click Microphone button\n2. Stay silent until timeout/stop\n3. Observe UI message',
      test_input: '[Silence]',
      expected_result: 'UI displays "No speech detected" warning and offers retry or manual text input.',
      actual_result: 'Displayed "No speech detected. Please try again or type your message."',
      status: 'Passed',
      execution_date: '2026-12-20 11:00:00',
      defect_id: null,
    },
    {
      id: 'TC-004',
      scenario_id: 'SCN-006',
      requirement_id: 'REQ-005',
      title: 'Change department mid-conversation while retaining date & time',
      objective: 'Verify context retention when user corrects only the department.',
      preconditions: 'Cardiology, Tomorrow, and 10 AM already captured.',
      test_steps: '1. Provide Cardiology\n2. Provide Tomorrow\n3. Provide 10 AM\n4. Send "Actually, I want Neurology"',
      test_input: 'Actually, I want Neurology',
      expected_result: 'Department updates to Neurology; Tomorrow and 10 AM remain unchanged.',
      actual_result: 'Department updated to Neurology, date and time retained.',
      status: 'Passed',
      execution_date: '2026-12-20 11:20:00',
      defect_id: null,
    },
    {
      id: 'TC-005',
      scenario_id: 'SCN-005',
      requirement_id: 'REQ-004',
      title: 'Mispronounced "Orthopaedics" STT recognition',
      objective: 'Check if browser STT and AI handle slight mispronunciation of Orthopaedics.',
      preconditions: 'Audio Testing or Voice AI Assistant open in Chrome.',
      test_steps: '1. Speak "Ortho pedics" quickly\n2. Observe recognized transcript and AI response',
      test_input: 'ortho pedics tomorrow',
      expected_result: 'AI maps input to Orthopaedics and asks for preferred time.',
      actual_result: 'STT transcribed "auto pedics" and AI asked to repeat department.',
      status: 'Failed',
      execution_date: '2026-12-20 11:45:00',
      defect_id: 'DEF-001',
    },
    {
      id: 'TC-006',
      scenario_id: 'SCN-010',
      requirement_id: 'REQ-007',
      title: 'Trigger simulated human assistance after repeated failures',
      objective: 'Verify fallback banner appears after 2+ unclear inputs.',
      preconditions: 'Active conversation.',
      test_steps: '1. Send gibberish "asdfgh"\n2. Send gibberish "qwerty"\n3. Observe fallback UI',
      test_input: 'asdfgh / qwerty',
      expected_result: 'Simulated Human Assistance option appears without claiming a real agent was contacted.',
      actual_result: '',
      status: 'Not Executed',
      execution_date: null,
      defect_id: null,
    },
    {
      id: 'TC-007',
      scenario_id: 'SCN-011',
      requirement_id: 'REQ-008',
      title: 'Press invalid key 8 on IVR Main Menu',
      objective: 'Verify IVR simulation rejects invalid DTMF key.',
      preconditions: 'IVR Simulation page is open on Main Menu.',
      test_steps: '1. Click key "8" on keypad\n2. Observe IVR log and prompt',
      test_input: 'DTMF: 8',
      expected_result: 'IVR responds with "Invalid selection. Please press 1, 2, 3, or 0."',
      actual_result: 'IVR displayed invalid selection prompt and stayed on Main Menu.',
      status: 'Passed',
      execution_date: '2026-12-20 12:10:00',
      defect_id: null,
    },
    {
      id: 'TC-008',
      scenario_id: 'SCN-007',
      requirement_id: 'REQ-005',
      title: 'Change appointment date after summary',
      objective: 'Verify user can change date from Tomorrow to Friday without losing department or time.',
      preconditions: 'Summary displayed with Neurology, Tomorrow, 10 AM.',
      test_steps: '1. Send "Change the date to Friday"\n2. Check summary',
      test_input: 'Change the date to Friday',
      expected_result: 'Date updates to Friday; Neurology and 10 AM are preserved.',
      actual_result: 'Blocked pending STT microphone setup in lab.',
      status: 'Blocked',
      execution_date: '2026-12-20 12:30:00',
      defect_id: 'DEF-002',
    },
  ];

  for (const tc of testCases) {
    insertTestCase.run(tc);
  }

  const insertDefect = db.prepare(`
    INSERT INTO defects (id, requirement_id, scenario_id, test_case_id, title, description, steps_to_reproduce, expected_result, actual_result, severity, priority, status, retest_result)
    VALUES (@id, @requirement_id, @scenario_id, @test_case_id, @title, @description, @steps_to_reproduce, @expected_result, @actual_result, @severity, @priority, @status, @retest_result)
  `);

  insertDefect.run({
    id: 'DEF-001',
    requirement_id: 'REQ-004',
    scenario_id: 'SCN-005',
    test_case_id: 'TC-005',
    title: 'STT transcribes "Orthopaedics" as "auto pedics" under fast speech',
    description: 'Web Speech API misrecognizes "Orthopaedics" when spoken quickly with an Indian English accent.',
    steps_to_reproduce: '1. Open Voice AI Assistant\n2. Click Mic\n3. Say "Ortho pedics tomorrow" quickly',
    expected_result: 'AI recognizes Orthopaedics or prompts confirmation for Orthopaedics.',
    actual_result: 'Transcribed as "auto pedics tomorrow"; AI failed to match department.',
    severity: 'Medium',
    priority: 'P2',
    status: 'Open',
    retest_result: '',
  });

  insertDefect.run({
    id: 'DEF-002',
    requirement_id: 'REQ-005',
    scenario_id: 'SCN-007',
    test_case_id: 'TC-008',
    title: 'Lab machine microphone permission blocked in browser policy',
    description: 'Test execution blocked on lab browser until microphone permission is enabled or text fallback is used.',
    steps_to_reproduce: '1. Open Voice AI Assistant on locked lab profile\n2. Click Microphone',
    expected_result: 'Microphone captures audio or user switches to text fallback.',
    actual_result: 'Browser threw NotAllowedError for microphone.',
    severity: 'Low',
    priority: 'P3',
    status: 'In Progress',
    retest_result: '',
  });

  // Sample conversation
  db.prepare(`
    INSERT INTO conversations (id, title, mode, status, booking_department, booking_date, booking_time, patient_name, booking_confirmed, current_step, failure_count, human_assistance_triggered)
    VALUES ('CONV-DEMO-001', 'Sample: Cardiology to Neurology Correction', 'demo', 'completed', 'Neurology', 'Tomorrow', '10:00 AM', 'Aarav Sharma', 1, 10, 0, 0)
  `).run();

  const insertMsg = db.prepare(`
    INSERT INTO conversation_messages (id, conversation_id, sender, content, input_type, source)
    VALUES (?, 'CONV-DEMO-001', ?, ?, ?, ?)
  `);

  insertMsg.run('MSG-001', 'assistant', 'Welcome to CityCare Training Hospital (Demo Simulation). How may I assist you with booking an appointment today?', 'system', 'demo');
  insertMsg.run('MSG-002', 'user', 'I need a Cardiology appointment tomorrow.', 'text', 'user');
  insertMsg.run('MSG-003', 'assistant', 'I have noted Cardiology for tomorrow. What time would you prefer?', 'system', 'demo');
  insertMsg.run('MSG-004', 'user', '10 AM.', 'voice', 'user');
  insertMsg.run('MSG-005', 'assistant', 'Your preferred department is Cardiology, tomorrow at 10:00 AM. May I have the patient\'s full name (fictional)?', 'system', 'demo');
  insertMsg.run('MSG-006', 'user', 'Actually, I want Neurology.', 'text', 'user');
  insertMsg.run('MSG-007', 'assistant', 'Certainly. I have updated the department to Neurology. Your preferred date (tomorrow) and time (10:00 AM) remain the same. May I have the patient\'s name?', 'system', 'demo');
  insertMsg.run('MSG-008', 'user', 'Aarav Sharma', 'text', 'user');
  insertMsg.run('MSG-009', 'assistant', 'Thank you, Aarav Sharma. Summary: Neurology, tomorrow at 10:00 AM. Shall I confirm this simulated appointment?', 'system', 'demo');
  insertMsg.run('MSG-010', 'user', 'Yes, confirm.', 'text', 'user');
  insertMsg.run('MSG-011', 'assistant', 'Simulated Booking Confirmed! Reference: SIM-2026-001. Note: This is a training simulation — no real hospital appointment has been booked.', 'system', 'demo');

  // Sample audio test record
  db.prepare(`
    INSERT INTO audio_test_records (id, title, category, file_name, file_url, expected_transcript, recognized_transcript, manual_actual_transcript, browser_info, word_match_score, status, notes)
    VALUES ('AUD-001', 'Cardiology Clear Speech Sample', 'Clear speech', 'sample_clear.wav', '', 'I would like to book a Cardiology appointment tomorrow at 10 AM', 'I would like to book a Cardiology appointment tomorrow at 10 a.m.', 'I would like to book a Cardiology appointment tomorrow at 10 a.m.', 'Chrome 131 (Windows)', 92.3, 'Passed', 'Minor formatting difference between AM and a.m.')
  `).run();

  // Sample AI evaluation
  db.prepare(`
    INSERT INTO test_results (id, evaluation_type, conversation_id, prompt_input, ai_response, expected_reference, response_source, correctness, relevance, intent_understanding, context_retention, consistency, goal_completion, hallucination_detected, overall_verdict, evaluator_notes)
    VALUES ('EVAL-001', 'ai_evaluation', 'CONV-DEMO-001', 'Actually, I want Neurology.', 'Certainly. I have updated the department to Neurology. Your preferred date (tomorrow) and time (10:00 AM) remain the same.', 'Update department to Neurology and retain tomorrow at 10 AM.', 'demo', 5, 5, 5, 5, 5, 5, 0, 'Pass', 'Context retained accurately across department correction.')
  `).run();

  // Sample IVR log
  db.prepare(`
    INSERT INTO ivr_test_logs (id, test_type, keypad_sequence, current_menu, expected_outcome, actual_outcome, status, notes)
    VALUES ('IVR-001', 'Valid keypad selection', '1 -> 1', 'Appointments Submenu', 'Navigate to Book New Appointment prompt', 'Played Book New Appointment prompt', 'Passed', 'DTMF tone and TTS prompt worked as expected.')
  `).run();
}
