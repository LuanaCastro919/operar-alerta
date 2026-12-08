import { Modal, Input, Select, Textarea, useForm, useToast } from '../lib/ui';

export type FieldDef = { name: string; label: string; type?: 'text' | 'textarea' | 'select' | 'date' | 'number' | 'email' | 'password'; options?: any[]; placeholder?: string; numeric?: boolean; hint?: string; half?: boolean; disabled?: boolean };
export function FormModal({ title, fields, initial, onSave, onClose, wide, extra, saveLabel = 'Salvar' }: { title: string; fields: FieldDef[]; initial: any; onSave: (f: any) => Promise<any>; onClose: () => void; wide?: boolean; extra?: (f: any, set: any) => any; saveLabel?: string }) {
  const { form, set, errors, busy, formError, submit } = useForm(initial); const toast = useToast();
  const go = async () => { const r = await submit(() => onSave(form)); if (r !== undefined) { toast('Salvo com sucesso.'); onClose(); } };
  return (
    <Modal title={title} onClose={onClose} wide={wide} footer={<><button className="btn ghost" onClick={onClose}>Cancelar</button><button className="btn" disabled={busy} onClick={go}>{busy && <span className="spinner" style={{ width: 14, height: 14 }} />} {saveLabel}</button></>}>
      {formError && <div className="alert err" role="alert">{formError}</div>}
      <div className="grid g2" style={{ gap: '0 16px' }}>
        {fields.map((f) => { const wrap = (el: any) => <div key={f.name} style={{ gridColumn: f.half ? undefined : '1 / -1' }}>{el}</div>; const p = { label: f.label, name: f.name, form, set, errors, hint: f.hint, disabled: f.disabled };
          if (f.type === 'textarea') return wrap(<Textarea {...p} placeholder={f.placeholder} />);
          if (f.type === 'select') return wrap(<Select {...p} options={f.options || []} placeholder={f.placeholder ?? 'Selecione…'} numeric={f.numeric} />);
          return wrap(<Input {...p} type={f.type === 'number' ? 'number' : f.type || 'text'} placeholder={f.placeholder} />); })}
      </div>
      {extra?.(form, set)}
    </Modal>
  );
}
