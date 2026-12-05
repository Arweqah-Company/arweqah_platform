/** The number of each plan row the way the plan shows it (`2`, `2.1`): its parent's number and its place among the siblings. */
export function planCodes(items: { id: string; parentId: string | null; seq: number }[]): Map<string, string> {
  const codes = new Map<string, string>();
  const place = (parentId: string | null) => items.filter((i) => i.parentId === parentId).sort((a, b) => a.seq - b.seq).forEach((item, index) => {
    codes.set(item.id, parentId ? `${codes.get(parentId)}.${index + 1}` : String(index + 1));
    place(item.id);
  });
  place(null);
  return codes;
}
