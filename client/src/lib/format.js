const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' });

// startsOn is a plain calendar date such as "2027-01-10".
export const formatDate = (date) => dateFormat.format(new Date(`${date}T00:00:00Z`));

export const placeAndDate = ({ venue, startsOn }) =>
  [venue, startsOn && `Starts ${formatDate(startsOn)}`].filter(Boolean).join(', ');
