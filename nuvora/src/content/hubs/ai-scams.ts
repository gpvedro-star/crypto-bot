/**
 * The AI Scams hub. Its text is editorial copy: it needs the same approval as
 * an article. Keep `approved` false until the owner has signed off on it.
 */
import type { HubDefinition } from "../../lib/topic-hubs.ts";

export const aiScamsHub = {
  // Text approved by the owner on December 1, 2026.
  approved: true as boolean,
  slug: "ai-scams",
  path: "/ai-scams",
  title: "AI Scams: How to Spot Them and What to Do",
  seoDescription:
    "Plain-English guides to AI scams: fake calls, messages, pop-ups, stores and videos. How to check what you see, and where to report a scam.",
  intro:
    "Scammers can use AI to make a call, a message or a video look convincing. You do not need to be an expert to protect yourself. Start with the situation that matches yours.",
  updatedAt: "2026-12-01",

  firstAidBox: {
    heading: "Already sent money or personal information?",
    text: "Act quickly. Contact the bank or company you paid with, and tell them it was a scam. If you shared personal information, go to IdentityTheft.gov.",
    /** Used until our own guide is published. */
    fallback: {
      label: "Read the FTC's steps: What To Do if You Were Scammed",
      url: "https://consumer.ftc.gov/articles/what-do-if-you-were-scammed",
    },
  },

  habits: [
    { title: "Stop", text: "A rush to act right now is a reason to slow down." },
    { title: "Hang up or close it", text: "You can end a call or close a message without explaining why." },
    { title: "Check it yourself", text: "Use a phone number or website you already know, not the one you were just given." },
  ],

  reportHeading: "Where to report a scam",
  reportLinks: [
    { label: "ReportFraud.ftc.gov", url: "https://reportfraud.ftc.gov/", note: "The Federal Trade Commission" },
    { label: "ic3.gov", url: "https://www.ic3.gov/", note: "The FBI's Internet Crime Complaint Center" },
  ],

  keyword: "AI scams",
  firstAid: "what-to-do-if-you-were-scammed",
  otherHeading: "More scam guides",
  groups: [
    {
      id: "calls",
      heading: "A phone or video call",
      slugs: ["ai-voice-cloning-family-emergency-scam-protect-yourself", "fbi-warning-fake-police-ai-video-calls", "medicare-scam-calls-ai-what-to-do"],
    },
    { id: "messages", heading: "A text or email", slugs: ["ai-scam-texts-emails-how-to-spot"] },
    {
      id: "popups",
      heading: "A pop-up or a support number",
      slugs: ["computer-virus-pop-up-phone-number-scam", "ai-chatbots-fake-support-phone-numbers-scam", "fake-chatgpt-custom-gpt-malware-clickfix-scam"],
    },
    {
      id: "shopping",
      heading: "An ad, a store or an investment",
      slugs: ["black-friday-ai-shopping-scams-how-to-check-before-you-buy", "celebrity-deepfake-investment-ads-how-to-spot"],
    },
    {
      id: "media",
      heading: "A photo, a video or a new online friend",
      slugs: ["how-to-check-if-photo-video-is-ai-generated-gemini-synthid", "online-romance-scams-ai-warning-signs"],
    },
    {
      id: "earlier",
      heading: "Earlier warnings and background",
      slugs: [
        "va-warns-ai-deepfake-scams-veterans-benefits-how-to-spot",
        "ftc-cleo-ai-refunds-paypal-how-to-spot-real-notice",
        "fbi-ai-midterm-election-scams-how-to-protect-yourself",
        "california-ai-actors-ads-disclosure-law",
      ],
    },
  ],
} satisfies HubDefinition & Record<string, unknown>;
