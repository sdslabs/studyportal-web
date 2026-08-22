/// Ports of pinned_section.dart, recent_section.dart, bookmarked_section.dart
/// and downloaded_section.dart — the white section cards on the Home page.
import type { Course, SPFile } from "../types";
import { useStore, type Loadable } from "../store/store";
import { Loader } from "./Loader";
import { MoreInfoButton, RightCaret } from "./MoreInfoButton";
import { CourseCard } from "./Cards";
import { FileTile } from "./FileTile";
import { ErrorOutlineIcon } from "./icons";

function SectionHeader({
  icon,
  title,
  onSeeAll,
}: {
  icon: string;
  title: string;
  onSeeAll?: () => void;
}) {
  return (
    <div className="sp-section-header">
      <img src={icon} alt="" />
      <span>{title}</span>
      {onSeeAll != null && (
        <MoreInfoButton
          info="See all"
          onTap={onSeeAll}
          icon={<RightCaret box={12} />}
        />
      )}
    </div>
  );
}

export function PinnedSection({ onTap }: { onTap: () => void }) {
  const pins = useStore().pins;
  return (
    <div className="sp-box">
      <SectionHeader icon="/svgs/pin_inactive_black.svg" title="Pinned" onSeeAll={onTap} />
      <div style={{ height: 16 }} />
      {(pins.status === "loading" || pins.status === "initial") && (
        <div style={{ height: 160 }}>
          <Loader />
        </div>
      )}
      {pins.status === "failure" && (
        <div className="sp-pin-error">
          <ErrorOutlineIcon size={32} style={{ color: "red" }} />
          <div className="err-title">Unable to load pins</div>
          <div className="err-sub">
            Connect to the internet to see your pinned items.
          </div>
        </div>
      )}
      {pins.status === "loaded" &&
        (pins.data.length === 0 ? (
          <div className="sp-section-empty">
            <span className="big">No pins yet</span>
            <span>Pin courses in Explore to reach them from here.</span>
          </div>
        ) : (
          <div className="sp-pinned-strip">
            {pins.data.map((course: Course) => (
              <CourseCard key={course.id} course={course} pinned={true} />
            ))}
          </div>
        ))}
    </div>
  );
}

interface ListSectionProps {
  state: Loadable<SPFile[]>;
  emptyText: string;
  emptyHint?: string;
  failureTitle: string;
}

/** Shared body of Recent / Bookmarked / Downloaded sections: up to six file
 * tiles (two columns on wide screens), then the header's See-all. */
function FileListBody({
  state,
  emptyText,
  emptyHint,
  failureTitle,
  renderTiles,
}: ListSectionProps & {
  renderTiles: (files: SPFile[]) => React.ReactNode;
}) {
  if (state.status === "loading" || state.status === "initial")
    return (
      <div style={{ height: 200 }}>
        <Loader />
      </div>
    );
  if (state.status === "failure")
    return (
      <div className="sp-pin-error" style={{ marginTop: 0 }}>
        <ErrorOutlineIcon size={32} style={{ color: "red" }} />
        <div className="err-title">{failureTitle}</div>
        <div className="err-sub">{state.message}</div>
      </div>
    );

  const files = state.data.slice(0, Math.min(6, state.data.length));
  if (files.length === 0)
    return (
      <div className="sp-section-empty">
        <span className="big">{emptyText}</span>
        {emptyHint != null && <span>{emptyHint}</span>}
      </div>
    );

  return <div className="sp-file-grid cols-2">{renderTiles(files)}</div>;
}

export function RecentSection({
  state,
  bookmarks,
  onSeeAll,
}: {
  state: Loadable<SPFile[]>;
  bookmarks: Loadable<SPFile[]>;
  onSeeAll: () => void;
}) {
  const ids = new Set(
    bookmarks.status === "loaded" ? bookmarks.data.map((f) => f.id) : [],
  );
  return (
    <div className="sp-box">
      <SectionHeader icon="/svgs/hourglass.svg" title="Recent" onSeeAll={onSeeAll} />
      <div style={{ height: 16 }} />
      <FileListBody
        state={state}
        emptyText="No recent files"
        emptyHint="Files you open will show up here."
        failureTitle="Error loading recent files"
        renderTiles={(files) =>
          files.map((file) => (
            <FileTile
              key={`${file.id}-${file.name}`}
              file={file}
              isBookmarked={ids.has(file.id)}
              showCourse
            />
          ))
        }
      />
    </div>
  );
}

export function BookmarkedSection({
  state,
  onSeeAll,
}: {
  state: Loadable<SPFile[]>;
  onSeeAll: () => void;
}) {
  return (
    <div className="sp-box">
      <SectionHeader icon="/svgs/bookmarked_icon.svg" title="Bookmarked" onSeeAll={onSeeAll} />
      <div style={{ height: 16 }} />
      <FileListBody
        state={state}
        emptyText="No bookmarks yet"
        emptyHint="Use the ⋮ menu on any file to bookmark it."
        failureTitle="Unable to load bookmarks"
        renderTiles={(files) =>
          files.map((file) => (
            <FileTile
              key={`${file.id}-${file.name}`}
              file={file}
              isBookmarked={true}
              showCourse
            />
          ))
        }
      />
    </div>
  );
}

export function DownloadedSection({
  state,
  bookmarks,
  onSeeAll,
}: {
  state: Loadable<SPFile[]>;
  bookmarks: Loadable<SPFile[]>;
  onSeeAll: () => void;
}) {
  const ids = new Set(
    bookmarks.status === "loaded" ? bookmarks.data.map((f) => f.id) : [],
  );
  return (
    <div className="sp-box">
      <SectionHeader icon="/svgs/downloaded_icon.svg" title="Downloaded" onSeeAll={onSeeAll} />
      <div style={{ height: 16 }} />
      <FileListBody
        state={state}
        emptyText="No downloads yet"
        emptyHint="Downloaded files stay available here."
        failureTitle="Error loading downloads"
        renderTiles={(files) =>
          files.map((file) => (
            <FileTile
              key={`${file.id}-${file.name}`}
              file={file}
              isBookmarked={ids.has(file.id)}
              showCourse
            />
          ))
        }
      />
    </div>
  );
}
