import { useEffect, useState } from "react";
import { CourseCard, SP_CARD_COLORS } from "./Cards";
import { FileTile } from "./FileTile";
import { ProjectCard } from "./ProjectCard";
import type { Course, SPFile, SPProject } from "../types";

const courses: Course[] = [
  { id: "preview-mac-101", courseCode: "MAC-101", courseName: "Computer Programming", semester: 1, component: "PCC" },
  { id: "preview-mac-102", courseCode: "MAC-102", courseName: "Discrete Mathematics", semester: 1, component: "PCC" },
  { id: "preview-mac-399", courseCode: "MAC-399", courseName: "Community Outreach", semester: 6, component: "PCC" },
];
const files: SPFile[] = [
  { id: "preview-notes", name: "Lecture 01 - Introduction.pdf", courseCode: "MAC-101", s3Url: "", status: "approved", description: "", type: "notes", year: 2026, requestId: null, likesCount: 12 },
  { id: "preview-paper", name: "End Term Question Paper.pdf", courseCode: "MAC-102", s3Url: "", status: "approved", description: "", type: "pyq", year: 2025, requestId: null, likesCount: 8 },
];
const projects: SPProject[] = [
  { id: "preview-revision", name: "End sem prep", description: "Everything for revision", isPublic: false, fileCount: 8 },
  { id: "preview-shared", name: "Study group", description: "A shared collection of notes", isPublic: true, fileCount: 12 },
  { id: "preview-practice", name: "Practice papers", description: "A little practice, every day", isPublic: false, fileCount: 6 },
];
const features = [
  { label: "Courses", title: "Your courses, together.", detail: "A little more organised." },
  { label: "Projects", title: "Make room for a project.", detail: "Keep related material together." },
  { label: "Bookmarks", title: "Save what matters.", detail: "Keep your next read close." },
];

function FilePreview({ bookmarked = false, title }: { bookmarked?: boolean; title?: string }) {
  return (
    <div className="sp-landing-materials" {...{ inert: "" }}>
      {title && <span className="sp-landing-file-section-title">{title}</span>}
      {files.map((file, index) => <FileTile key={file.id} file={file} isBookmarked={bookmarked || index === 0} showCourse />)}
    </div>
  );
}

export function AuthFeatureShowcase() {
  const [active, setActive] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(() => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches));
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const motionChanged = () => setReducedMotion(Boolean(media?.matches));
    const visibilityChanged = () => setHidden(document.hidden);
    media?.addEventListener("change", motionChanged);
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => {
      media?.removeEventListener("change", motionChanged);
      document.removeEventListener("visibilitychange", visibilityChanged);
    };
  }, []);

  useEffect(() => {
    if (reducedMotion || hovered || focused || hidden) return;
    const timer = window.setInterval(() => setActive(index => (index + 1) % features.length), 6500);
    return () => window.clearInterval(timer);
  }, [reducedMotion, hovered, focused, hidden, active]);

  const feature = features[active];
  return (
    <section className="sp-landing-preview" aria-label="StudyPortal features" aria-roledescription="carousel"
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false); }}>
      <div className="sp-landing-preview-heading">
        <span>{feature.title}</span><span>{feature.detail}</span>
      </div>
      <div className="sp-landing-feature-stage" key={active} role="group" aria-roledescription="slide" aria-label={`${active + 1} of ${features.length}: ${feature.label}`}>
        {active === 0 && <>
          <div className="sp-landing-courses" {...{ inert: "" }}>
            {courses.map((course, index) => <CourseCard key={course.id} course={course} pinned={false} branchColor={SP_CARD_COLORS[[0, 2, 3][index]]} preview />)}
          </div>
          <FilePreview />
        </>}
        {active === 1 && <>
          <div className="sp-landing-courses" {...{ inert: "" }}>
            {projects.map((project, index) => <ProjectCard key={project.id} project={project} colorIndex={index} onClick={() => {}} />)}
          </div>
          <FilePreview title="In this project" />
        </>}
        {active === 2 && <>
          <FilePreview title="Bookmarked" bookmarked />
          <FilePreview title="Recently opened" />
        </>}
      </div>
      <div className="sp-landing-feature-controls" aria-label="Feature showcase controls">
        <button type="button" className="sp-landing-feature-arrow" aria-label="Previous feature" onClick={() => setActive(index => (index + features.length - 1) % features.length)}>
          <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m12 5-5 5 5 5" /></svg>
        </button>
        {features.map((item, index) => <button key={item.label} type="button" className="sp-landing-feature-dot" aria-label={item.label} aria-pressed={index === active} onClick={() => setActive(index)}><span /></button>)}
        <button type="button" className="sp-landing-feature-arrow" aria-label="Next feature" onClick={() => setActive(index => (index + 1) % features.length)}>
          <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m8 5 5 5-5 5" /></svg>
        </button>
      </div>
    </section>
  );
}
