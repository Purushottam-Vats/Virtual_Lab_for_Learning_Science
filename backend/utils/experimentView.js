const { localizeContent, localizeMap, translatedLanguages } = require('./localize');

// Compact, language-resolved description of an experiment. `exp.subject` should be populated.
function summary(exp, lang = 'en') {
  const c = localizeContent(exp.content, lang);
  const subject = exp.subject && exp.subject.key ? exp.subject : null;
  return {
    id: String(exp._id),
    slug: exp.slug,
    subject: subject && {
      id: String(subject._id),
      key: subject.key,
      name: localizeMap(subject.name, lang),
      color: subject.color,
      icon: subject.icon,
    },
    topic: exp.topic,
    difficulty: exp.difficulty,
    estimatedMinutes: exp.estimatedMinutes,
    simulationKey: exp.simulationKey,
    tags: exp.tags,
    title: c.title,
    objective: c.objective,
    languages: translatedLanguages(exp.content),
  };
}

module.exports = { summary };
