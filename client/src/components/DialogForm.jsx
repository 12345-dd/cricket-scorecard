import { Button } from './Button.jsx';
import { Modal } from './Modal.jsx';
import { FormError } from './PageState.jsx';

// form: from useForm.
export function DialogForm({ title, form, submitLabel, onClose, children }) {
  return (
    <Modal title={title} onClose={onClose}>
      <form noValidate onSubmit={form.submit} className="flex flex-col gap-4">
        {children}
        <FormError>{form.formError}</FormError>
        <Button type="submit" disabled={form.busy}>
          {form.busy ? 'Saving…' : submitLabel}
        </Button>
      </form>
    </Modal>
  );
}
