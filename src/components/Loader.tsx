/// Port of lib/features/studymaterial/presentation/widgets/loader/loader.dart
export function Loader() {
  return (
    <div className="sp-loader">
      {Array.from({ length: 6 }, (_, i) => (
        <div className="sp-loader-row" key={i}>
          <div className="sp-loader-avatar sp-bone" />
          <div className="sp-loader-lines">
            <div className="sp-loader-line-a sp-bone" />
            <div className="sp-loader-line-b sp-bone" />
          </div>
          <div className="sp-loader-dots">
            <MoreVert24 />
          </div>
        </div>
      ))}
    </div>
  );
}

function MoreVert24() {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
    </svg>
  );
}
