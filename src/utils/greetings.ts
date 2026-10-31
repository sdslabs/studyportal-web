import { useEffect, useRef, useState } from "react";

const common = [
  "What are we studying today, {name}?", "What’s on your study list, {name}?",
  "Where shall we start, {name}?", "A new topic or a quick revision, {name}?",
  "What would you like to learn, {name}?", "Find a topic to explore, {name}.",
  "Ready to explore, {name}?", "Let’s get started, {name}.",
  "A little learning today, {name}?", "What brings you here today, {name}?",
];
const returningOnly = [
  "Welcome back, {name}.", "Good to see you, {name}.", "Hello again, {name}.",
  "What’s next, {name}?", "Picking up where you left off, {name}?",
];
const readingOnly = [
  "Back for another chapter, {name}?", "Ready to continue reading, {name}?",
  "Another page, another idea, {name}.",
];
const timeBased = {
  morning: ["Good morning, {name}.", "Morning, {name}.", "An early start, {name}.", "What’s first today, {name}?", "A fresh start, {name}."],
  afternoon: ["Good afternoon, {name}.", "Afternoon, {name}.", "How’s the day going, {name}?", "A little afternoon reading, {name}?", "An afternoon of ideas, {name}."],
  evening: ["Good evening, {name}.", "Evening, {name}.", "A little evening reading, {name}?", "What’s on your mind this evening, {name}?", "An evening with something new, {name}."],
  night: ["Up late, {name}?", "A little late-night reading, {name}?", "Keeping it quiet tonight, {name}?", "Learning after hours, {name}?", "A quiet moment to study, {name}."],
};
export function greetingPool(hour: number, returning: boolean, hasReadingHistory: boolean): string[] {
  const period = hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 17 ? "afternoon" : hour >= 17 && hour < 22 ? "evening" : "night";
  return [...common, ...(returning ? returningOnly : ["Welcome, {name}.", "Make yourself at home, {name}."]),
    ...(returning && hasReadingHistory ? readingOnly : []), ...timeBased[period]];
}
export function chooseGreeting(pool: string[], previous?: string, random = Math.random): string {
  const choices = pool.filter(greeting => greeting !== previous);
  const available = choices.length ? choices : pool;
  return available[Math.min(available.length - 1, Math.floor(random() * available.length))];
}
const sessionHistory = new Map<string, string>();
export function useHomeGreeting(userId: string | null, name: string | null, historyReady: boolean, hasReadingHistory: boolean) {
  const selectedFor = useRef<string | null>(null);
  const [greeting, setGreeting] = useState<{userId: string; text: string} | null>(null);
  useEffect(() => {
    if (!userId) {selectedFor.current = null; return;}
    if (!name || !historyReady || selectedFor.current === userId) return;
    selectedFor.current = userId;
    const key = `studyportal:greeting:v1:${userId}`;
    let previous = sessionHistory.get(userId);
    try { previous = localStorage.getItem(key) || previous; } catch { /* Session memory works without storage. */ }
    const template = chooseGreeting(greetingPool(new Date().getHours(), Boolean(previous) || hasReadingHistory, hasReadingHistory), previous);
    sessionHistory.set(userId, template);
    try { localStorage.setItem(key, template); } catch { /* Keep the greeting for this session. */ }
    setGreeting({userId, text: template.replace("{name}", name)});
  }, [userId, name, historyReady, hasReadingHistory]);
  return greeting?.userId === userId ? greeting.text : "Home";
}
