const { localizeContent } = require('./localize');

// Turns a (partly populated) Assignment document into the JSON the API returns.
function shape(a, lang = 'en') {
  const o = a.toJSON();
  if (a.experiment && a.experiment.content) {
    const e = a.experiment;
    o.experiment = {
      id: String(e._id),
      slug: e.slug,
      topic: e.topic,
      difficulty: e.difficulty,
      simulationKey: e.simulationKey,
      title: localizeContent(e.content, lang).title,
    };
  }
  if (a.subject && a.subject.key) o.subject = { id: String(a.subject._id), key: a.subject.key, name: a.subject.name.en, color: a.subject.color };
  if (a.student && a.student.name) o.student = a.student.toJSON();
  if (a.teacher && a.teacher.name) o.teacher = { id: String(a.teacher._id), name: a.teacher.name };
  o.isOverdue = ['assigned', 'in_progress'].includes(a.status) && a.dueDate.getTime() < Date.now();
  return o;
}

module.exports = { shape };
