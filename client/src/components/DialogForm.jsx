import { Button } from './Button.jsx';
import { Modal } from './Modal.jsx';
import { FormError } from './PageState.jsx';

// form: from useForm.
export function DialogForm({ title, size, form, submitLabel, onClose, children }) {
  return (
    <Modal title={title} size={size} onClose={onClose}>
      <form noValidate onSubmit={form.submit} className={`flex flex-col ${size ? 'min-h-0 gap-2.5 sm:gap-3.5' : 'gap-4'}`}>
        {children}
        <FormError>{form.formError}</FormError>
        <Button type="submit" disabled={form.busy} className="shrink-0">
          {form.busy ? 'Saving…' : submitLabel}
        </Button>
      </form>
    </Modal>
  );
}
