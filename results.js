// A label can occur more than once. Preserve each occurrence and old labels
// so edits to a survey cannot silently move answers to a different column.
export function columns(questions) {
  const seen = new Map();
  return questions.map((question) => {
    const label = typeof question === "string" ? question : question.label;
    const occurrence = (seen.get(label) || 0) + 1;
    seen.set(label, occurrence);
    return {
      key: JSON.stringify([label, occurrence]),
      label: occurrence === 1 ? label : label + " (" + occurrence + ")",
      options: question.type === "choice" ? question.options.split("\n") : null,
    };
  });
}
export function summarize(questions, records) {
  const current = columns(questions);
  const fields = new Map(current.map((c) => [c.key, c]));
  const rows = records.map((record) => {
    const values = new Map();
    columns(record.questions).forEach((col, i) => {
      if (!fields.has(col.key)) fields.set(col.key, col);
      values.set(col.key, record.answers[i]);
    });
    return values;
  });
  const charts = current
    .filter((c) => c.options)
    .map(({ key, label, options }) => {
      const counts = new Map(options.map((option) => [option, 0]));
      let total = 0;
      for (const row of rows) {
        const value = row.get(key);
        if (counts.has(value)) {
          counts.set(value, counts.get(value) + 1);
          total++;
        }
      }
      return {
        key,
        label,
        total,
        bars: Array.from(counts, ([name, count]) => ({ name, count })),
      };
    });
  return { charts, fields: Array.from(fields.values()), rows };
}
