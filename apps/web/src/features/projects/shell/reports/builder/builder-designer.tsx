import { REPORT_OPS_BY_TYPE, reportOutputColumns, type ReportDefinition, type ReportFieldDef, type ReportFilter, type ReportSourceDto } from '@arweqah-platform/shared';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, DateInput, FormField, Input, MultiCombobox, RowAction, Select } from '@/shared/ui';
import { emptyDefinition, moveColumn, newFilter } from './builder-model';
import { useBuilderWords } from './builder-words';

interface Props {
  sources: ReportSourceDto[];
  definition: ReportDefinition;
  onChange: (definition: ReportDefinition) => void;
}

const MAX_COLUMNS = 30;

function ColumnsBlock({ fields, definition, onChange, source }: { fields: readonly ReportFieldDef[]; definition: ReportDefinition; onChange: Props['onChange']; source: ReportDefinition['source'] }) {
  const { t } = useTranslation('projects');
  const { fieldName } = useBuilderWords();
  const left = fields.filter((f) => !definition.columns.includes(f.id));
  const set = (columns: string[]) => onChange({ ...definition, columns });
  return (
    <fieldset className="flex flex-col gap-2" data-tour="project-report-columns">
      <legend className="mb-1 text-sm font-medium">{t('reports.builder.columns')}</legend>
      <ol className="flex flex-col gap-1">
        {definition.columns.map((id, i) => (
          <li key={id} className="flex items-center justify-between gap-2 rounded-xl bg-neutral-50 px-3 py-1">
            <span className="text-sm">{fieldName(source, id)}</span>
            <span className="flex">
              <RowAction label={t('reports.builder.up')} icon={ArrowUp} disabled={i === 0} onClick={() => set(moveColumn(definition.columns, id, -1))} />
              <RowAction label={t('reports.builder.down')} icon={ArrowDown} disabled={i === definition.columns.length - 1} onClick={() => set(moveColumn(definition.columns, id, 1))} />
              <RowAction label={t('reports.builder.removeColumn')} icon={X} disabled={definition.columns.length === 1} onClick={() => set(definition.columns.filter((c) => c !== id))} />
            </span>
          </li>
        ))}
      </ol>
      {left.length > 0 && definition.columns.length < MAX_COLUMNS && (
        <Select aria-label={t('reports.builder.addColumn')} value="" onChange={(e) => e.target.value && set([...definition.columns, e.target.value])}>
          <option value="">{t('reports.builder.addColumn')}</option>
          {left.map((f) => <option key={f.id} value={f.id}>{fieldName(source, f.id)}</option>)}
        </Select>
      )}
    </fieldset>
  );
}

interface ValueProps { field: ReportFieldDef; filter: ReportFilter; source: ReportDefinition['source']; label: string; onChange: (value: ReportFilter['value']) => void }

function ChoiceValue({ field, filter, source, label, onChange }: ValueProps) {
  const { valueName } = useBuilderWords();
  return <MultiCombobox label={label} values={Array.isArray(filter.value) ? filter.value : []} onChange={onChange} options={(field.choices ?? []).map((c) => ({ value: c, label: valueName(source, field.id, c) }))} />;
}

function FlagValue({ filter, label, onChange }: ValueProps) {
  const { t } = useTranslation('projects');
  return <Select aria-label={label} value={String(filter.value ?? 'yes')} onChange={(e) => onChange(e.target.value)}><option value="yes">{t('reports.yes')}</option><option value="no">{t('reports.no')}</option></Select>;
}

function DateValue({ filter, label, onChange }: ValueProps) {
  return <DateInput aria-label={label} value={String(filter.value ?? '')} onChange={(e) => onChange(e.target.value)} />;
}

function TextOrNumberValue({ field, filter, label, onChange }: ValueProps) {
  const numeric = field.type !== 'text';
  const shown = filter.value === null || Array.isArray(filter.value) ? '' : filter.value;
  const read = (raw: string) => (numeric ? (raw === '' ? null : Number(raw)) : raw);
  return <Input aria-label={label} dir={numeric ? 'ltr' : undefined} type={numeric ? 'number' : 'text'} value={shown} onChange={(e) => onChange(read(e.target.value))} />;
}

const VALUE_INPUT: Partial<Record<ReportFieldDef['type'], (props: ValueProps) => ReactElement>> = { choice: ChoiceValue, flag: FlagValue, date: DateValue };

function ValueInput({ field, filter, source, onChange }: Omit<ValueProps, 'label'>) {
  const { fieldName } = useBuilderWords();
  if (filter.op === 'empty' || filter.op === 'notEmpty') return null;
  const Input = VALUE_INPUT[field.type] ?? TextOrNumberValue;
  return <Input field={field} filter={filter} source={source} label={fieldName(source, field.id)} onChange={onChange} />;
}

function FilterRow({ fields, filter, source, onChange, onRemove }: { fields: readonly ReportFieldDef[]; filter: ReportFilter; source: ReportDefinition['source']; onChange: (filter: ReportFilter) => void; onRemove: () => void }) {
  const { t } = useTranslation('projects');
  const { fieldName } = useBuilderWords();
  const field = fields.find((f) => f.id === filter.field) ?? (fields[0] as ReportFieldDef);
  return (
    <div className="grid items-center gap-2 rounded-xl bg-neutral-50 p-2 sm:grid-cols-[1fr_1fr_1.4fr_auto]">
      <Select aria-label={t('reports.builder.filterField')} value={field.id} onChange={(e) => onChange(newFilter(fields.find((f) => f.id === e.target.value) ?? field))}>
        {fields.map((f) => <option key={f.id} value={f.id}>{fieldName(source, f.id)}</option>)}
      </Select>
      <Select aria-label={t('reports.builder.filterOp')} value={filter.op} onChange={(e) => onChange({ ...filter, op: e.target.value as ReportFilter['op'] })}>
        {REPORT_OPS_BY_TYPE[field.type].map((op) => <option key={op} value={op}>{t(`reports.builder.op.${field.type}.${op}`, { defaultValue: t(`reports.builder.op.${op}`) })}</option>)}
      </Select>
      <ValueInput field={field} filter={filter} source={source} onChange={(value) => onChange({ ...filter, value })} />
      <RowAction label={t('reports.builder.removeFilter')} icon={X} onClick={onRemove} />
    </div>
  );
}

function FiltersBlock({ fields, definition, onChange }: { fields: readonly ReportFieldDef[]; definition: ReportDefinition; onChange: Props['onChange'] }) {
  const { t } = useTranslation('projects');
  const set = (filters: ReportFilter[]) => onChange({ ...definition, filters });
  return (
    <fieldset className="flex flex-col gap-2" data-tour="project-report-filters">
      <legend className="mb-1 text-sm font-medium">{t('reports.builder.filters')}</legend>
      {definition.filters.map((f, i) => <FilterRow key={i} fields={fields} filter={f} source={definition.source} onChange={(next) => set(definition.filters.map((x, j) => (j === i ? next : x)))} onRemove={() => set(definition.filters.filter((_, j) => j !== i))} />)}
      <div><Button variant="secondary" size="sm" onClick={() => set([...definition.filters, newFilter(fields[0] as ReportFieldDef)])}><Plus className="size-4" aria-hidden />{t('reports.builder.addFilter')}</Button></div>
    </fieldset>
  );
}

function ShapeBlock({ fields, definition, onChange }: { fields: readonly ReportFieldDef[]; definition: ReportDefinition; onChange: Props['onChange'] }) {
  const { t } = useTranslation('projects');
  const { fieldName } = useBuilderWords();
  const output = reportOutputColumns(definition);
  return (
    <div className="grid gap-4 sm:grid-cols-3" data-tour="project-report-shape">
      <FormField label={t('reports.builder.groupBy')} hint={t('reports.builder.groupHint')}>
        {(p) => (
          <Select {...p} value={definition.groupBy ?? ''} onChange={(e) => onChange({ ...definition, groupBy: e.target.value || null, sort: null })}>
            <option value="">{t('reports.builder.noGroup')}</option>
            {fields.filter((f) => f.groupable).map((f) => <option key={f.id} value={f.id}>{fieldName(definition.source, f.id)}</option>)}
          </Select>
        )}
      </FormField>
      <FormField label={t('reports.builder.sortBy')}>
        {(p) => (
          <Select {...p} value={definition.sort?.field ?? ''} onChange={(e) => onChange({ ...definition, sort: e.target.value ? { field: e.target.value, dir: definition.sort?.dir ?? 'asc' } : null })}>
            <option value="">{t('reports.builder.noSort')}</option>
            {output.map((c) => <option key={c} value={c}>{fieldName(definition.source, c)}</option>)}
          </Select>
        )}
      </FormField>
      <FormField label={t('reports.builder.sortDir')}>
        {(p) => (
          <Select {...p} disabled={!definition.sort} value={definition.sort?.dir ?? 'asc'} onChange={(e) => definition.sort && onChange({ ...definition, sort: { ...definition.sort, dir: e.target.value as 'asc' | 'desc' } })}>
            <option value="asc">{t('reports.builder.asc')}</option>
            <option value="desc">{t('reports.builder.desc')}</option>
          </Select>
        )}
      </FormField>
    </div>
  );
}

/** The design of a custom report: the source, the columns in their order, the filters, the grouping and the sort. Every change is sent up at once, and the result below follows it. */
export function BuilderDesigner({ sources, definition, onChange }: Props) {
  const { t } = useTranslation('projects');
  const fields = sources.find((s) => s.source === definition.source)?.fields ?? [];
  return (
    <div className="flex flex-col gap-5 rounded-[var(--radius-panel)] border border-neutral-200 bg-white p-5" data-tour="project-report-design">
      <FormField label={t('reports.builder.source')}>
        {(p) => (
          <Select {...p} value={definition.source} onChange={(e) => { const next = sources.find((s) => s.source === e.target.value); if (next) onChange(emptyDefinition(next.source, next.fields)); }}>
            {sources.map((s) => <option key={s.source} value={s.source}>{t(`reports.builder.sources.${s.source}`)}</option>)}
          </Select>
        )}
      </FormField>
      <div className="grid gap-5 lg:grid-cols-2">
        <ColumnsBlock fields={fields} definition={definition} onChange={onChange} source={definition.source} />
        <FiltersBlock fields={fields} definition={definition} onChange={onChange} />
      </div>
      <ShapeBlock fields={fields} definition={definition} onChange={onChange} />
    </div>
  );
}
