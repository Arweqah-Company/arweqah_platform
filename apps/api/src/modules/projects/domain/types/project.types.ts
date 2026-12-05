export interface ProjectView {
  id: string;
  name: string;
  zohoCode: string | null;
  managerUserId: string | null;
  portfolioId: string | null;
  clientId: string | null;
  startDate: string | null;
  endDate: string | null;
  stage: number;
  planLastLevel: 3 | 2;
  planDateMode: 'manual' | 'auto';
  planBaselineState: 'none' | 'proposed' | 'submitted' | 'approved';
  planDataDate: string | null;
  hiddenSections: string[];
}

export type ProjectWrite = Omit<ProjectView, 'id' | 'stage' | 'planLastLevel' | 'planDateMode' | 'planBaselineState' | 'planDataDate' | 'hiddenSections'>;

/** The filters the repository applies itself (the plain ones). */
export interface ProjectFilter {
  /** Only these projects (the ones a person with the scope «own» is on). */
  ids?: string[];
  portfolioId?: string;
  stage?: number;
  managerId?: string;
  clientId?: string;
  startFrom?: string;
  startTo?: string;
}

export type ProjectOurRole = 'solo' | 'lead_partner' | 'partner';

export interface ProjectContractView {
  projectId: string;
  contractNo: string;
  signedOn: string | null;
  value: number;
  vatPercent: number;
  party: string | null;
  ourRole: ProjectOurRole;
}

export type ProjectContractWrite = Omit<ProjectContractView, 'projectId'>;
