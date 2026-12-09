import type { ProjectDto } from '@arweqah-platform/shared';
import type { ProjectContractView, ProjectView } from '../../domain/types/project.types';

export interface ProjectNames {
  contracts: Map<string, ProjectContractView>;
  clients: Map<string, string>;
  portfolios: Map<string, { nameAr: string; nameEn: string }>;
  managers: Map<string, { nameAr: string; nameEn: string }>;
}

const toContractDto = (c: ProjectContractView | undefined): ProjectDto['contract'] =>
  c ? { contractNo: c.contractNo, signedOn: c.signedOn, value: c.value, vatPercent: c.vatPercent, party: c.party, ourRole: c.ourRole } : null;

/** Progress and plan are zero until the project interior exists (phase 2), so every project is «on track». */
export function toProjectDto(p: ProjectView, names: ProjectNames): ProjectDto {
  const client = p.clientId ? names.clients.get(p.clientId) : undefined;
  const portfolio = p.portfolioId ? names.portfolios.get(p.portfolioId) : undefined;
  const manager = p.managerUserId ? names.managers.get(p.managerUserId) : undefined;
  const contract = names.contracts.get(p.id);
  return {
    id: p.id,
    name: p.name,
    zohoCode: p.zohoCode,
    client: p.clientId && client ? { id: p.clientId, name: client } : null,
    portfolio: p.portfolioId && portfolio ? { id: p.portfolioId, ...portfolio } : null,
    manager: p.managerUserId && manager ? { userId: p.managerUserId, ...manager } : null,
    startDate: p.startDate,
    endDate: p.endDate,
    contract: toContractDto(contract),
    stage: p.stage,
    planLastLevel: p.planLastLevel,
    hiddenSections: p.hiddenSections,
    progress: 0,
    planned: 0,
    health: 'on_track',
  };
}

const norm = (v: string) => v.toLowerCase();

/** The text search of the list: the project's name and code and the names of its client, portfolio and manager. */
export function matchesProject(dto: ProjectDto, term: string | undefined): boolean {
  if (!term) return true;
  const needle = norm(term.trim());
  const haystack = [dto.name, dto.zohoCode, dto.client?.name, dto.portfolio?.nameAr, dto.portfolio?.nameEn, dto.manager?.nameAr, dto.manager?.nameEn];
  return haystack.some((v) => !!v && norm(v).includes(needle));
}
