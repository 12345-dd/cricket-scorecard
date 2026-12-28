import { ExternalLink } from 'lucide-react';
import { buttonClass } from '../../components/Button.jsx';
import { Modal } from '../../components/Modal.jsx';
import { ShareLink } from '../../components/ShareLink.jsx';

// The public page of a match. showOpen: also offers to open it.
export function ShareDialog({ match, showOpen = true, onClose }) {
  const path = `/live/${match.id}`;
  return (
    <Modal title="Share the live score" onClose={onClose}>
      <p className="mb-4 text-zinc-600">Anyone with this link can follow the match, ball by ball. They don’t need an account.</p>
      <ShareLink path={path} message={`${match.home.name} v ${match.away.name}, live score`} />
      {showOpen && (
        <a href={path} target="_blank" rel="noreferrer" className={`mt-4 w-full ${buttonClass('secondary')}`}>
          <ExternalLink size={17} aria-hidden="true" />
          Open the live page
        </a>
      )}
    </Modal>
  );
}
