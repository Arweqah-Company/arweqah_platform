import i18n from 'i18next';
import { describe, expect, it } from 'vitest';
import { ApiError } from '@/core/api/api-client';
import { errorMessage } from './error-message';

describe('errorMessage (FR-261)', () => {
  it('fills the numbers an API error carries into its message', () => {
    const t = i18n.getFixedT('ar');
    expect(errorMessage(t, new ApiError(422, 'EXPENSE_NODE_HAS_CHILDREN', 'x', { count: 3 }))).toBe('لا يُحذف: تحته 3 عنصر. احذفها أو انقلها أولًا.');
    expect(errorMessage(t, new ApiError(422, 'EXPENSE_NODE_IN_USE', 'x', { projects: 2, budget: 12000, spent: 500 }))).toBe('لا يُحذف: مستخدم في 2 مشروع (ميزانية 12,000 ومصروف 500).');
  });

  it('ignores the list of issues of a validation error', () => {
    expect(errorMessage(i18n.getFixedT('ar'), new ApiError(400, 'VALIDATION', 'x', [{ path: ['name'] }]))).toContain('بعض الحقول');
  });

  it("says a rule's own sentence in the language of the screen when the code has no translation", () => {
    const error = new ApiError(422, 'ORG_ACTING_NEEDS_LEADER', 'An acting leader needs a leader', { path: 'kind', messageAr: 'القائم بالأعمال يحتاج قائدًا قائمًا طوال المدة', messageEn: 'An acting leader needs a leader' });
    expect(errorMessage(i18n.getFixedT('ar'), error)).toBe('القائم بالأعمال يحتاج قائدًا قائمًا طوال المدة');
    expect(errorMessage(i18n.getFixedT('en'), error)).toBe('An acting leader needs a leader');
  });
});
