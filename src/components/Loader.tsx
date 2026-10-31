/**
 * Page-Accurate Skeleton Loaders
 * Each skeleton matches the exact layout, geometry, and component structure of
 * the page or section it is loading, eliminating layout shifts and providing
 * seamless loading transitions.
 */

// ---------------------------------------------------------------------------
// 1. Primitive Skeleton Cards & Tiles
// ---------------------------------------------------------------------------

export function CourseCardSkeleton() {
  return (
    <div className="sp-course-card sp-skeleton-course-card" aria-hidden="true">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", width: "100%", padding: "10px 12px", boxSizing: "border-box" }}>
        <div className="sp-bone" style={{ width: 54, height: 20, borderRadius: 10 }} />
        <div className="sp-bone" style={{ width: 18, height: 18, borderRadius: "50%" }} />
      </div>
      <div style={{ flex: 1 }} />
      <div className="titles" style={{ padding: "0 12px 14px", width: "100%", boxSizing: "border-box" }}>
        <div className="sp-bone" style={{ width: "65%", height: 15, marginBottom: 8, borderRadius: 4 }} />
        <div className="sp-bone" style={{ width: "85%", height: 12, borderRadius: 4 }} />
      </div>
    </div>
  );
}

export function DepartmentCardSkeleton() {
  return (
    <div className="sp-course-card sp-branch-card sp-skeleton-course-card" aria-hidden="true">
      <div style={{ flex: 1 }} />
      <div className="titles" style={{ padding: "16px 14px", width: "100%", boxSizing: "border-box" }}>
        <div className="sp-bone" style={{ width: 52, height: 20, marginBottom: 8, borderRadius: 4 }} />
        <div className="sp-bone" style={{ width: "80%", height: 14, borderRadius: 4 }} />
      </div>
    </div>
  );
}

export function ProjectCardSkeleton() {
  return (
    <div className="sp-course-card sp-project-card sp-skeleton-course-card" aria-hidden="true">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", width: "100%", padding: "10px 12px", boxSizing: "border-box" }}>
        <div className="sp-bone" style={{ width: 24, height: 22, borderRadius: 6 }} />
        <div className="sp-bone" style={{ width: 14, height: 14, borderRadius: "50%" }} />
      </div>
      <div style={{ flex: 1 }} />
      <div className="titles" style={{ padding: "0 12px 14px", width: "100%", boxSizing: "border-box" }}>
        <div className="sp-bone" style={{ width: "70%", height: 15, marginBottom: 8, borderRadius: 4 }} />
        <div className="sp-bone" style={{ width: "50%", height: 12, borderRadius: 4 }} />
      </div>
    </div>
  );
}

export function FileTileSkeleton() {
  return (
    <div className="sp-file-tile sp-skeleton-file-tile" aria-hidden="true">
      <div className="sp-file-type-icon sp-bone" style={{ background: "transparent" }} />
      <div className="file-meta">
        <div className="sp-bone" style={{ width: "68%", height: 14, marginBottom: 6, borderRadius: 4 }} />
        <div className="file-sub-row">
          <div className="sp-bone" style={{ width: "32%", height: 11, borderRadius: 3 }} />
        </div>
      </div>
      <div className="sp-file-actions">
        <div className="sp-bone" style={{ width: 24, height: 20, borderRadius: 4 }} />
      </div>
    </div>
  );
}

export function ActivityCardSkeleton() {
  return (
    <div className="sp-activity-card sp-skeleton-activity-card" aria-hidden="true">
      <div className="sp-bone" style={{ width: 44, height: 44, borderRadius: 6, flexShrink: 0 }} />
      <div className="texts" style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
        <div className="sp-bone" style={{ width: "35%", height: 15, borderRadius: 4 }} />
        <div className="sp-bone" style={{ width: "60%", height: 12, borderRadius: 4 }} />
      </div>
      <div className="sp-activity-right" style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8, flexShrink: 0 }}>
        <div className="sp-bone" style={{ width: 72, height: 22, borderRadius: 12 }} />
        <div className="sp-bone" style={{ width: 90, height: 11, borderRadius: 4 }} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Section Skeletons (Home Dashboard)
// ---------------------------------------------------------------------------

export function PinnedGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="sp-pinned-grid sp-pinned-strip" role="status" aria-label="Loading pinned courses">
      {Array.from({ length: count }, (_, i) => (
        <CourseCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function FileSectionSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="sp-file-section-body sp-file-grid cols-2" role="status" aria-label="Loading files">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="sp-file-item-wrap">
          <FileTileSkeleton />
        </div>
      ))}
    </div>
  );
}

export function ProjectsHomeSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="sp-projects-home-grid" role="status" aria-label="Loading projects">
      {Array.from({ length: count }, (_, i) => (
        <ProjectCardSkeleton key={i} />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Full-Page Skeletons
// ---------------------------------------------------------------------------

export function ExplorePageSkeleton() {
  return (
    <div className="sp-page" role="status" aria-label="Loading departments">
      <div className="sp-search-field">
        <span className="prefix">
          <div className="sp-bone" style={{ width: 18, height: 18, borderRadius: 4 }} />
        </span>
        <div className="sp-bone" style={{ width: "40%", height: 18, borderRadius: 4, margin: "auto 0" }} />
      </div>

      <div className="sp-segmented sp-explore-sem-segmented" style={{ height: 38, padding: 3, maxWidth: 360, marginBottom: 20 }}>
        <div className="sp-bone" style={{ width: "100%", height: "100%", borderRadius: 8 }} />
      </div>

      <div className="sp-dept-grid">
        {Array.from({ length: 8 }, (_, i) => (
          <DepartmentCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

export function CourseListPageSkeleton({ branchName }: { branchName?: string }) {
  return (
    <div className="sp-page" role="status" aria-label="Loading courses">
      <div className="sp-pagehead-bar">
        <div className="sp-back-btn sp-bone" style={{ width: 36, height: 36, borderRadius: 8 }} />
        <div className="sp-pagehead-content">
          <div className="sp-bone" style={{ width: branchName ? 200 : 160, height: 28, borderRadius: 6 }} />
        </div>
      </div>

      <div className="sp-search-field">
        <span className="prefix">
          <div className="sp-bone" style={{ width: 18, height: 18, borderRadius: 4 }} />
        </span>
        <div className="sp-bone" style={{ width: "35%", height: 18, borderRadius: 4, margin: "auto 0" }} />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <section className="sp-semester-block">
          <div className="sp-section-header">
            <div className="sp-bone" style={{ width: 110, height: 20, borderRadius: 4 }} />
          </div>
          <div className="sp-course-grid">
            {Array.from({ length: 4 }, (_, i) => (
              <CourseCardSkeleton key={i} />
            ))}
          </div>
        </section>
        <section className="sp-semester-block">
          <div className="sp-section-header">
            <div className="sp-bone" style={{ width: 110, height: 20, borderRadius: 4 }} />
          </div>
          <div className="sp-course-grid">
            {Array.from({ length: 4 }, (_, i) => (
              <CourseCardSkeleton key={i} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export function FilesListPageSkeleton({ courseCode }: { courseCode?: string }) {
  return (
    <div className="sp-page" role="status" aria-label="Loading files">
      <div className="sp-pagehead-bar">
        <div className="sp-back-btn sp-bone" style={{ width: 36, height: 36, borderRadius: 8 }} />
        <div className="sp-pagehead-content">
          <div className="sp-bone" style={{ width: courseCode ? 100 : 140, height: 28, borderRadius: 6 }} />
        </div>
      </div>

      <div className="sp-search-field">
        <span className="prefix">
          <div className="sp-bone" style={{ width: 18, height: 18, borderRadius: 4 }} />
        </span>
        <div className="sp-bone" style={{ width: "40%", height: 18, borderRadius: 4, margin: "auto 0" }} />
      </div>

      <div className="sp-filter-tabs-bar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 14 }}>
        <div className="sp-filter-tabs-scroll" style={{ display: "flex", gap: 8 }}>
          <div className="sp-bone" style={{ width: 44, height: 32, borderRadius: 20 }} />
          <div className="sp-bone" style={{ width: 62, height: 32, borderRadius: 20 }} />
          <div className="sp-bone" style={{ width: 56, height: 32, borderRadius: 20 }} />
          <div className="sp-bone" style={{ width: 60, height: 32, borderRadius: 20 }} />
          <div className="sp-bone" style={{ width: 60, height: 32, borderRadius: 20 }} />
        </div>
        <div className="sp-bone" style={{ width: 100, height: 36, borderRadius: 8, flexShrink: 0 }} />
      </div>

      <div className="sp-file-scroll-section" style={{ minHeight: 250 }}>
        <div className="sp-file-grid cols-2">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="sp-file-item-wrap">
              <FileTileSkeleton />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SeeAllFilesSkeleton({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="sp-page" role="status" aria-label={`Loading ${title}`}>
      <div className="sp-pagehead-bar">
        <div className="sp-back-btn sp-bone" style={{ width: 36, height: 36, borderRadius: 8 }} />
        <div className="sp-pagehead-content">
          {subtitle && <span className="sp-pagehead-subtitle">{subtitle}</span>}
          <h1 className="sp-page-title">{title}</h1>
        </div>
      </div>

      <div className="sp-search-field">
        <span className="prefix">
          <div className="sp-bone" style={{ width: 18, height: 18, borderRadius: 4 }} />
        </span>
        <div className="sp-bone" style={{ width: "35%", height: 18, borderRadius: 4, margin: "auto 0" }} />
      </div>

      <div className="sp-filter-tabs-bar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 14 }}>
        <div className="sp-filter-tabs-scroll" style={{ display: "flex", gap: 8 }}>
          <div className="sp-bone" style={{ width: 44, height: 32, borderRadius: 20 }} />
          <div className="sp-bone" style={{ width: 62, height: 32, borderRadius: 20 }} />
          <div className="sp-bone" style={{ width: 56, height: 32, borderRadius: 20 }} />
          <div className="sp-bone" style={{ width: 60, height: 32, borderRadius: 20 }} />
          <div className="sp-bone" style={{ width: 60, height: 32, borderRadius: 20 }} />
        </div>
        <div className="sp-bone" style={{ width: 100, height: 36, borderRadius: 8, flexShrink: 0 }} />
      </div>

      <div className="sp-file-scroll-section" style={{ minHeight: 250 }}>
        <div className="sp-file-grid cols-2">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="sp-file-item-wrap">
              <FileTileSkeleton />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SeeAllPinnedSkeleton() {
  return (
    <div className="sp-page" role="status" aria-label="Loading pinned courses">
      <div className="sp-pagehead-bar">
        <div className="sp-back-btn sp-bone" style={{ width: 36, height: 36, borderRadius: 8 }} />
        <div className="sp-pagehead-content">
          <span className="sp-pagehead-subtitle">Pinned</span>
          <h1 className="sp-page-title">Pinned courses</h1>
        </div>
      </div>

      <div className="sp-pinned-grid" style={{ marginTop: 16 }}>
        {Array.from({ length: 8 }, (_, i) => (
          <CourseCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

export function ActivityPageSkeleton() {
  return (
    <div className="sp-page" role="status" aria-label="Loading activity">
      <div className="sp-pagehead-bar sp-hide-back-on-web">
        <div className="sp-pagehead-content">
          <h1 className="sp-page-title">Activity</h1>
        </div>
      </div>

      <div className="sp-activity-controls">
        <div className="sp-segmented sp-activity-scope-segmented" style={{ width: 200, height: 36, padding: 3, boxSizing: "border-box" }}>
          <div className="sp-bone" style={{ width: "100%", height: "100%", borderRadius: 6 }} />
        </div>
        <div className="sp-segmented" style={{ width: 300, height: 36, padding: 3, boxSizing: "border-box" }}>
          <div className="sp-bone" style={{ width: "100%", height: "100%", borderRadius: 6 }} />
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {Array.from({ length: 5 }, (_, i) => (
          <ActivityCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

export function ProjectsListPageSkeleton() {
  return (
    <div className="sp-page" role="status" aria-label="Loading projects">
      <div className="sp-pagehead-bar">
        <div className="sp-pagehead-content">
          <h1 className="sp-page-title">Projects</h1>
          <div className="sp-page-subtitle">Create and organize custom collections of files for your exams or subjects.</div>
        </div>
      </div>

      <div className="sp-projects-grid">
        <div className="sp-course-card sp-new-project-card" style={{ pointerEvents: "none" }}>
          <div className="sp-new-project-icon-wrap">
            <div className="sp-bone" style={{ width: 28, height: 28, borderRadius: 6 }} />
          </div>
          <div className="sp-bone" style={{ width: 110, height: 15, borderRadius: 4, marginTop: 12 }} />
        </div>
        {Array.from({ length: 5 }, (_, i) => (
          <ProjectCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

export function ProjectDetailPageSkeleton() {
  return (
    <div className="sp-page sp-project-detail-page" role="status" aria-label="Loading project">
      {/* Elevated Project Hero Card */}
      <div className="sp-project-hero-card">
        <div className="sp-bone" style={{ width: 110, height: 14, borderRadius: 4, marginBottom: 14 }} />
        <div className="sp-project-hero-top">
          <div className="sp-project-hero-titles">
            <div className="sp-bone" style={{ width: "50%", height: 26, borderRadius: 6, marginBottom: 10 }} />
            <div className="sp-bone" style={{ width: "75%", height: 14, borderRadius: 4, marginBottom: 14 }} />
            <div className="sp-project-badges-row">
              <div className="sp-bone" style={{ width: 70, height: 24, borderRadius: 12 }} />
              <div className="sp-bone" style={{ width: 60, height: 24, borderRadius: 12 }} />
            </div>
          </div>
          <div className="sp-project-hero-actions">
            <div className="sp-bone" style={{ width: 84, height: 34, borderRadius: 8 }} />
            <div className="sp-bone" style={{ width: 84, height: 34, borderRadius: 8 }} />
          </div>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="sp-project-files-container">
        <div className="sp-search-field">
          <span className="prefix">
            <div className="sp-bone" style={{ width: 18, height: 18, borderRadius: 4 }} />
          </span>
          <div className="sp-bone" style={{ width: "35%", height: 18, borderRadius: 4, margin: "auto 0" }} />
        </div>

        <div className="sp-filter-tabs-bar sp-project-filter-bar">
          <div className="sp-filter-tabs-scroll">
            <div className="sp-bone" style={{ width: 44, height: 32, borderRadius: 20 }} />
            <div className="sp-bone" style={{ width: 62, height: 32, borderRadius: 20 }} />
            <div className="sp-bone" style={{ width: 56, height: 32, borderRadius: 20 }} />
            <div className="sp-bone" style={{ width: 60, height: 32, borderRadius: 20 }} />
          </div>
          <div className="sp-bone" style={{ width: 120, height: 36, borderRadius: 8 }} />
        </div>

        <div className="sp-file-scroll-section" style={{ minHeight: 250 }}>
          <div className="sp-file-grid cols-2">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="sp-file-item-wrap">
                <FileTileSkeleton />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SharedProjectPageSkeleton() {
  return (
    <div className="sp-page sp-shared-project-page" role="status" aria-label="Loading shared project">
      <div className="sp-shared-banner">
        <div className="sp-bone sp-shared-banner-icon" style={{ borderRadius: 12 }} />
        <div className="sp-shared-banner-info">
          <div className="sp-bone" style={{ width: 140, height: 18, borderRadius: 6, marginBottom: 10 }} />
          <div className="sp-bone" style={{ width: "55%", height: 24, borderRadius: 6, marginBottom: 8 }} />
          <div className="sp-bone" style={{ width: "70%", height: 14, borderRadius: 4, marginBottom: 12 }} />
          <div className="sp-bone" style={{ width: 180, height: 12, borderRadius: 4 }} />
        </div>
      </div>

      <div className="sp-file-scroll-section" style={{ minHeight: 250 }}>
        <div className="sp-file-grid cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="sp-file-item-wrap">
              <FileTileSkeleton />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ProfilePageSkeleton() {
  return (
    <div className="sp-profile-page" role="status" aria-label="Loading profile">
      <div className="sp-profile-banner">
        <img
          src="/svgs/profile_background.svg"
          alt=""
          className="sp-profile-bg-svg"
        />
        <div className="sp-profile-banner-inner">
          <div className="sp-profile-circle-avatar" style={{ border: "none" }}>
            <div className="sp-bone" style={{ width: "100%", height: "100%", borderRadius: "50%" }} />
          </div>
          <div className="sp-profile-details">
            <div className="sp-bone" style={{ width: 160, height: 22, borderRadius: 4, marginBottom: 8 }} />
            <div className="sp-bone" style={{ width: 220, height: 14, borderRadius: 4 }} />
          </div>
        </div>
      </div>
      <div className="sp-profile-container">
        <div className="sp-profile-actions-wrapper">
          <div className="sp-action-buttons">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="sp-profile-btn-row"
                style={{ pointerEvents: "none" }}
              >
                <div className="sp-bone" style={{ width: 32, height: 32, borderRadius: "50%", flexShrink: 0 }} />
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
                  <div className="sp-bone" style={{ width: "40%", height: 16, borderRadius: 4 }} />
                  <div className="sp-bone" style={{ width: "65%", height: 12, borderRadius: 4 }} />
                </div>
              </div>
            ))}
          </div>
          <div className="sp-profile-sdslabs-footer" style={{ opacity: 0.5 }}>
            <img src="/svgs/sdslabs.svg" alt="Made with ❤️ by SDSLabs" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function FormPageSkeleton({ title }: { title: string }) {
  return (
    <div className="sp-page" role="status" aria-label={`Loading ${title}`}>
      <div className="sp-pagehead-bar">
        <div className="sp-pagehead-content">
          <h1 className="sp-page-title">{title}</h1>
        </div>
      </div>
      <div style={{ maxWidth: 640, marginTop: 16 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div>
            <div className="sp-bone" style={{ width: 130, height: 14, marginBottom: 8, borderRadius: 4 }} />
            <div className="sp-bone" style={{ width: "100%", height: 44, borderRadius: 8 }} />
          </div>
          <div>
            <div className="sp-bone" style={{ width: 110, height: 14, marginBottom: 8, borderRadius: 4 }} />
            <div className="sp-bone" style={{ width: "100%", height: 44, borderRadius: 8 }} />
          </div>
          <div>
            <div className="sp-bone" style={{ width: 120, height: 14, marginBottom: 8, borderRadius: 4 }} />
            <div style={{ display: "flex", gap: 8 }}>
              <div className="sp-bone" style={{ width: 68, height: 32, borderRadius: 20 }} />
              <div className="sp-bone" style={{ width: 68, height: 32, borderRadius: 20 }} />
              <div className="sp-bone" style={{ width: 68, height: 32, borderRadius: 20 }} />
              <div className="sp-bone" style={{ width: 68, height: 32, borderRadius: 20 }} />
            </div>
          </div>
          <div>
            <div className="sp-bone" style={{ width: 100, height: 14, marginBottom: 8, borderRadius: 4 }} />
            <div className="sp-bone" style={{ width: "100%", height: 70, borderRadius: 8 }} />
          </div>
          <div className="sp-bone" style={{ width: 140, height: 42, borderRadius: 8, alignSelf: "flex-end" }} />
        </div>
      </div>
    </div>
  );
}

export function HomePageSkeleton() {
  return (
    <div className="sp-page" role="status" aria-label="Loading StudyPortal">
      <div className="sp-greeting-strip" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <div className="sp-bone" style={{ width: 180, height: 28, borderRadius: 6, marginBottom: 8 }} />
          <div className="sp-bone" style={{ width: 260, height: 16, borderRadius: 4 }} />
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <div className="sp-bone" style={{ width: 110, height: 38, borderRadius: 20 }} />
          <div className="sp-bone" style={{ width: 110, height: 38, borderRadius: 20 }} />
        </div>
      </div>

      <div className="sp-home-section" style={{ marginBottom: 24 }}>
        <div className="sp-section-head" style={{ marginBottom: 12 }}>
          <div className="sp-bone" style={{ width: 120, height: 20, borderRadius: 4 }} />
          <div className="sp-bone" style={{ width: 60, height: 16, borderRadius: 4 }} />
        </div>
        <PinnedGridSkeleton />
      </div>

      <div className="sp-home-section">
        <div className="sp-section-head" style={{ marginBottom: 12 }}>
          <div className="sp-bone" style={{ width: 140, height: 20, borderRadius: 4 }} />
          <div className="sp-bone" style={{ width: 60, height: 16, borderRadius: 4 }} />
        </div>
        <FileSectionSkeleton />
      </div>
    </div>
  );
}

export function AuthPageSkeleton() {
  return (
    <div className="sp-auth-page" role="status" aria-label="Signing in">
      <div className="sp-auth-brand">
        <div className="row">
          <img src="/brand/studyportal-white.svg" alt="" />
          <div className="sp-auth-brand-text">
            <span>StudyPortal</span>
          </div>
        </div>
        <h1>All your course material, in one place.</h1>
      </div>
      <div className="sp-auth-panel">
        <div className="sp-auth-column">
          <img className="sp-auth-logo" src="/brand/studyportal.svg" alt="StudyPortal" />
          <div className="sp-bone" style={{ width: 220, height: 26, borderRadius: 6, margin: "20px auto 8px" }} />
          <div className="sp-bone" style={{ width: 140, height: 14, borderRadius: 4, margin: "0 auto 24px" }} />
          <div className="sp-bone" style={{ width: 240, height: 46, borderRadius: 24, margin: "0 auto 16px" }} />
          <div className="sp-bone" style={{ width: 180, height: 12, borderRadius: 4, margin: "0 auto" }} />
        </div>
        <div className="sp-auth-footer">
          <div className="sp-bone" style={{ width: 160, height: 28, borderRadius: 20 }} />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 4. General fallback loader
// ---------------------------------------------------------------------------

export function Loader({
  count = 6,
  variant = "grid",
}: {
  count?: number;
  variant?: "grid" | "list";
}) {
  return (
    <div className="sp-web-loader" role="status" aria-label="Loading content">
      <div className="sp-web-loader-header">
        <div className="sp-web-loader-chip sp-bone" style={{ width: 90 }} />
        <div className="sp-web-loader-chip sp-bone" style={{ width: 75 }} />
        <div className="sp-web-loader-chip sp-bone" style={{ width: 110 }} />
        <div className="sp-web-loader-spacer" />
        <div className="sp-web-loader-search sp-bone" />
      </div>

      <div className={`sp-web-loader-${variant}`}>
        {Array.from({ length: count }, (_, i) => (
          <div className="sp-web-skeleton-card" key={i}>
            <div className="sp-web-skeleton-card-top">
              <div className="sp-web-skeleton-icon sp-bone" />
              <div className="sp-web-skeleton-head">
                <div
                  className="sp-web-skeleton-title sp-bone"
                  style={{ width: `${65 + ((i * 17) % 30)}%` }}
                />
                <div className="sp-web-skeleton-sub sp-bone" />
              </div>
            </div>
            <div className="sp-web-skeleton-body">
              <div
                className="sp-web-skeleton-line sp-bone"
                style={{ width: `${80 + ((i * 13) % 18)}%` }}
              />
              <div
                className="sp-web-skeleton-line sp-bone"
                style={{ width: `${50 + ((i * 23) % 35)}%` }}
              />
            </div>
            <div className="sp-web-skeleton-footer">
              <div className="sp-web-skeleton-tag sp-bone" />
              <div className="sp-web-skeleton-tag sp-bone" style={{ width: 45 }} />
              <div className="sp-web-skeleton-spacer" />
              <div className="sp-web-skeleton-btn sp-bone" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
