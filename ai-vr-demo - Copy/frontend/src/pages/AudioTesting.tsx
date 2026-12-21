import React, { useEffect, useRef, useState } from 'react';
import { Upload, Mic, MicOff, Trash2, Info } from 'lucide-react';
import { apiFetch } from '../utils/api';
import {
  BrowserSpeechRecognition,
  computeWordMatchScore,
  getSpeechRecognitionConstructor,
  isSpeechRecognitionSupported,
} from '../utils/speech';
import { AudioTestRecord } from '../types';

const AUDIO_CATEGORIES = [
  'Clear speech',
  'Background noise',
  'Fast speech',
  'Slow speech',
  'Different accents',
  'Pronunciation variations',
  'Silence',
  'Incomplete speech',
  'Interrupted speech',
];

export const AudioTesting: React.FC = () => {
  const [records, setRecords] = useState<AudioTestRecord[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(AUDIO_CATEGORIES[0]);
  const [expectedTranscript, setExpectedTranscript] = useState('');
  const [recognizedTranscript, setRecognizedTranscript] = useState('');
  const [manualActual, setManualActual] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [uploading, setUploading] = useState(false);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  async function loadRecords() {
    const data = await apiFetch<AudioTestRecord[]>('/api/testing/audio');
    setRecords(data);
  }

  useEffect(() => {
    loadRecords();
    return () => recognitionRef.current?.abort();
  }, []);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('audioFile', file);
      const res = await fetch('/api/testing/audio/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setFileName(data.fileName);
      setFileUrl(data.fileUrl);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  function runMicRecognition() {
    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) {
      alert('SpeechRecognition is not supported in this browser. Enter actual transcript manually.');
      return;
    }
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const rec = new Ctor();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.onresult = (ev) => {
      let text = '';
      for (let i = 0; i < ev.results.length; i++) {
        text += ev.results[i][0].transcript;
      }
      setRecognizedTranscript(text);
      setManualActual(text);
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  }

  const actualForCompare = manualActual || recognizedTranscript;
  const matchScore = computeWordMatchScore(expectedTranscript, actualForCompare);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const status = matchScore >= 80 ? 'Passed' : actualForCompare.trim() ? 'Failed' : 'Pending';
    await apiFetch('/api/testing/audio', {
      method: 'POST',
      body: JSON.stringify({
        title,
        category,
        file_name: fileName,
        file_url: fileUrl,
        expected_transcript: expectedTranscript,
        recognized_transcript: recognizedTranscript,
        manual_actual_transcript: manualActual,
        browser_info: navigator.userAgent.slice(0, 60),
        word_match_score: matchScore,
        status,
        notes,
      }),
    });
    setTitle('');
    setExpectedTranscript('');
    setRecognizedTranscript('');
    setManualActual('');
    setFileName('');
    setFileUrl('');
    setNotes('');
    loadRecords();
  }

  async function handleDelete(id: string) {
    await apiFetch(`/api/testing/audio/${id}`, { method: 'DELETE' });
    loadRecords();
  }

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <h2 className="text-xl font-bold text-slate-900">Audio & Speech Recognition Testing</h2>
        <p className="text-xs text-slate-500">
          Upload prepared audio clips, test speech recognition across categories, and compare expected vs actual transcripts.
        </p>
      </div>

      <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 text-blue-900 px-4 py-2.5 rounded-lg text-xs">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <span>
          <strong>Browser Note:</strong> Browser Web Speech API recognition results vary across browsers (Chrome, Edge, Safari, Firefox), microphones, and accents. Do not expect identical transcripts across all browsers.
        </span>
      </div>

      <form onSubmit={handleSave} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-semibold text-sm text-slate-900">New Audio Test Record</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            required
            placeholder="Test Title (e.g., Fast Speech Cardiology)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            {AUDIO_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <label className="flex items-center justify-center gap-2 px-3 py-2 border border-dashed border-slate-300 rounded-lg text-sm cursor-pointer hover:bg-slate-50">
            <Upload className="w-4 h-4 text-slate-500" />
            <span>{uploading ? 'Uploading...' : fileName || 'Upload Audio Clip (.wav, .mp3)'}</span>
            <input type="file" accept="audio/*" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

        {fileUrl && (
          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 flex items-center gap-3">
            <audio controls src={fileUrl} className="h-9 flex-1" />
            <span className="text-xs text-slate-600">{fileName}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Expected Transcript *</label>
            <textarea
              required
              rows={2}
              placeholder="e.g., I want to book a Cardiology appointment tomorrow at 10 AM"
              value={expectedTranscript}
              onChange={(e) => setExpectedTranscript(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-600">Recognized / Actual Transcript</label>
              <button
                type="button"
                onClick={runMicRecognition}
                disabled={!isSpeechRecognitionSupported()}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${
                  isListening ? 'bg-red-600 text-white' : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                } disabled:opacity-40`}
              >
                {isListening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                {isListening ? 'Stop Mic' : 'Capture Mic STT'}
              </button>
            </div>
            <textarea
              rows={2}
              placeholder="Recognized speech appears here, or enter actual transcript manually..."
              value={manualActual}
              onChange={(e) => setManualActual(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-700">
            Word Match Score: <strong className="text-blue-700">{matchScore}%</strong> (≥80% = Passed)
          </div>
          <div className="flex gap-2 flex-1 max-w-md">
            <input
              placeholder="Notes (accent, noise observations...)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-sm"
            />
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700">
              Save Record
            </button>
          </div>
        </div>
      </form>

      {/* Records Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-3">ID & Title</th>
                <th className="px-3 py-3">Category</th>
                <th className="px-3 py-3">Expected vs Actual</th>
                <th className="px-3 py-3">Audio</th>
                <th className="px-3 py-3">Match</th>
                <th className="px-3 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="px-3 py-3">
                    <div className="font-mono font-semibold text-blue-700">{r.id}</div>
                    <div className="font-medium text-slate-900">{r.title}</div>
                  </td>
                  <td className="px-3 py-3">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">{r.category}</span>
                  </td>
                  <td className="px-3 py-3 max-w-sm space-y-1">
                    <div><strong>Exp:</strong> {r.expected_transcript}</div>
                    <div><strong>Act:</strong> {r.manual_actual_transcript || r.recognized_transcript || '—'}</div>
                  </td>
                  <td className="px-3 py-3">
                    {r.file_url ? (
                      <audio controls src={r.file_url} className="h-8 w-40" />
                    ) : (
                      <span className="text-slate-400">No file</span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <span className={`px-2 py-0.5 rounded-full font-semibold ${r.status === 'Passed' ? 'bg-emerald-100 text-emerald-800' : r.status === 'Failed' ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-700'}`}>
                      {r.word_match_score}% ({r.status})
                    </span>
                  </td>
                  <td className="px-3 py-3 text-right">
                    <button onClick={() => handleDelete(r.id)} className="text-slate-400 hover:text-red-600">
                      <Trash2 className="w-4 h-4 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
