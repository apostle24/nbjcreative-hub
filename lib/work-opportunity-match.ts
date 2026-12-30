/** Local, explainable matching of explicitly entered search terms. */
export function opportunityMatch(job: { title: string; description: string; location: string | null; country: string | null; employer: { company_name: string } | null }, query: string) {
  const terms = [...new Set(query.toLowerCase().match(/[\p{L}\p{N}+#.-]+/gu) ?? [])].slice(0, 12);
  const title = job.title.toLowerCase(), description = job.description.toLowerCase();
  const other = [job.location, job.country, job.employer?.company_name].join(" ").toLowerCase();
  const has = (text: string, term: string) => text.split(/[^\p{L}\p{N}+#.-]+/u).includes(term);
  const matched = terms.filter(term => has(title, term) || has(description, term) || has(other, term));
  return { score: matched.reduce((n, term) => n + (has(title, term) ? 3 : has(description, term) ? 2 : 1), 0), matched, total: terms.length };
}
