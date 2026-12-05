import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { OpenRouterClient } from './openrouter.client.js';

function makeClient(overrides: Partial<Env> = {}) {
  const values: Partial<Env> = {
    OPENROUTER_API_KEY: 'sk-test',
    OPENROUTER_MODEL: 'model-gratis:free',
    LLM_TIMEOUT_SECONDS: 15,
    ...overrides,
  };
  const config = { get: (k: keyof Env) => values[k] } as unknown as ConfigService<Env, true>;
  return new OpenRouterClient(config);
}

const PESAN = [{ role: 'user' as const, content: 'halo' }];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('OpenRouterClient.tanya', () => {
  it('berhasil: mengambil isi jawaban, mengirim key & model', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(json({ choices: [{ message: { content: '  Jawaban.  ' } }] }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(makeClient().tanya(PESAN)).resolves.toEqual({ ok: true, teks: 'Jawaban.' });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer sk-test');
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({ model: 'model-gratis:free', messages: PESAN });
    expect(body).not.toHaveProperty('models');
  });

  it('beberapa model dipisah koma → dikirim sebagai daftar cadangan "models"', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(json({ model: 'model-b:free', choices: [{ message: { content: 'Ok.' } }] }));
    vi.stubGlobal('fetch', fetchMock);

    const client = makeClient({ OPENROUTER_MODEL: ' model-a:free , model-b:free ,' });
    await expect(client.tanya(PESAN)).resolves.toEqual({ ok: true, teks: 'Ok.' });
    const body = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
    expect(body.models).toEqual(['model-a:free', 'model-b:free']);
    expect(body).not.toHaveProperty('model');
  });

  it('isi OPENROUTER_MODEL hanya koma/spasi → dianggap kosong', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(makeClient({ OPENROUTER_MODEL: ' , ' }).tanya(PESAN)).resolves.toEqual({
      ok: false,
      alasan: 'llm_gagal',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('key atau model kosong → llm_gagal tanpa memanggil jaringan', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(makeClient({ OPENROUTER_API_KEY: '' }).tanya(PESAN)).resolves.toEqual({
      ok: false,
      alasan: 'llm_gagal',
    });
    await expect(makeClient({ OPENROUTER_MODEL: '' }).tanya(PESAN)).resolves.toEqual({
      ok: false,
      alasan: 'llm_gagal',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('timeout → timeout', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('t', 'TimeoutError')));
    await expect(makeClient().tanya(PESAN)).resolves.toEqual({ ok: false, alasan: 'timeout' });
  });

  it('waktu habis saat isi jawaban masih dikirim → timeout (bukan llm_gagal)', async () => {
    const res = json({});
    vi.spyOn(res, 'json').mockRejectedValue(new DOMException('t', 'TimeoutError'));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res));
    await expect(makeClient().tanya(PESAN)).resolves.toEqual({ ok: false, alasan: 'timeout' });
  });

  it.each([429, 402])('HTTP %i → kuota_habis', async (status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({}, status)));
    await expect(makeClient().tanya(PESAN)).resolves.toEqual({ ok: false, alasan: 'kuota_habis' });
  });

  it.each([
    ['HTTP 500', json({}, 500)],
    ['jaringan putus', null],
    ['tanpa choices', json({ error: { message: 'x' } })],
    ['isi kosong', json({ choices: [{ message: { content: '' } }] })],
  ])('%s → llm_gagal', async (_nama, res) => {
    vi.stubGlobal(
      'fetch',
      res ? vi.fn().mockResolvedValue(res) : vi.fn().mockRejectedValue(new TypeError('fetch failed')),
    );
    await expect(makeClient().tanya(PESAN)).resolves.toEqual({ ok: false, alasan: 'llm_gagal' });
  });
});
