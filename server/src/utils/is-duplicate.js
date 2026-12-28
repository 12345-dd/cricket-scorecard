// True when a write broke the unique index that covers this field.
// Saving many at once reports only the index's name, inside the message.
export const isDuplicate = (error, field) =>
  error.code === 11000 && (Boolean(error.keyPattern?.[field]) || new RegExp(`index: \\S*${field}_`).test(error.message));
