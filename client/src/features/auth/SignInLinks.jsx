import { Link, useLocation } from 'react-router';
import { buttonClass } from '../../components/Button.jsx';

// Both bring the visitor back to this page.
export function SignInLinks() {
  const { pathname } = useLocation();
  return (
    <div className="mt-5 flex flex-wrap gap-2">
      <Link to="/signup" state={{ from: pathname }} className={buttonClass()}>
        Create an account
      </Link>
      <Link to="/login" state={{ from: pathname }} className={buttonClass('secondary')}>
        Log in
      </Link>
    </div>
  );
}
