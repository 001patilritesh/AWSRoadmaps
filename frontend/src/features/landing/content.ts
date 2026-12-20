/** The words on the landing page, kept apart from its layout so the JSON-LD can reuse the FAQ. */

export type Feature = { title: string; body: string };

export const FEATURES: readonly Feature[] = [
  {
    title: "A map for every exam",
    body: "Each certification is a tree that hangs from its badge: stages in learning order, every AWS service the exam guide covers, and why it matters for that exam.",
  },
  {
    title: "Hands-on console labs",
    body: "Click a service to open a click-by-click lab in the AWS console: exact field values, IAM policies, code to paste, a check that it works, and cleanup.",
  },
  {
    title: "Your progress, saved",
    body: "Mark services as explored, watch each stage fill up, and keep a daily streak on your activity calendar. Highlight and annotate your own copy of every lab.",
  },
  {
    title: "Only the official syllabus",
    body: "Every roadmap follows AWS's official exam guide: the same domains, the same weights, the same in-scope services. No guesswork, no outdated dumps.",
  },
];

export type Faq = { question: string; answer: string };

export const FAQS: readonly Faq[] = [
  {
    question: "Is AWS Roadmaps free?",
    answer:
      "Yes. It is free to use and fully open source under the MIT license. Anyone can read, copy, host or improve it.",
  },
  {
    question: "Which AWS certifications have a roadmap?",
    answer:
      "The AWS Certified Developer - Associate (DVA-C03) roadmap is ready today, with hands-on labs for its services. Every other current AWS certification is listed with its official exam guide and is open for contributors to build.",
  },
  {
    question: "Where does the roadmap content come from?",
    answer:
      "Only from AWS's official exam guides on docs.aws.amazon.com. Each roadmap uses the guide's content domains, weights and in-scope services, and links back to it.",
  },
  {
    question: "Do the labs cost money?",
    answer:
      "Most labs fit in the AWS Free Tier, and every lab ends with cleanup steps so nothing keeps running. Check AWS pricing for your account before you start.",
  },
  {
    question: "How can I contribute?",
    answer:
      "Pick a certification marked as wanted, open its issue on GitHub, and build the roadmap as one JSON file from the official exam guide. You can also write lab guides, fix content or improve the code. CONTRIBUTING.md explains each path.",
  },
  {
    question: "Is this an official AWS product?",
    answer:
      "No. AWS Roadmaps is a community project and is not affiliated with or endorsed by Amazon Web Services.",
  },
];
