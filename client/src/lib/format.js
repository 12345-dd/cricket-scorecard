const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'UTC' });

// startsOn is a plain calendar date such as "2027-01-10".
export const formatDate = (date) => dateFormat.format(new Date(`${date}T00:00:00Z`));

export const placeAndDate = ({ venue, startsOn }) =>
  [venue, startsOn && `Starts ${formatDate(startsOn)}`].filter(Boolean).join(', ');

const todayFormat = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
export const formatToday = () => todayFormat.format(new Date());

export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

const monthFormat = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' });
export const dayAndMonth = (date) => ({
  day: Number(date.slice(8)),
  month: monthFormat.format(new Date(`${date}T00:00:00Z`)),
});
