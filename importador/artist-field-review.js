const decisions = new Map(require('./artist-review-20261229.json')
  .filter(row => row.received).map(row => [row.id, row]));

// Compare sets without changing the order in which the source ranks its genres.
function labelSet(field, value) {
  const { normalizeField } = require('./artist-metadata');
  const raw = normalizeField(field, value);
  const labels = raw.split(field === 'genre' ? ', ' : ' / ');
  const specific = field === 'genre' && labels.some(l => /\bmetal\b/i.test(l) && l !== 'Metal')
    ? labels.filter(l => l !== 'Metal') : labels;
  return { key: JSON.stringify([...specific].sort()), value: specific.join(field === 'genre' ? ', ' : ' / ') };
}

// A resolution applies only to the same linked ID, source, field and reviewed pair.
// Never replace a subsequently edited value or suppress a new disagreement.
function reviewedValue(record, url, field, value) {
  const decision = decisions.get(record.id);
  const previous = decision?.received.find(s => s.url === url);
  if (!previous?.[field] || decision[field] !== record.fields[field] || !decision[field]) return value;
  return labelSet(field, previous[field]).key === labelSet(field, value).key ? decision[field] : value;
}

function contrast(record, url, source) {
  const issues = [];
  if (!record) return issues;
  for (const field of ['country','genre']) {
    const current = record.fields[field], raw = source[field];
    if (!raw || !current) continue;
    try {
      const proposed = reviewedValue(record, url, field, raw);
      if (labelSet(field,current).key === labelSet(field,proposed).key) continue;
    } catch (error) {
      if (error.status !== 400) throw error;
    }
    issues.push({field, severity:'review', code:'source-disagreement', origin:'fuente oficial',
      protected:record.locked?.includes(field) || false,
      message:'El directorio conserva «'+current+'». La fuente indica «'+raw+'». Comprueba la diferencia.'});
  }
  return issues;
}

module.exports={labelSet,reviewedValue,contrast};
