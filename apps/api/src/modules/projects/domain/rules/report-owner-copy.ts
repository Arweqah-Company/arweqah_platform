import { REPORT_INTERNAL_ONLY_SECTIONS, type ReportFiguresDto, type ReportOptionalSection, type ReportSections, type ReportSettingsDto } from '@arweqah-platform/shared';

/** The optional sections the owner party's copy of a report shows: those the report switched on, that the project's settings allow for the owner party, and never the internal-only ones. */
export function ownerSectionsOf(sections: ReportSections, settings: Pick<ReportSettingsDto, 'ownerSections'>): ReportOptionalSection[] {
  const internal = REPORT_INTERNAL_ONLY_SECTIONS as readonly string[];
  return sections.on.filter((s) => settings.ownerSections.includes(s) && !internal.includes(s));
}

/** The owner party's copy of the figures: the same status and progress, but only the risks the team shared, and no internal gap against plan. */
export function ownerFigures(figures: ReportFiguresDto, sharedRiskIds: ReadonlySet<string>): ReportFiguresDto {
  return { ...figures, gap: 0, risks: figures.risks.filter((r) => sharedRiskIds.has(r.id)) };
}
