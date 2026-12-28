import type { SampleRequest } from "../types/brief";

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: "bakery-website",
    label: "Bakery Website",
    shortLabel: "Bakery Website",
    archetype: "Vague Chat DM",
    hasPii: true,
    text: `Hi, I'm Sarah! Build a modern website quickly for my bakery. Keep it simple, needs a menu and contact form. Send questions to sarah@crumbbakery.example or call +1-555-0192.`,
  },
  {
    id: "landing-redesign",
    label: "Landing Page Redesign",
    shortLabel: "Page Redesign",
    archetype: "Partial Email Brief",
    hasPii: true,
    text: `Client: Alex Rivera
Current site: https://oldsite.example

We want to redesign our landing page by next month. Keep our current logo and colors, add a pricing table, and make it convert better.`,
  },
  {
    id: "task-dashboard",
    label: "Task Dashboard",
    shortLabel: "Task Dashboard",
    archetype: "Urgent Scope Request",
    hasPii: false,
    text: `Need a small dashboard ASAP like Notion for tracking 3 team members' tasks. Nothing fancy, affordable budget.`,
  },
  {
    id: "mobile-addon",
    label: "Mobile Feature Add-on",
    shortLabel: "Mobile Add-on",
    archetype: "Partial Feature Request",
    hasPii: true,
    text: `From: ops@fitpulse.example
We need to add push notifications and a weekly workout streak screen to our iOS app before next month. It must match our existing dark theme and feel clean and intuitive. 2 rounds of revisions included before TestFlight handoff.`,
  },
];
