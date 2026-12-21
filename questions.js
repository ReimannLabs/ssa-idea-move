export function choices(q) {
  return q.type === "scale"
    ? Array.from({ length: q.high - q.low + 1 }, (_, i) => String(q.low + i))
    : q.options?.split("\n") || [];
}
function lines(text) {
  if (typeof text !== "string" || text.length > 2000) return false;
  const items = text.split("\n");
  return (
    items.length >= 2 &&
    items.every((x) => x.trim() && x.length <= 300) &&
    new Set(items).size === items.length
  );
}
const valid = (v, n) =>
  typeof v === "string" && v.trim().length > 0 && v.length <= n;
export function validQuestion(q) {
  if (typeof q === "string") return valid(q, 300);
  if (
    !q ||
    !valid(q.label, 300) ||
    (q.description !== undefined &&
      (typeof q.description !== "string" || q.description.length > 1500)) ||
    typeof q.required !== "boolean" ||
    typeof q.section !== "string" ||
    q.section.length > 80 ||
    (q.icon != null &&
      (typeof q.icon !== "string" || !/^[-a-z0-9]{0,80}$/.test(q.icon)))
  )
    return false;
  if (["short", "long"].includes(q.type)) return true;
  if (q.type === "scale")
    return (
      Number.isInteger(q.low) &&
      Number.isInteger(q.high) &&
      q.low >= 0 &&
      q.high <= 10 &&
      q.low < q.high
    );
  if (!lines(q.options)) return false;
  if (q.type === "multi")
    return (
      Number.isInteger(q.min) &&
      Number.isInteger(q.max) &&
      q.min >= 1 &&
      q.min <= q.max &&
      q.max <= choices(q).length
    );
  if (q.type === "grid")
    return lines(q.topics) && q.topics.split("\n").length <= 20;
  return ["choice", "rank"].includes(q.type);
}
export function validAnswer(a, q) {
  if (typeof q === "string") return valid(a, 3000);
  if (!q.required && a === "") return true;
  if (["long", "short"].includes(q.type))
    return valid(a, q.type === "long" ? 3000 : 300);
  const options = choices(q);
  if (["scale", "choice"].includes(q.type)) return options.includes(a);
  if (!Array.isArray(a) || !a.every((x) => options.includes(x))) return false;
  if (q.type === "grid") return a.length === q.topics.split("\n").length;
  if (new Set(a).size !== a.length) return false;
  return q.type === "rank"
    ? a.length === options.length
    : q.type === "multi" && a.length >= q.min && a.length <= q.max;
}
// Keep each grid topic and ranking position in its own export column.
export function expand(questions, answers = []) {
  return questions.flatMap((q, i) => {
    const answer = answers[i];
    if (q.type === "grid" || q.type === "rank") {
      const rows =
        q.type === "grid"
          ? q.topics.split("\n")
          : choices(q).map((_, j) => "Rank " + (j + 1));
      return rows.map((row, j) => ({
        label: q.label + " / " + row,
        options: choices(q),
        answer: answer?.[j] ?? "",
      }));
    }
    return [
      {
        label: typeof q === "string" ? q : q.label,
        options: ["multi", "scale", "choice"].includes(q.type)
          ? choices(q)
          : null,
        answer,
      },
    ];
  });
}
