// Builds the first draft of a practical record on the device, from the cached experiment text and the student's own lab data.
// It mirrors what the server does in POST /api/records/generate, so a record made offline looks the same as an online one.
export function buildRecord({ exp, lang, user, progress, now = Date.now() }) {
  const c = exp.content || {};
  const p = progress.doc || {};
  return {
    title: c.title || exp.title || '',
    language: lang,
    status: 'draft',
    performedOn: String(p.completedAt || p.startedAt || new Date(now).toISOString()).slice(0, 10),
    sections: {
      objective: c.objective || '',
      introduction: c.introduction || '',
      equipment: c.equipment || [],
      procedure: c.steps || [],
      observations: (p.observations || []).map((o) => ({ label: o.label, value: o.value, unit: o.unit || '' })),
      calculations: (p.calculations || []).map((x) => `${x.label}: ${x.expression ? `${x.expression} = ` : ''}${x.value}`).join('\n'),
      result: p.result || '',
      conclusion: '',
    },
    studentInfo: { name: user.name, school: user.school, grade: user.grade, section: user.section },
    teacherReview: null,
    assignment: null,
  };
}
