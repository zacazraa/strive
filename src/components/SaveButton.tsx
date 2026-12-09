import { toggleSaved, useSaved } from "../saved";

interface Props {
  placeId: string;
  placeName: string;
  /** The address to reopen this place from the shortlist. */
  path: string;
  /** Sits on a photograph in a result card instead of in the page. */
  onPhoto?: boolean;
}

export function SaveButton({ placeId, placeName, path, onPhoto = false }: Props) {
  const saved = useSaved().some((item) => item.id === placeId);
  return (
    <button
      type="button"
      className={`save-button${onPhoto ? " is-on-photo" : ""}`}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${placeName} from saved places` : `Save ${placeName}`}
      onClick={() => toggleSaved(placeId, path)}
    >
      <svg viewBox="0 0 16 20" width="12" height="15" aria-hidden="true">
        <path d="M2 1.5h12v16.5l-6-4.6-6 4.6z" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
      {!onPhoto && (saved ? "Saved" : "Save")}
    </button>
  );
}
