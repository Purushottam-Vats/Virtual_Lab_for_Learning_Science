import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import AssistantChat from '../components/AssistantChat';
import { AuthProvider } from '../context/AuthContext';
import { I18nProvider } from '../context/I18nContext';
import { HINTS, findHint } from '../offline/hints';
import { aiService } from '../services/aiService';
import { setCurrentLang } from '../translations';

vi.mock('../services/aiService', () => ({
  aiService: { status: vi.fn(), chat: vi.fn() },
  aiErrorCode: (err) => err?.response?.data?.code || (err?.response ? 'AI_UNAVAILABLE' : 'NETWORK'),
}));
vi.mock('../services/authService', () => ({ authService: { login: vi.fn(), register: vi.fn(), me: vi.fn(), updateProfile: vi.fn(), changePassword: vi.fn() } }));

const content = { title: "Ohm's Law", explanation: 'The V-I graph is a straight line.', relatedQuestions: ['What if voltage doubles?', 'Why a series ammeter?'] };
const setOnline = (v) => Object.defineProperty(navigator, 'onLine', { value: v, configurable: true });
const apiError = (code, status = 503) => ({ response: { status, data: { success: false, code } } });
const renderChat = (props = {}, lang = 'en') => {
  if (lang === 'en') return render(<AssistantChat slug="ohms-law" content={content} {...props} />);
  localStorage.setItem('vl_lang', lang);
  return render(<MemoryRouter><AuthProvider><I18nProvider><AssistantChat slug="ohms-law" content={content} {...props} /></I18nProvider></AuthProvider></MemoryRouter>);
};
const box = () => screen.getByLabelText('Your question');
const ask = async (user, text) => { await user.type(box(), text); await user.click(screen.getByRole('button', { name: 'Send' })); };

beforeEach(() => { vi.clearAllMocks(); setOnline(true); aiService.status.mockResolvedValue(true); aiService.chat.mockResolvedValue('Because I = V/R.'); });
afterEach(() => { setCurrentLang('en'); document.documentElement.lang = 'en'; delete window.webkitSpeechRecognition; });

describe('asking the AI tutor', () => {
  test('sends the question with the experiment and language, shows a loading state, then the answer', async () => {
    let resolve;
    aiService.chat.mockReturnValue(new Promise((r) => { resolve = r; }));
    const user = userEvent.setup();
    renderChat();
    await ask(user, 'Why does current increase when voltage increases?');
    expect(screen.getByText('Thinking...')).toBeInTheDocument();
    expect(box()).toHaveValue('');
    expect(aiService.chat).toHaveBeenCalledWith(expect.objectContaining({ message: 'Why does current increase when voltage increases?', mode: 'chat', experiment: 'ohms-law', language: 'en', history: [] }));
    await act(async () => { resolve('Because I = V/R.'); });
    expect(await screen.findByText('Because I = V/R.')).toBeInTheDocument();
    expect(screen.queryByText('Saved hint')).not.toBeInTheDocument();
  });

  test('quick buttons send the matching mode without typing; they need an experiment', async () => {
    const user = userEvent.setup();
    const first = renderChat();
    await user.click(screen.getByRole('button', { name: 'Give me a hint' }));
    expect(aiService.chat).toHaveBeenLastCalledWith(expect.objectContaining({ mode: 'hint', message: undefined }));
    await user.click(screen.getByRole('button', { name: 'Quiz me' }));
    expect(aiService.chat).toHaveBeenLastCalledWith(expect.objectContaining({ mode: 'revision' }));
    first.unmount();
    renderChat({ slug: null, content: null });
    expect(screen.getByRole('button', { name: 'Give me a hint' })).toBeDisabled();
  });

  test('"Explain my results" sends the last 20 readings (without machine data) and the calculations', async () => {
    const obs = Array.from({ length: 25 }, (_, i) => ({ label: `Reading ${i}`, value: String(i), unit: 'A', data: { n: i } }));
    const user = userEvent.setup();
    renderChat({ observations: obs, calculations: [{ label: 'R', expression: 'V ÷ I', value: '10 Ω' }] });
    await user.click(screen.getByRole('button', { name: 'Explain my results' }));
    const body = aiService.chat.mock.calls[0][0];
    expect(body.mode).toBe('explain_result');
    expect(body.observations).toHaveLength(20);
    expect(body.observations[0]).toEqual({ label: 'Reading 5', value: '5', unit: 'A' });
    expect(body.calculations).toEqual([{ label: 'R', expression: 'V ÷ I', value: '10 Ω' }]);
  });

  test('earlier AI turns are sent as history', async () => {
    const user = userEvent.setup();
    renderChat();
    await ask(user, 'First question');
    await screen.findByText('Because I = V/R.');
    aiService.chat.mockResolvedValue('Second answer.');
    await ask(user, 'Second question');
    expect(aiService.chat.mock.calls[1][0].history).toEqual([{ role: 'user', content: 'First question' }, { role: 'assistant', content: 'Because I = V/R.' }]);
  });

  test('Enter sends, Shift+Enter does not, blank questions cannot be sent', async () => {
    const user = userEvent.setup();
    renderChat();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    await user.type(box(), 'line one');
    fireEvent.keyDown(box(), { key: 'Enter', shiftKey: true });
    expect(aiService.chat).not.toHaveBeenCalled();
    fireEvent.keyDown(box(), { key: 'Enter' });
    await waitFor(() => expect(aiService.chat).toHaveBeenCalledTimes(1));
    expect(box()).toHaveAttribute('maxLength', '500');
  });
});

describe('when the AI cannot answer, saved hints are used', () => {
  test.each([
    ['AI_NOT_CONFIGURED', /has not been set up on this server yet/],
    ['AI_RATE_LIMITED', /asked many questions in a short time/],
    ['AI_BUSY', /very busy right now/],
    ['AI_UNAVAILABLE', /not available right now/],
  ])('a %s error shows its own message and a saved hint', async (code, notice) => {
    aiService.chat.mockRejectedValue(apiError(code, code === 'AI_RATE_LIMITED' ? 429 : 503));
    const user = userEvent.setup();
    renderChat();
    await ask(user, 'Why does current increase when voltage increases?');
    expect(await screen.findByRole('alert')).toHaveTextContent(notice);
    expect(screen.getByText(/Ohm's law: V = I × R/)).toBeInTheDocument();
    expect(screen.getByText('Saved hint')).toBeInTheDocument();
  });

  test('a network failure is explained as being offline', async () => {
    aiService.chat.mockRejectedValue({ code: 'ERR_NETWORK' });
    const user = userEvent.setup();
    renderChat();
    await ask(user, 'voltage?');
    expect(await screen.findByRole('alert')).toHaveTextContent('You are offline');
  });

  test('saved hints are not sent back to the AI as if it had said them', async () => {
    aiService.chat.mockRejectedValueOnce(apiError('AI_BUSY', 429));
    const user = userEvent.setup();
    renderChat();
    await ask(user, 'voltage question');
    await screen.findByText('Saved hint');
    await ask(user, 'another');
    expect(aiService.chat.mock.calls[1][0].history).toEqual([{ role: 'user', content: 'voltage question' }]);
  });

  test('if the server says the tutor is not set up, no request is made and saved hints answer', async () => {
    aiService.status.mockResolvedValue(false);
    const user = userEvent.setup();
    renderChat();
    expect(await screen.findByText(/not set up on this server, so I will share saved hints/)).toBeInTheDocument();
    await ask(user, 'What is the formula?');
    expect(aiService.chat).not.toHaveBeenCalled();
    expect(await screen.findByText(/Ohm's law: V = I × R/)).toBeInTheDocument();
  });

  test('offline: a banner explains it, no request is made, and the saved hint answers', async () => {
    setOnline(false);
    const user = userEvent.setup();
    renderChat();
    expect(screen.getByText(/You are offline\. I can still share saved hints/)).toBeInTheDocument();
    await ask(user, 'how do I record a reading?');
    expect(aiService.chat).not.toHaveBeenCalled();
    expect(await screen.findByText(/close the switch and set the voltage above 0 V/)).toBeInTheDocument();
  });

  test('offline "Quiz me" lists the experiment\'s own questions; an unmatched question falls back to the explanation', async () => {
    setOnline(false);
    const user = userEvent.setup();
    renderChat();
    await user.click(screen.getByRole('button', { name: 'Quiz me' }));
    expect(await screen.findByText(/1\. What if voltage doubles\?/)).toBeInTheDocument();
    await ask(user, 'zzz qqq');
    expect(await screen.findByText('The V-I graph is a straight line.')).toBeInTheDocument();
  });

  test('in Kannada the request asks for Kannada and the saved hint is in Kannada', async () => {
    setOnline(false);
    const user = userEvent.setup();
    renderChat({}, 'kn');
    await user.type(screen.getByLabelText('ನಿಮ್ಮ ಪ್ರಶ್ನೆ'), 'ವೋಲ್ಟೇಜ್ ಏಕೆ ಹೆಚ್ಚಾಗುತ್ತದೆ');
    await user.click(screen.getByRole('button', { name: 'ಕಳುಹಿಸಿ' }));
    expect(await screen.findByText(/ಓಮ್ ನಿಯಮ: V = I × R/)).toBeInTheDocument();
  });
});

describe('voice input', () => {
  class FakeRecognition {
    constructor() { FakeRecognition.last = this; }
    start() { this.started = true; }
    stop() { this.stopped = true; this.onend?.(); }
    abort() {}
  }
  const said = (text) => ({ results: [Object.assign([{ transcript: text }], { isFinal: true })] });

  test('the microphone fills the question box using the right language', async () => {
    window.webkitSpeechRecognition = FakeRecognition;
    const user = userEvent.setup();
    renderChat({}, 'hi');
    await user.click(screen.getByRole('button', { name: 'अपना प्रश्न बोलें' }));
    expect(FakeRecognition.last.started).toBe(true);
    expect(FakeRecognition.last.lang).toBe('hi-IN');
    act(() => { FakeRecognition.last.onresult(said('धारा क्यों बढ़ती है')); });
    expect(screen.getByLabelText('आपका प्रश्न')).toHaveValue('धारा क्यों बढ़ती है');
  });

  test.each([['not-allowed', /Microphone access is blocked/], ['network', /needs an internet connection/], ['no-speech', /did not hear anything/]])(
    'a %s error gives a clear message and typing still works', async (code, msg) => {
      window.webkitSpeechRecognition = FakeRecognition;
      const user = userEvent.setup();
      renderChat();
      await user.click(screen.getByRole('button', { name: 'Speak your question' }));
      act(() => { FakeRecognition.last.onerror({ error: code }); });
      expect(await screen.findByText(msg)).toBeInTheDocument();
      await user.type(box(), 'typed instead');
      expect(box()).toHaveValue('typed instead');
    });

  test('without browser support there is no microphone button, just an explanation', () => {
    renderChat();
    expect(screen.queryByRole('button', { name: 'Speak your question' })).not.toBeInTheDocument();
    expect(screen.getByText(/Voice input is not supported in this browser/)).toBeInTheDocument();
  });
});

describe('saved hints knowledge base', () => {
  const slugs = ['ohms-law', 'simple-pendulum', 'laws-of-reflection', 'acid-base-indicators', 'ph-scale', 'separation-of-mixtures', 'plant-cell-structure', 'human-digestive-system', 'photosynthesis'];
  test('every experiment has three hints, complete in English, Kannada and Hindi', () => {
    expect(Object.keys(HINTS).sort()).toEqual([...slugs].sort());
    for (const slug of slugs) {
      expect(HINTS[slug]).toHaveLength(3);
      for (const h of HINTS[slug]) {
        expect(h.keywords.length).toBeGreaterThan(4);
        expect(h.text.en.length).toBeGreaterThan(40);
        expect(/[\u0C80-\u0CFF]/.test(h.text.kn)).toBe(true);
        expect(/[\u0900-\u097F]/.test(h.text.hi)).toBe(true);
      }
    }
  });
  test('keywords in all three languages find the right hint; modes pick fixed hints', () => {
    expect(findHint('ohms-law', 'what is the formula', 'en').id).toBe('idea');
    expect(findHint('ohms-law', 'ಗ್ರಾಫ್ ಹೇಗೆ', 'kn').text).toMatch(/V-I ಗ್ರಾಫ್/);
    expect(findHint('ohms-law', 'ग्राफ का ढाल क्या है', 'hi').text).toMatch(/V-I ग्राफ/);
    expect(findHint('separation-of-mixtures', 'what is winnowing of husk', 'en').id).toBe('winnow');
    expect(findHint('photosynthesis', 'iodine test on the leaf', 'en').id).toBe('starch');
    expect(findHint('simple-pendulum', 'what happens on the moon', 'en').id).toBe('moon');
    expect(findHint('ohms-law', '', 'en', 'hint').id).toBe('tip');
    expect(findHint('ohms-law', '', 'en', 'formula').id).toBe('idea');
    expect(findHint('ohms-law', 'zzzz qqqq', 'en')).toBeNull();
    expect(findHint('no-such-experiment', 'voltage', 'en')).toBeNull();
  });
});
