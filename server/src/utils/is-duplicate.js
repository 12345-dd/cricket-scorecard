// True when a write broke the unique index that covers this field.
export const isDuplicate = (error, field) =>
  error.code === 11000 && Boolean(error.keyPattern?.[field]);
