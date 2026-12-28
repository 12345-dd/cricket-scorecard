import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { buttonClass } from '../../components/Button.jsx';
import { Modal } from '../../components/Modal.jsx';
import { ShareLink } from '../../components/ShareLink.jsx';
import { OverlayLink } from '../overlay/OverlayLink.jsx';

// The public page of a match. showOpen: also offers to open it.
// overlayPath: the match in the API, for those who may put it on a live stream.
export function ShareDialog({ match, showOpen = true, overlayPath, onClose }) {
  const [isStream, setIsStream] = useState(false);
  const path = `/live/${match.id}`;
  return (
    <Modal title={isStream ? 'Score on your stream' : 'Share the live score'} onClose={isStream ? () => setIsStream(false) : onClose}>
      {!isStream && (
        <>
          <p className="mb-4 text-zinc-600">Anyone with this link can follow the match, ball by ball. They don’t need an account.</p>
          <ShareLink path={path} message={`${match.home.name} v ${match.away.name}, live score`} />
          {showOpen && (
            <a href={path} target="_blank" rel="noreferrer" className={`mt-4 w-full ${buttonClass('secondary')}`}>
              <ExternalLink size={17} aria-hidden="true" />
              Open the live page
            </a>
          )}
        </>
      )}
      {overlayPath && <OverlayLink match={match} path={overlayPath} isOpen={isStream} onOpen={setIsStream} />}
    </Modal>
  );
}
