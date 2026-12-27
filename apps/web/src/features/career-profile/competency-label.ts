/** «name · level» of a competency, as the editor's list, the employee's units and the export write it. */
export const competencyLabel = (competency: { name: string; level: string }): string => `${competency.name} · ${competency.level}`;
/** What the filter compares: the label alone can read the same for two competencies (a name may hold « · »). */
export const competencyKey = (competency: { name: string; level: string }): string => JSON.stringify([competency.name, competency.level]);
