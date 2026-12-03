import type { ProjectContractDto, ProjectContractInput, ProjectOurRole } from '@arweqah-platform/shared';

/** The contract boxes of the project form (all text, as typed). */
export interface ContractForm { contractNo: string; signedOn: string; contractValue: string; vatPercent: string; party: string; ourRole: ProjectOurRole }

export const EMPTY_CONTRACT: ContractForm = { contractNo: '', signedOn: '', contractValue: '', vatPercent: '15', party: '', ourRole: 'solo' };

export const contractFormOf = (c: ProjectContractDto | null): ContractForm =>
  c ? { contractNo: c.contractNo, signedOn: c.signedOn ?? '', contractValue: String(c.value), vatPercent: String(c.vatPercent), party: c.party ?? '', ourRole: c.ourRole } : EMPTY_CONTRACT;

const valueOk = (v: string) => v.trim() !== '' && Number.isFinite(Number(v)) && Number(v) >= 0;

/** What is wrong with the contract part: the number and the value go together; the value must be a number of zero or more. */
export function contractProblem(f: ContractForm): 'needsValue' | 'needsNumber' | 'invalidValue' | null {
  const hasNo = f.contractNo.trim() !== '';
  const hasValue = f.contractValue.trim() !== '';
  if (hasNo && !hasValue) return 'needsValue';
  if (hasValue && !hasNo) return 'needsNumber';
  return hasValue && !valueOk(f.contractValue) ? 'invalidValue' : null;
}

/** The contract the form sends: null when its boxes are empty (a project may have none yet). */
export function toContractInput(f: ContractForm): ProjectContractInput | null {
  if (f.contractNo.trim() === '' || !valueOk(f.contractValue)) return null;
  return { contractNo: f.contractNo.trim(), signedOn: f.signedOn.trim() || null, value: Number(f.contractValue), vatPercent: f.vatPercent.trim() === '' ? 15 : Number(f.vatPercent), party: f.party.trim() || null, ourRole: f.ourRole };
}
