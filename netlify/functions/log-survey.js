// Receives the Agency compliance questionnaire (agency-survey.html) and forwards
// it to the same Google Apps Script web app as the Contact form, using the
// "contact" type so it lands in the "Contact Messages" tab and emails Bear a
// notification. All answers travel as one readable "message" block.
// No client data is asked for on the form. Never logs the submission.

exports.handler = async (event) => {
  const json = (code, body) => ({
    statusCode: code,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (event.httpMethod !== 'POST') return json(405, { ok: false });

  let data = {};
  try { data = JSON.parse(event.body || '{}'); } catch (_) { return json(400, { ok: false }); }

  const clip = (v, n) => String(v == null ? '' : v).slice(0, n || 500);
  const answers = data.answers && typeof data.answers === 'object' ? data.answers : {};

  const LABELS = {
    role: 'Role', office: 'Office / region', years: 'Years in compliance',
    volume: 'Files reviewed per week', systems: 'Systems used', systems_other: 'Other systems',
    emails: 'Notifications + emails per day',
    h_review: 'Hrs/wk reviewing SkySlope docs', h_chase: 'Hrs/wk requesting missing docs',
    h_follow: 'Hrs/wk following up corrections', h_mls: 'Hrs/wk checking MLS vs SkySlope',
    h_public: 'Hrs/wk verifying public records', h_questions: 'Hrs/wk answering agents',
    h_deadlines: 'Hrs/wk tracking deadlines', h_reports: 'Hrs/wk reports + audits',
    cracks: 'Falls through the cracks', late: 'Escrow before SkySlope',
    corrections: 'Common corrections', retype: 'Copied by hand',
    ai_use: 'Uses AI today', ai_how: 'Uses AI for', wish: 'Would help most',
    never: 'Never let AI do', handoff: 'Hand off tomorrow', other: 'Anything else'
  };
  const lines = Object.keys(LABELS)
    .filter((k) => String(answers[k] || '').trim())
    .map((k) => LABELS[k] + ': ' + clip(answers[k], 1500));

  const payload = {
    type: 'contact',
    timestamp: new Date().toISOString(),
    name: clip(answers.name || data.name, 200),
    company: 'The Agency (compliance questionnaire)',
    email: clip(answers.email || data.email, 200),
    phone: '',
    message: '[Agency compliance questionnaire]\n' + lines.join('\n'),
    sms_consent: 'No',
    source: 'agency-compliance-survey'
  };
  if (!payload.email) return json(400, { ok: false });

  const url = process.env.LEADS_WEBHOOK_URL;
  if (!url) return json(500, { ok: false });
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!r.ok) return json(502, { ok: false });
  } catch (_) {
    return json(502, { ok: false });
  }
  return json(200, { ok: true });
};
