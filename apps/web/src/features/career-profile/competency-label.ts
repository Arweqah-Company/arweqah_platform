/** «name · level» of a competency, as the editor's list, the employee's units and the export write it. */
export const competencyLabel = (competency: { name: string; level: string }): string => `${competency.name} · ${competency.level}`;
