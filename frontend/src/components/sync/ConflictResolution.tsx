import type { Entry } from 'shared';
import './ConflictResolution.css';

interface ConflictResolutionProps {
  localEntry: Entry;
  remoteEntry: Entry;
  onResolve: (choice: 'local' | 'remote' | 'merge') => void;
}

export function ConflictResolution({ localEntry, remoteEntry, onResolve }: ConflictResolutionProps) {
  const getPreview = (content: string) => {
    const text = content.replace(/<[^>]*>/g, '');
    return text.substring(0, 200) + (text.length > 200 ? '...' : '');
  };

  return (
    <div className="conflict-resolution-modal" role="dialog" aria-labelledby="conflict-title">
      <div className="conflict-content">
        <h2 id="conflict-title">Conflict Detected</h2>
        <p>This entry was modified both locally and remotely. Choose how to resolve:</p>

        <div className="conflict-options">
          <div className="conflict-option">
            <h3>Local Version</h3>
            <p className="timestamp">Updated: {new Date(localEntry.updatedAt).toLocaleString()}</p>
            <div className="preview">{getPreview(localEntry.content)}</div>
            <button onClick={() => onResolve('local')} className="resolve-button">
              Use Local
            </button>
          </div>

          <div className="conflict-option">
            <h3>Remote Version</h3>
            <p className="timestamp">Updated: {new Date(remoteEntry.updatedAt).toLocaleString()}</p>
            <div className="preview">{getPreview(remoteEntry.content)}</div>
            <button onClick={() => onResolve('remote')} className="resolve-button">
              Use Remote
            </button>
          </div>

          <div className="conflict-option">
            <h3>Merge</h3>
            <p>Combine both versions</p>
            <button onClick={() => onResolve('merge')} className="resolve-button">
              Merge
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
